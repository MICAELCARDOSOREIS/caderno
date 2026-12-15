import type { IHttpClient } from "@/shared/infra/http/httpClient";
import {
  AuthError,
  DataSourceError,
  DomainError,
  QuotaExceededError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import {
  ChatAbortedError,
  ChatRateLimitError,
  type AiConfigResult,
  type OmniToolRunInput,
  type OmniToolRunResult,
  type SendChatMessageInput,
  type SendChatMessageResult,
} from "../model/ChatTypes";
import type { IChatDataSource } from "../model/IChatDataSource";

function buildChatRequestBody(input: SendChatMessageInput): unknown {
  const userMessage = { role: "user" as const, content: input.content };
  if (input.figure) {
    return [userMessage];
  }
  const messages = [...input.history, userMessage];
  const hasImages = Boolean(input.images && input.images.length > 0);
  if (input.memory || input.context || input.research?.trim() || hasImages) {
    return {
      ...(input.research?.trim() ? { research: input.research.trim() } : {}),
      ...(input.context ? { context: input.context } : {}),
      ...(hasImages ? { images: input.images } : {}),
      memory: input.memory ?? "",
      messages,
    };
  }
  return messages;
}

function mapChatHttpFailure(response: Response): DomainError {
  const errorHeader = response.headers.get("X-Caderno-Error");
  if (response.status === 429) {
    return new ChatRateLimitError(
      "Limite temporário atingido. Aguarde para reenviar.",
      Number(response.headers.get("Retry-After")) || 60,
    );
  }
  if (response.status === 401) {
    return new AuthError(
      "Sua sessão expirou. Entre novamente para continuar.",
      "CHAT_UNAUTHORIZED",
      401,
    );
  }
  if (response.status === 400) {
    return new ValidationError(
      "Confira o modelo e o documento selecionados antes de reenviar.",
      "CHAT_BAD_REQUEST",
      400,
    );
  }
  if (response.status === 413 && errorHeader === "quota") {
    return new QuotaExceededError(
      "Limite de armazenamento de figurinhas atingido (50 MB). Remova algumas figurinhas antigas no Diário para criar novas.",
      "STICKER_QUOTA_EXCEEDED",
      413,
    );
  }
  if (response.status === 422 && errorHeader === "filtered") {
    return new ValidationError(
      "O provedor de imagem filtrou essa descrição. Reformule o pedido da figurinha e tente novamente.",
      "IMAGE_FILTERED",
      422,
    );
  }
  if (response.status === 503) {
    return new DataSourceError(
      errorHeader === "targets-skipped"
        ? "O provedor pulou todos os destinos do modelo (503). Confira a disponibilidade no provedor."
        : "O provedor está temporariamente indisponível (503). Aguarde ou escolha outro modelo.",
      "PROVIDER_UNAVAILABLE",
      503,
    );
  }
  if (response.status === 504) {
    return new DataSourceError(
      "A IA demorou para responder. Tente novamente ou escolha outro modelo.",
      "CHAT_TIMEOUT",
      504,
    );
  }
  if (errorHeader === "format") {
    return new DataSourceError(
      "Não consegui ler a resposta da IA. Tente novamente ou escolha outro modelo.",
      "INVALID_RESPONSE_FORMAT",
      response.status,
    );
  }
  return new DataSourceError(
    "O serviço de IA não respondeu. Tente novamente ou escolha outro modelo.",
    "CHAT_PROVIDER_ERROR",
    response.status,
  );
}

function mapStreamError(kind: string): DomainError {
  if (kind === "format") {
    return new DataSourceError(
      "Não consegui ler a resposta da IA. Tente novamente ou escolha outro modelo.",
      "INVALID_RESPONSE_FORMAT",
      502,
    );
  }
  return new DataSourceError(
    "O serviço de IA não respondeu. Tente novamente ou escolha outro modelo.",
    "CHAT_PROVIDER_ERROR",
    502,
  );
}

async function consumeChatSse(
  body: ReadableStream<Uint8Array>,
  onDelta?: (partialText: string) => void,
): Promise<SendChatMessageResult> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let doneResult: SendChatMessageResult | null = null;
  let streamError: DomainError | null = null;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        let eventName = "message";
        const dataLines: string[] = [];
        for (const rawLine of block.split("\n")) {
          const line = rawLine.trim();
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trim());
          }
        }
        const dataRaw = dataLines.join("\n");
        if (!dataRaw) continue;
        const parsed = JSON.parse(dataRaw) as Record<string, unknown>;
        if (eventName === "delta" && typeof parsed.text === "string") {
          onDelta?.(parsed.text);
        } else if (eventName === "done") {
          doneResult = parsed as unknown as SendChatMessageResult;
        } else if (eventName === "error") {
          streamError = mapStreamError(typeof parsed.error === "string" ? parsed.error : "provider");
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (streamError) throw streamError;
  if (!doneResult) {
    throw new DataSourceError(
      "O serviço de IA não respondeu. Tente novamente ou escolha outro modelo.",
      "CHAT_PROVIDER_ERROR",
      502,
    );
  }
  return doneResult;
}

/**
 * Implementação HTTP do DataSource de Chat IA.
 * Centraliza chamadas a `/api/ai-config`, `/api/chat`, `/api/memory` e `/api/omniroute-mcp`,
 * traduzindo falhas técnicas em erros de domínio.
 */
export class HttpChatDataSource implements IChatDataSource {
  constructor(private readonly httpClient: IHttpClient) {}

  async getAiConfig(signal?: AbortSignal): Promise<AiConfigResult | null> {
    try {
      const data = await this.httpClient.get<AiConfigResult>("/api/ai-config", {
        cache: "no-store",
        signal,
      });
      if (!data || !Array.isArray(data.models)) {
        return null;
      }
      return data;
    } catch {
      return null;
    }
  }

  async sendMessage(input: SendChatMessageInput): Promise<SendChatMessageResult> {
    if (input.signal?.aborted) {
      throw new ChatAbortedError();
    }
    const timeoutSignal = AbortSignal.timeout(input.figure ? 58000 : 50000);
    const signal = input.signal
      ? AbortSignal.any([input.signal, timeoutSignal])
      : timeoutSignal;
    try {
      const wantsStream = Boolean(input.onStreamDelta) && !input.figure;
      const response = await globalThis.fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Caderno-Model": input.model,
          ...(wantsStream ? { "X-Caderno-Stream": "1" } : {}),
          ...(input.figure ? { "X-Caderno-Figura": "1" } : {}),
          ...(input.figure && input.styleOverride
            ? { "X-Caderno-Figura-Estilo": input.styleOverride }
            : {}),
          ...(!input.figure && input.includeDay
            ? { "X-Caderno-Context": input.future ? "agenda" : "today" }
            : {}),
          ...(!input.figure && input.documentId
            ? { "X-Caderno-Document": encodeURIComponent(input.documentId) }
            : {}),
          ...(!input.figure && input.mode && input.mode !== "editorial"
            ? { "X-Caderno-Mode": input.mode }
            : {}),
        },
        body: JSON.stringify(buildChatRequestBody(input)),
        signal,
      });

      if (!response.ok) {
        throw mapChatHttpFailure(response);
      }

      const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
      if (contentType.includes("text/event-stream") && response.body) {
        return await consumeChatSse(response.body, input.onStreamDelta);
      }

      return (await response.json()) as SendChatMessageResult;
    } catch (error) {
      if (input.signal?.aborted || (error instanceof Error && error.name === "AbortError")) {
        throw new ChatAbortedError();
      }
      if (error instanceof DomainError) {
        throw error;
      }
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new DataSourceError(
          "A IA demorou para responder. Tente novamente ou escolha outro modelo.",
          "CHAT_TIMEOUT",
          504,
        );
      }
      throw new DataSourceError(
        "Não foi possível conectar à IA. Confira a conexão e tente novamente.",
        "NETWORK_ERROR",
      );
    }
  }

  async getMemory(): Promise<string> {
    try {
      const data = await this.httpClient.get<{ memory?: string }>("/api/memory", {
        cache: "no-store",
        defaultErrorMessage: "Não foi possível acessar a memória da conta.",
      });
      return typeof data?.memory === "string" ? data.memory : "";
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError("Não foi possível acessar a memória da conta.");
    }
  }

  async saveMemory(email: string, memory: string): Promise<string> {
    try {
      const data = await this.httpClient.put<{ memory?: string }>(
        "/api/memory",
        { email, memory },
        { defaultErrorMessage: "Não foi possível acessar a memória da conta." },
      );
      return typeof data?.memory === "string" ? data.memory : "";
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError("Não foi possível acessar a memória da conta.");
    }
  }

  async runOmniTool(input: OmniToolRunInput): Promise<OmniToolRunResult> {
    try {
      return await this.httpClient.post<OmniToolRunResult>(
        "/api/omniroute-mcp",
        {
          token: input.token,
          tool: input.tool,
          args: input.args,
        },
        { defaultErrorMessage: "O OmniRoute recusou a operação." },
      );
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }
      throw new DataSourceError(
        "Falha de conexão. Confira o resultado antes de repetir a operação.",
      );
    }
  }
}
