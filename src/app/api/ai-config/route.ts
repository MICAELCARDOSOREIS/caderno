import type { NextRequest } from "next/server";
import { getSession, validMutation } from "@/shared/server/session";
import { aiConfigInputSchema, getAiConfig, saveAiConfig } from "@/shared/server/ai-config";

export async function GET(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  return Response.json({ ...(await getAiConfig(user.id)), directNvidia: !!process.env.NVIDIA_API_KEY?.trim() }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  if (!validMutation(request)) return new Response(null, { status: 403 });

  const raw = await request.text();
  if (Buffer.byteLength(raw) > 32_768) {
    return Response.json({ error: "Configuração excede o tamanho permitido." }, { status: 413 });
  }
  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {
    body = null;
  }
  const parsed = aiConfigInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Dados de configuração inválidos." }, { status: 400 });
  }

  try {
    const saved = await saveAiConfig(user.id, parsed.data);
    return Response.json(saved, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Não foi possível salvar." },
      { status: 400 }
    );
  }
}
