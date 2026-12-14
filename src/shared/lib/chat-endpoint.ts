// O OmniRoute aceita a chave no caminho para clientes VS Code. No Caderno ela
// fica separada do endereço público e segue apenas no cabeçalho Authorization.
export function chatEndpoint(raw: string) {
  if (!raw) return { url: "", token: "" };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Endereço de API inválido.");
  }
  if (url.username || url.password) throw new Error("Use o campo de chave secreta.");
  const vscode = url.pathname.match(/^\/api\/v1\/vscode\/([^/]+)(?:\/(?:chat\/completions|models))?\/?$/i);
  if (vscode) url.pathname = "/api/v1/chat/completions";
  else if (/^\/api\/v1\/vscode\//i.test(url.pathname)) throw new Error("Endereço do OmniRoute inválido.");
  else if (/^\/$/.test(url.pathname)) url.pathname = "/v1/chat/completions";
  else if (/\/v1(?:\/models)?\/?$/i.test(url.pathname)) url.pathname = url.pathname.replace(/\/v1(?:\/models)?\/?$/i, "/v1/chat/completions");
  return { url: url.toString(), token: vscode?.[1] ?? "" };
}

export function imageEndpointFromChat(chatUrl: string): {
  endpoint: string;
  fallbackEndpoint?: string;
} {
  const url = new URL(chatUrl);
  if (/\/chat\/completions\/?$/i.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/chat\/completions\/?$/i, "/images/generations");
  } else if (/\/v1\/?$/i.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/?$/, "/images/generations");
  } else if (!/\/images\/generations\/?$/i.test(url.pathname)) {
    url.pathname = "/v1/images/generations";
  }
  const primary = url.toString();
  if (url.pathname !== "/v1/images/generations") {
    const fallback = new URL(primary);
    fallback.pathname = "/v1/images/generations";
    return { endpoint: primary, fallbackEndpoint: fallback.toString() };
  }
  return { endpoint: primary };
}

export function resolveChatConfig(input: { apiBaseUrl?: string; apiKey?: string }, current: { apiBaseUrl: string; apiKey: string }) {
  const { url, token } = chatEndpoint(input.apiBaseUrl ?? current.apiBaseUrl);
  const same = url === current.apiBaseUrl || (!!url && !!current.apiBaseUrl && new URL(url).origin === new URL(current.apiBaseUrl).origin);
  return { apiBaseUrl: url, apiKey: input.apiKey ?? (token || (same ? current.apiKey : "")) };
}
