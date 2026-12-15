import type { IHttpClient } from "@/shared/infra/http/httpClient";
import {
  DataSourceError,
  DomainError,
  QuotaExceededError,
} from "@/shared/model/errors/DomainErrors";
import type { ISettingsDataSource } from "@/features/configuracoes/model/ISettingsDataSource";
import type {
  CustomAiModel,
  DeleteHistoryTrashInput,
  HistoryKind,
  HistoryOverview,
  HistoryRestorePayload,
  IssueMcpTokenInput,
  IssueMcpTokenResult,
  McpStatus,
  PrivateAiConfigPatch,
  PublicAiConfig,
  PushStatus,
  PushSubscriptionPayload,
} from "@/features/configuracoes/model/SettingsTypes";

const DEFAULT_HISTORY_ERROR =
  "Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente.";

function normalizeAiConfig(raw: Partial<PublicAiConfig> | null | undefined): PublicAiConfig {
  if (!raw || typeof raw !== "object") {
    throw new DataSourceError(
      "Resposta inválida das configurações de IA.",
      "INVALID_AI_CONFIG",
    );
  }
  return {
    apiBaseUrl: typeof raw.apiBaseUrl === "string" ? raw.apiBaseUrl : "",
    encryptedStorage: Boolean(raw.encryptedStorage),
    hasApiKey: Boolean(raw.hasApiKey),
    apiKeyPreview: typeof raw.apiKeyPreview === "string" ? raw.apiKeyPreview : "",
    models: Array.isArray(raw.models) ? raw.models : [],
    imageModel: typeof raw.imageModel === "string" ? raw.imageModel : "",
  };
}

/**
 * Implementação HTTP do DataSource de configurações usando `IHttpClient`.
 * Traduz falhas técnicas de rede/HTTP para `DomainError`.
 */
export class HttpSettingsDataSource implements ISettingsDataSource {
  constructor(private readonly httpClient: IHttpClient) {}

  async getAiConfig(signal?: AbortSignal): Promise<PublicAiConfig> {
    try {
      const data = await this.httpClient.get<Partial<PublicAiConfig>>(
        "/api/ai-config",
        {
          cache: "no-store",
          signal,
          defaultErrorMessage: "Falha ao carregar as configurações de IA.",
        },
      );
      return normalizeAiConfig(data);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError("Falha ao carregar as configurações de IA.");
    }
  }

  async saveAiConfig(patch: PrivateAiConfigPatch): Promise<PublicAiConfig> {
    try {
      const data = await this.httpClient.put<Partial<PublicAiConfig>>(
        "/api/ai-config",
        patch,
        { defaultErrorMessage: "Não foi possível salvar a configuração de IA." },
      );
      return normalizeAiConfig(data);
    } catch (error) {
      if (error instanceof DomainError) {
        if (error.code === "NETWORK_ERROR") {
          throw new DataSourceError(
            "Erro de conexão ao salvar configuração de IA.",
            "NETWORK_ERROR",
          );
        }
        throw error;
      }
      throw new DataSourceError("Erro de conexão ao salvar configuração de IA.");
    }
  }

  async discoverAiModels(): Promise<CustomAiModel[]> {
    try {
      const data = await this.httpClient.post<{ available?: unknown }>(
        "/api/ai-config/discover",
        { preview: true },
        { defaultErrorMessage: "Não foi possível buscar modelos da API." },
      );
      if (!Array.isArray(data?.available)) {
        throw new DataSourceError(
          "Não foi possível buscar modelos da API.",
          "INVALID_DISCOVER_RESPONSE",
        );
      }
      return data.available as CustomAiModel[];
    } catch (error) {
      if (error instanceof DomainError) {
        if (error.code === "NETWORK_ERROR") {
          throw new DataSourceError(
            "Erro de conexão ao buscar modelos da API.",
            "NETWORK_ERROR",
          );
        }
        throw error;
      }
      throw new DataSourceError("Erro de conexão ao buscar modelos da API.");
    }
  }

  async testAiModel(id: string): Promise<void> {
    try {
      const result = await this.httpClient.post<{ ok?: boolean; error?: string }>(
        "/api/ai-config/test",
        { id },
        { defaultErrorMessage: "O teste falhou." },
      );
      if (!result?.ok) {
        throw new DataSourceError(result?.error || "O teste falhou.");
      }
    } catch (error) {
      if (error instanceof DomainError) {
        if (error.code === "NETWORK_ERROR") {
          throw new DataSourceError(
            "Não foi possível testar a conexão.",
            "NETWORK_ERROR",
          );
        }
        throw error;
      }
      throw new DataSourceError("Não foi possível testar a conexão.");
    }
  }

  async getMcpStatus(): Promise<McpStatus> {
    try {
      const status = await this.httpClient.get<McpStatus>("/api/mcp-access", {
        cache: "no-store",
        defaultErrorMessage: "Não foi possível consultar o acesso MCP.",
      });
      if (!status || !Array.isArray(status.drafts)) {
        throw new DataSourceError(
          "Não foi possível consultar o acesso MCP.",
          "INVALID_MCP_RESPONSE",
        );
      }
      return status;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError("Não foi possível consultar o acesso MCP.");
    }
  }

  async issueMcpToken(input: IssueMcpTokenInput): Promise<IssueMcpTokenResult> {
    try {
      const result = await this.httpClient.post<Partial<IssueMcpTokenResult>>(
        "/api/mcp-access",
        {
          action: "issue",
          password: input.password,
          mode: input.level,
          read: input.level === "read",
        },
        { defaultErrorMessage: "Não foi possível concluir. Confira a sessão e a senha." },
      );
      if (typeof result?.token !== "string" || result.token.length === 0) {
        throw new DataSourceError(
          "Não foi possível concluir. Confira a sessão e a senha.",
          "INVALID_MCP_TOKEN_RESPONSE",
        );
      }
      return { token: result.token, expires: result.expires };
    } catch (error) {
      if (error instanceof QuotaExceededError || (error instanceof DomainError && error.status === 429)) {
        throw new QuotaExceededError("Aguarde antes de tentar novamente.");
      }
      if (error instanceof DomainError) throw error;
      throw new DataSourceError("Não foi possível concluir. Confira a sessão e a senha.");
    }
  }

  async revokeMcpAccess(): Promise<void> {
    try {
      await this.httpClient.post(
        "/api/mcp-access",
        { action: "revoke" },
        { defaultErrorMessage: "Não foi possível concluir. Confira a sessão e a senha." },
      );
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError("Não foi possível revogar o acesso MCP.");
    }
  }

  async discardMcpDraft(id: string): Promise<void> {
    try {
      await this.httpClient.post(
        "/api/mcp-access",
        { action: "discard", id },
        { defaultErrorMessage: "Não foi possível descartar a proposta MCP." },
      );
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError("Não foi possível descartar a proposta MCP.");
    }
  }

  async getPushStatus(): Promise<PushStatus> {
    try {
      const data = await this.httpClient.get<Partial<PushStatus>>("/api/push", {
        cache: "no-store",
        defaultErrorMessage: "Conexão indisponível.",
      });
      return {
        enabled: Boolean(data?.enabled),
        key: typeof data?.key === "string" ? data.key : undefined,
      };
    } catch (error) {
      if (error instanceof DomainError) {
        if (error.code === "NETWORK_ERROR") {
          throw new DataSourceError("Conexão indisponível.", "NETWORK_ERROR");
        }
        throw error;
      }
      throw new DataSourceError("Conexão indisponível.");
    }
  }

  async savePushSubscription(payload: PushSubscriptionPayload): Promise<void> {
    try {
      await this.httpClient.post("/api/push", payload, {
        defaultErrorMessage:
          "Confira a permissão de notificações e se o aplicativo está instalado e conectado.",
      });
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError(
        "Confira a permissão de notificações e se o aplicativo está instalado e conectado.",
      );
    }
  }

  async getHistoryOverview(): Promise<HistoryOverview> {
    try {
      const data = await this.httpClient.get<HistoryOverview>("/api/history", {
        cache: "no-store",
        defaultErrorMessage: DEFAULT_HISTORY_ERROR,
      });
      if (!data || !Array.isArray(data.trash) || !Array.isArray(data.versions)) {
        throw new DataSourceError(DEFAULT_HISTORY_ERROR, "INVALID_HISTORY_RESPONSE");
      }
      return data;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError(DEFAULT_HISTORY_ERROR);
    }
  }

  async getHistoryRevision(revision: number): Promise<HistoryRestorePayload> {
    try {
      const query = new URLSearchParams({ revision: String(revision) }).toString();
      const payload = await this.httpClient.get<HistoryRestorePayload>(
        `/api/history?${query}`,
        {
          cache: "no-store",
          defaultErrorMessage: DEFAULT_HISTORY_ERROR,
        },
      );
      if (!payload || typeof payload.email !== "string" || !payload.data) {
        throw new DataSourceError(DEFAULT_HISTORY_ERROR, "INVALID_HISTORY_RESPONSE");
      }
      return payload;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError(DEFAULT_HISTORY_ERROR);
    }
  }

  async getHistoryTrashItem(
    kind: HistoryKind,
    item: string,
  ): Promise<HistoryRestorePayload> {
    try {
      const query = new URLSearchParams({ kind, item }).toString();
      const payload = await this.httpClient.get<HistoryRestorePayload>(
        `/api/history?${query}`,
        {
          cache: "no-store",
          defaultErrorMessage: DEFAULT_HISTORY_ERROR,
        },
      );
      if (!payload || typeof payload.email !== "string" || !payload.data) {
        throw new DataSourceError(DEFAULT_HISTORY_ERROR, "INVALID_HISTORY_RESPONSE");
      }
      return payload;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError(DEFAULT_HISTORY_ERROR);
    }
  }

  async deleteHistoryTrashItem(input: DeleteHistoryTrashInput): Promise<void> {
    try {
      await this.httpClient.request<void>("/api/history", {
        method: "DELETE",
        body: input,
        defaultErrorMessage: DEFAULT_HISTORY_ERROR,
      });
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DataSourceError(DEFAULT_HISTORY_ERROR);
    }
  }
}
