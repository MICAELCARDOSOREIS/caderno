import type { NextRequest } from "next/server";
import { getSession, validMutation } from "@/shared/server/session";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";
import { getAiCredentials, isLoopbackUrl, validateAiEndpoint } from "@/shared/server/ai-config";

export async function POST(request: NextRequest) {
  const user = await getSession(request);
  if (!user || !validMutation(request)) return new Response(null, { status: 403 });
  const limit = await consumeRateLimit({ key: "ai-test:" + user.id, limit: 6, windowMs: 60000 });
  if (!limit.allowed) return tooManyRequestsResponse(limit);
  const config = await getAiCredentials(user.id);
  const input = await request.json().catch(() => null);
  const model = config.models.find(m => m.id === input?.id);
  const endpoint = config.apiBaseUrl ? await validateAiEndpoint(config.apiBaseUrl) :
    new URL("https://integrate.api.nvidia.com/v1/chat/completions");
  if (!model || !endpoint || (!config.apiKey && !isLoopbackUrl(endpoint.toString()))) {
    return Response.json({error:"Salve uma API própria e escolha um modelo."}, {status:400});
  }
  try {
    const res = await fetch(endpoint.toString(), {
      method: "POST", redirect: "error", cache: "no-store",
      headers: { "Content-Type":"application/json", ...(config.apiKey ? {Authorization:"Bearer "+config.apiKey} : {}) },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(22000)]),
      body: JSON.stringify({model:model.modelId, stream:false, max_tokens:512, messages:[{role:"user", content:"Responda apenas OK."}]}),
    });
    if (!res.ok) return Response.json({ error: "Teste recusado pela API (HTTP " + res.status + ")." }, { status:502 });
    const content = (await res.json())?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim())
      return Response.json({error:"A API respondeu sem texto. Verifique o modelo e o limite de saída."},{status:502});
    return Response.json({ ok:true });
  } catch {
    return Response.json({error:"Sem resposta válida. Confira o endereço e se o servidor do Caderno alcança a API."},{status:502});
  }
}
