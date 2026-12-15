import type { IHttpClient } from "@/shared/infra/http/httpClient";
import {
  DataSourceError,
  DomainError,
  QuotaExceededError,
} from "@/shared/model/errors/DomainErrors";
import type { AskAiOptions, ILibraryDataSource } from "../model/ILibraryDataSource";
import type {
  AiConfigPayload,
  ChatAiMessage,
  ChatAiResponse,
  LibraryFileUsage,
} from "../model/libraryTypes";

export function buildLibraryFileUrl(id: string): string {
  return "/api/library/files?id=" + encodeURIComponent(id);
}

/**
 * Implementação HTTP do DataSource da Biblioteca.
 * Usa `IHttpClient` para rotas JSON e encapsula `fetch` binário para anexos,
 * traduzindo todas as falhas técnicas para `DomainError`.
 */
export class HttpLibraryDataSource implements ILibraryDataSource {
  constructor(private readonly httpClient: IHttpClient) {}

  async getFileUsage(signal?: AbortSignal): Promise<LibraryFileUsage> {
    try {
      const data = await this.httpClient.get<LibraryFileUsage>("/api/library/files", {
        cache: "no-store",
        signal,
        defaultErrorMessage: "Não foi possível consultar a cota dos anexos.",
      });
      if (!data || typeof data.usedBytes !== "number") {
        throw new DataSourceError("Não foi possível consultar a cota dos anexos.");
      }
      return data;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError("Não foi possível consultar a cota dos anexos.");
    }
  }

  async uploadFile(file: File, accountEmail: string): Promise<{ id: string }> {
    let response: Response;
    try {
      response = await fetch("/api/library/files", {
        method: "POST",
        headers: { "X-Library-Account": encodeURIComponent(accountEmail) },
        body: file,
      });
    } catch {
      throw new DataSourceError(
        "Não foi possível salvar o arquivo nesta conta.",
        "NETWORK_ERROR",
      );
    }

    if (!response.ok) {
      if (response.status === 413) {
        throw new QuotaExceededError(
          "Limite de 150 MB por conta atingido.",
          "QUOTA_EXCEEDED",
          413,
        );
      }
      throw new DataSourceError(
        "Não foi possível salvar o arquivo nesta conta.",
        "UPLOAD_FAILED",
        response.status,
      );
    }

    try {
      const payload = (await response.json()) as { id?: string };
      if (!payload?.id) {
        throw new DataSourceError("Resposta inválida ao salvar o arquivo.");
      }
      return { id: payload.id };
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError("Não foi possível salvar o arquivo nesta conta.");
    }
  }

  async fetchFileArrayBuffer(fileId: string, signal?: AbortSignal): Promise<ArrayBuffer> {
    let response: Response;
    try {
      response = await fetch(buildLibraryFileUrl(fileId), { signal });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new DataSourceError("Não foi possível baixar o arquivo.", "NETWORK_ERROR");
    }

    if (!response.ok) {
      throw new DataSourceError(
        "Não foi possível baixar o arquivo.",
        "FILE_FETCH_ERROR",
        response.status,
      );
    }

    return response.arrayBuffer();
  }

  async fetchFileText(fileId: string, signal?: AbortSignal): Promise<string> {
    let response: Response;
    try {
      response = await fetch(buildLibraryFileUrl(fileId), { signal });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new DataSourceError("Não foi possível baixar o arquivo.", "NETWORK_ERROR");
    }

    if (!response.ok) {
      throw new DataSourceError(
        "Não foi possível baixar o arquivo.",
        "FILE_FETCH_ERROR",
        response.status,
      );
    }

    return response.text();
  }

  async getAiConfig(signal?: AbortSignal): Promise<AiConfigPayload | null> {
    try {
      return await this.httpClient.get<AiConfigPayload>("/api/ai-config", {
        cache: "no-store",
        signal,
        defaultErrorMessage: "Falha ao carregar modelos de IA.",
      });
    } catch {
      return null;
    }
  }

  async askAi(messages: ChatAiMessage[], options: AskAiOptions): Promise<ChatAiResponse> {
    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    try {
      return await this.httpClient.post<ChatAiResponse>("/api/chat", messages, {
        signal: options.signal,
        headers: {
          "X-Caderno-Context": "library",
          "X-Caderno-Model": options.model,
        },
        defaultErrorMessage:
          "Não foi possível consultar a IA. Verifique suas configurações ou tente novamente.",
      });
    } catch (error) {
      if (options.signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      if (error instanceof QuotaExceededError || (error instanceof DomainError && error.status === 429)) {
        throw new QuotaExceededError("Cota atingida. Tente novamente em instantes.");
      }
      if (error instanceof DomainError) {
        if (error.status === 502) {
          throw new DataSourceError(
            "O provedor de IA não respondeu (502). Troque o modelo acima ou confira Configurações → Modelos de IA.",
            "AI_BAD_GATEWAY",
            502,
          );
        }
        if (error.status === 503) {
          throw new DataSourceError(
            "Provedor temporariamente indisponível. Tente novamente mais tarde.",
            "AI_UNAVAILABLE",
            503,
          );
        }
        throw error;
      }
      throw new DataSourceError(
        "Não foi possível consultar a IA. Verifique suas configurações ou tente novamente.",
      );
    }
  }
}
