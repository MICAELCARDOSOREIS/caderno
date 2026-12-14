// O consentimento vale apenas para este pedido, sem mudar o modelo salvo.
export async function assistedRequest(options: RequestInit, shared: string) {
  const response = await fetch("/api/chat", options);
  if (response.status !== 503 || response.headers.get("X-Caderno-Direct") !== "available") return response;
  if (!confirm("O provedor está indisponível. Enviar " + shared + " diretamente à NVIDIA desta vez?")) return response;
  const headers = new Headers(options.headers);
  headers.set("X-Caderno-Model","nvidia-direct");
  return fetch("/api/chat", {...options, headers, signal:AbortSignal.timeout(50000)});
}
