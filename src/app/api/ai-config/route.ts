import type { NextRequest } from "next/server";
import { getSession, validMutation } from "@/shared/server/session";
import { aiConfigInputSchema, getAiConfig, saveAiConfig } from "@/shared/server/ai-config";

export async function GET(request: NextRequest) {
  const user = getSession(request);
  if (!user) return new Response(null, { status: 401 });
  return Response.json(getAiConfig(user.id));
}

export async function PUT(request: NextRequest) {
  const user = getSession(request);
  if (!user) return new Response(null, { status: 401 });
  if (!validMutation(request)) return new Response(null, { status: 403 });

  const body = await request.json().catch(() => null);
  const parsed = aiConfigInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Dados de configuração inválidos." }, { status: 400 });
  }

  try {
    const saved = await saveAiConfig(user.id, parsed.data);
    return Response.json(saved);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Não foi possível salvar." },
      { status: 400 }
    );
  }
}
