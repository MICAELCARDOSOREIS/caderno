import { AuthError, DataSourceError } from "@/shared/model/errors/DomainErrors";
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

export interface MemorySettingsOptions {
  initialAiConfig?: Partial<PublicAiConfig>;
  discoveredModels?: CustomAiModel[];
  initialMcpStatus?: McpStatus;
  validMcpPassword?: string;
  initialPushStatus?: PushStatus;
  initialHistory?: HistoryOverview;
  revisionsData?: Record<number, Record<string, unknown>>;
  trashData?: Record<string, Record<string, unknown>>;
}

/**
 * Implementação em memória do DataSource de configurações para testes e modo offline.
 */
export class MemorySettingsDataSource implements ISettingsDataSource {
  private aiConfig: PublicAiConfig;
  private discoveredModels: CustomAiModel[];
  private mcpStatus: McpStatus;
  private pushStatus: PushStatus;
  private historyOverview: HistoryOverview;
  private revisionsData: Record<number, Record<string, unknown>>;
  private trashData: Record<string, Record<string, unknown>>;
  private readonly validMcpPassword?: string;
  private tokenSequence = 0;

  constructor(options: MemorySettingsOptions = {}) {
    this.aiConfig = {
      apiBaseUrl: "",
      encryptedStorage: true,
      hasApiKey: false,
      apiKeyPreview: "",
      models: [],
      imageModel: "",
      ...options.initialAiConfig,
    };
    this.discoveredModels = options.discoveredModels
      ? [...options.discoveredModels]
      : [
          {
            id: "auto-llama31",
            label: "llama-3.1-70b-instruct",
            modelId: "meta/llama-3.1-70b-instruct",
          },
        ];
    this.mcpStatus = options.initialMcpStatus
      ? structuredClone(options.initialMcpStatus)
      : { access: null, drafts: [] };
    this.validMcpPassword = options.validMcpPassword;
    this.pushStatus = options.initialPushStatus
      ? { ...options.initialPushStatus }
      : { enabled: false, key: "mock-vapid-public-key" };
    this.historyOverview = options.initialHistory
      ? structuredClone(options.initialHistory)
      : { email: "usuario@caderno.app", trash: [], versions: [] };
    this.revisionsData = options.revisionsData
      ? structuredClone(options.revisionsData)
      : {};
    this.trashData = options.trashData ? structuredClone(options.trashData) : {};
  }

  async getAiConfig(): Promise<PublicAiConfig> {
    return structuredClone(this.aiConfig);
  }

  async saveAiConfig(patch: PrivateAiConfigPatch): Promise<PublicAiConfig> {
    if (patch.apiBaseUrl !== undefined) {
      this.aiConfig.apiBaseUrl = patch.apiBaseUrl;
    }
    if (patch.imageModel !== undefined) {
      this.aiConfig.imageModel = patch.imageModel;
    }
    if (patch.models !== undefined) {
      this.aiConfig.models = structuredClone(patch.models);
    }
    if (patch.apiKey !== undefined) {
      const trimmed = patch.apiKey.trim();
      this.aiConfig.hasApiKey = trimmed.length > 0;
      this.aiConfig.apiKeyPreview =
        trimmed.length === 0
          ? ""
          : trimmed.length <= 4
            ? "••••"
            : `••••${trimmed.slice(-4)}`;
    }
    return structuredClone(this.aiConfig);
  }

  async discoverAiModels(): Promise<CustomAiModel[]> {
    return structuredClone(this.discoveredModels);
  }

  async testAiModel(id: string): Promise<void> {
    const exists = this.aiConfig.models.some((model) => model.id === id);
    if (!exists) {
      throw new DataSourceError("Salve uma API própria e escolha um modelo.");
    }
  }

  async getMcpStatus(): Promise<McpStatus> {
    return structuredClone(this.mcpStatus);
  }

  async issueMcpToken(input: IssueMcpTokenInput): Promise<IssueMcpTokenResult> {
    if (
      this.validMcpPassword !== undefined &&
      input.password !== this.validMcpPassword
    ) {
      throw new AuthError("Não foi possível concluir. Confira a sessão e a senha.");
    }
    this.tokenSequence += 1;
    const expires = Date.now() + 30 * 86_400_000;
    const canRead = input.level === "full" ? 2 : input.level === "read" ? 1 : 0;
    this.mcpStatus.access = { expires, can_read: canRead };
    return {
      token: `cad_memory_${this.tokenSequence}`,
      expires,
    };
  }

  async revokeMcpAccess(): Promise<void> {
    this.mcpStatus.access = null;
    this.mcpStatus.drafts = [];
  }

  async discardMcpDraft(id: string): Promise<void> {
    this.mcpStatus.drafts = this.mcpStatus.drafts.filter((draft) => draft.id !== id);
  }

  async getPushStatus(): Promise<PushStatus> {
    return { ...this.pushStatus };
  }

  async savePushSubscription(payload: PushSubscriptionPayload): Promise<void> {
    if ("disable" in payload && payload.disable === true) {
      this.pushStatus.enabled = false;
      return;
    }
    this.pushStatus.enabled = true;
  }

  async getHistoryOverview(): Promise<HistoryOverview> {
    return structuredClone(this.historyOverview);
  }

  async getHistoryRevision(revision: number): Promise<HistoryRestorePayload> {
    const data = this.revisionsData[revision];
    if (!data) {
      throw new DataSourceError("Versão não encontrada no histórico.", "NOT_FOUND", 404);
    }
    return {
      email: this.historyOverview.email,
      data: structuredClone(data),
    };
  }

  async getHistoryTrashItem(
    kind: HistoryKind,
    item: string,
  ): Promise<HistoryRestorePayload> {
    const key = `${kind}:${item}`;
    const data = this.trashData[key];
    if (!data) {
      throw new DataSourceError("Item não encontrado na lixeira.", "NOT_FOUND", 404);
    }
    return {
      email: this.historyOverview.email,
      data: structuredClone(data),
    };
  }

  async deleteHistoryTrashItem(input: DeleteHistoryTrashInput): Promise<void> {
    this.historyOverview.trash = this.historyOverview.trash.filter(
      (entry) => !(entry.kind === input.kind && entry.item === input.item),
    );
    delete this.trashData[`${input.kind}:${input.item}`];
  }
}
