import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { getSession, validMutation } from "@/shared/server/session";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";
import {
  aiConfigInputSchema,
  getAiCredentials,
  saveAiConfig,
  validateAiEndpoint,
  type CustomAiModel,
} from "@/shared/server/ai-config";

function toModelsUrl(chatEndpoint: string): string {
  const url = new URL(chatEndpoint);
  if (/\/chat\/completions\/?$/i.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/chat\/completions\/?$/i, "/models");
    return url.toString();
  }
  if (/\/v1\/?$/i.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/?$/, "/models");
    return url.toString();
  }
  url.pathname = "/v1/models";
  return url.toString();
}

function parseDiscoveredModels(payload: unknown, agyOnly: boolean): CustomAiModel[] {
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as { data?: unknown; models?: unknown };
  const rawList = Array.isArray(obj.data)
    ? obj.data
    : Array.isArray(obj.models)
      ? obj.models
      : [];

  const seen = new Set<string>();
  const result: CustomAiModel[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const entry = item as { id?: unknown; name?: unknown };
    const modelId = typeof entry.id === "string"
      ? entry.id.trim()
      : typeof entry.name === "string"
        ? entry.name.trim()
        : "";
    if (!modelId || seen.has(modelId) || (agyOnly && !modelId.startsWith("agy/"))) continue;
    seen.add(modelId);
    const shortName = modelId.split("/").pop() || modelId;
    result.push({
      id: `auto-${createHash("sha256").update(modelId).digest("hex").slice(0, 16)}`,
      label: shortName.slice(0, 80),
      modelId: modelId.slice(0, 160),
    });
    if (!agyOnly && result.length >= 12) break;
  }
  return result;
}

export async function POST(request: NextRequest) {
  const user = getSession(request);
  if (!user) return new Response(null, { status: 401 });
  if (!validMutation(request)) return new Response(null, { status: 403 });

  const rl = consumeRateLimit({ key: `ai-discover:${user.id}`, limit: 15, windowMs: 60_000 });
  if (!rl.allowed) {
    return tooManyRequestsResponse(rl, "Muitas buscas de modelos seguidas. Aguarde alguns segundos.");
  }

  const body = await request.json().catch(() => ({}));
  const parsed = aiConfigInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Dados de configuração inválidos." }, { status: 400 });
  }

  const current = getAiCredentials(user.id);
  const rawEndpoint = parsed.data.apiBaseUrl ?? current.apiBaseUrl;
  const endpointToUse = rawEndpoint || "https://integrate.api.nvidia.com/v1/chat/completions";
  const safeEndpoint = await validateAiEndpoint(endpointToUse);
  if (!safeEndpoint) {
    return Response.json({ error: "Informe um endpoint HTTPS público ou local válido." }, { status: 400 });
  }

  const apiKey = parsed.data.apiKey ?? current.apiKey;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  try {
    const modelsUrl = toModelsUrl(safeEndpoint.toString());
    let response = await fetch(modelsUrl, { headers, signal: AbortSignal.timeout(8000) });

    if (!response.ok && response.status === 404) {
      const tagsUrl = new URL("/api/tags", safeEndpoint).toString();
      response = await fetch(tagsUrl, { headers, signal: AbortSignal.timeout(8000) });
    }

    if (!response.ok) {
      return Response.json(
        { error: `A API retornou HTTP ${response.status} ao listar modelos.` },
        { status: 502 }
      );
    }

    const payload = await response.json();
    const agyOnly = /^\/api\/v1\/vscode\//i.test(safeEndpoint.pathname);
    const discovered = parseDiscoveredModels(payload, agyOnly);
    if (agyOnly) {
      const priority = (model: CustomAiModel) =>
        model.modelId === "agy/gemini-4-hydrogen-medium" ? 0
          : /^agy\/gemini-4-(hydrogen|neon|carbon)-(low|medium|high|xhigh)$/.test(model.modelId) ? 1
          : 2;
      discovered.sort((a, b) => priority(a) - priority(b));
    }
    if (!discovered.length) {
      return Response.json({ error: "Nenhum modelo retornado pelo endpoint." }, { status: 404 });
    }

    const existingIds = new Set(current.models.map((m) => m.modelId));
    const merged = agyOnly ? discovered.slice(0, 12) : [
      ...current.models,
      ...discovered.filter((m) => !existingIds.has(m.modelId)),
    ].slice(0, 12);

    const saved = await saveAiConfig(user.id, {
      apiBaseUrl: rawEndpoint || "",
      ...(parsed.data.apiKey !== undefined ? { apiKey: parsed.data.apiKey } : {}),
      models: merged,
    });

    return Response.json({ ...saved, discoveredCount: agyOnly ? merged.length : discovered.length });
  } catch {
    return Response.json(
      { error: "Não foi possível conectar ao endpoint para buscar modelos." },
      { status: 502 }
    );
  }
}
