import { chatEndpoint } from "@/shared/lib/chat-endpoint";
import {
  AuthError,
  ConflictError,
  DataSourceError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import type { ISettingsDataSource } from "@/features/configuracoes/model/ISettingsDataSource";
import {
  MAX_AI_MODELS,
  type AddAiModelOutcome,
  type AiConnectionAction,
  type AiConnectionFormInput,
  type CustomAiModel,
  type EndpointParseResult,
  type HistoryKind,
  type HistoryOverview,
  type HistoryRestorePayload,
  type HistoryTrashEntry,
  type IssueMcpTokenInput,
  type McpStatus,
  type OfflineIdeaDraft,
  type PrivateAiConfigPatch,
  type PublicAiConfig,
  type PushStatus,
} from "@/features/configuracoes/model/SettingsTypes";
import type {
  ISettingsUseCases,
  PreparedAddAiModel,
} from "./ISettingsUseCases";

function extractOrigin(address: string): string {
  try {
    return new URL(address).origin;
  } catch {
    return "";
  }
}

/**
 * Implementação pura dos casos de uso da feature `configuracoes`.
 */
export class SettingsUseCases implements ISettingsUseCases {
  constructor(private readonly dataSource: ISettingsDataSource) {}

  async loadAiConfig(signal?: AbortSignal): Promise<PublicAiConfig> {
    return this.dataSource.getAiConfig(signal);
  }

  async saveAiConfig(patch: PrivateAiConfigPatch): Promise<PublicAiConfig> {
    if (patch.apiBaseUrl !== undefined && patch.apiBaseUrl.trim().length > 0) {
      let parsed: URL;
      try {
        parsed = new URL(patch.apiBaseUrl.trim());
      } catch {
        throw new ValidationError("Informe um endereço de API válido.");
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new ValidationError("O endereço da API deve usar HTTP ou HTTPS.");
      }
    }

    if (patch.models !== undefined) {
      if (patch.models.length > MAX_AI_MODELS) {
        throw new ValidationError(
          `Selecione no máximo ${MAX_AI_MODELS} modelos personalizados.`,
        );
      }
      for (const model of patch.models) {
        if (!model.label.trim() || !model.modelId.trim()) {
          throw new ValidationError(
            "Informe o nome e o identificador do modelo.",
          );
        }
      }
    }

    return this.dataSource.saveAiConfig(patch);
  }

  prepareAddAiModel(
    currentModels: CustomAiModel[],
    rawLabel: string,
    rawModelId: string,
  ): PreparedAddAiModel {
    const label = rawLabel.trim();
    const modelId = rawModelId.trim();

    if (!label || !modelId) {
      throw new ValidationError("Informe o nome e o identificador do modelo.");
    }

    if (
      currentModels.length >= MAX_AI_MODELS &&
      !currentModels.some((model) => model.modelId === modelId)
    ) {
      return {
        kind: "list_full",
        candidate: {
          id: `m-${Date.now()}`,
          label,
          modelId,
        },
      };
    }

    if (currentModels.some((model) => model.modelId === modelId)) {
      throw new ConflictError("Esse ID já está cadastrado.");
    }

    return {
      kind: "ready",
      nextModels: [
        ...currentModels,
        { id: `m-${Date.now()}`, label, modelId },
      ],
    };
  }

  async addAiModel(
    currentModels: CustomAiModel[],
    rawLabel: string,
    rawModelId: string,
  ): Promise<AddAiModelOutcome> {
    const prepared = this.prepareAddAiModel(currentModels, rawLabel, rawModelId);
    if (prepared.kind === "list_full") {
      return prepared;
    }

    const config = await this.saveAiConfig({ models: prepared.nextModels });
    return { kind: "saved", config };
  }

  async removeAiModel(
    currentModels: CustomAiModel[],
    id: string,
  ): Promise<PublicAiConfig> {
    if (!id.trim()) {
      throw new ValidationError("Identificador do modelo inválido.");
    }
    const nextModels = currentModels.filter((model) => model.id !== id);
    return this.saveAiConfig({ models: nextModels });
  }

  async saveSelectedModels(chosen: CustomAiModel[]): Promise<PublicAiConfig> {
    if (chosen.length === 0) {
      throw new ValidationError("Selecione ao menos um modelo.");
    }
    if (chosen.length > MAX_AI_MODELS) {
      throw new ValidationError(
        `Selecione no máximo ${MAX_AI_MODELS} modelos.`,
      );
    }
    return this.saveAiConfig({ models: chosen });
  }

  async discoverAiModels(): Promise<CustomAiModel[]> {
    return this.dataSource.discoverAiModels();
  }

  async testAiModel(id: string): Promise<void> {
    if (!id.trim()) {
      throw new ValidationError("Escolha um modelo válido para testar.");
    }
    await this.dataSource.testAiModel(id);
  }

  parseEndpointInput(currentUrl: string, nextUrl: string): EndpointParseResult {
    if (/\/api\/v1\/vscode\//i.test(nextUrl)) {
      try {
        const parsed = chatEndpoint(nextUrl);
        if (parsed.token) {
          return {
            url: parsed.url,
            extractedToken: parsed.token,
            originChanged: false,
          };
        }
      } catch {
        // Endereço ainda pode estar incompleto durante a digitação.
      }
    }

    return {
      url: nextUrl,
      extractedToken: "",
      originChanged: extractOrigin(currentUrl) !== extractOrigin(nextUrl),
    };
  }

  buildAiConnectionPatch(
    action: AiConnectionAction,
    form: AiConnectionFormInput,
  ): { patch: PrivateAiConfigPatch; successMessage: string } {
    if (action === "edit") {
      const key = form.apiKey.trim() || undefined;
      return {
        patch: {
          apiBaseUrl: form.apiBaseUrl.trim(),
          apiKey: key,
          imageModel: form.imageModel.trim(),
        },
        successMessage: "API de IA salva.",
      };
    }

    if (action === "remove") {
      return {
        patch: { apiKey: "" },
        successMessage: "Chave da API removida do Caderno.",
      };
    }

    return {
      patch: { apiKey: "", apiBaseUrl: "", imageModel: "" },
      successMessage: "API de IA restaurada para o padrão.",
    };
  }

  async loadMcpStatus(): Promise<McpStatus> {
    return this.dataSource.getMcpStatus();
  }

  async issueMcpToken(
    input: IssueMcpTokenInput,
  ): Promise<{ token: string; status: McpStatus }> {
    if (!input.password || input.password.length === 0) {
      throw new ValidationError("Informe a senha da conta.");
    }
    const { token } = await this.dataSource.issueMcpToken(input);
    const status = await this.dataSource.getMcpStatus();
    return { token, status };
  }

  async revokeMcpAccess(): Promise<McpStatus> {
    await this.dataSource.revokeMcpAccess();
    return this.dataSource.getMcpStatus();
  }

  async discardMcpDraft(id: string): Promise<McpStatus> {
    if (!id.trim()) {
      throw new ValidationError("Identificador da proposta MCP inválido.");
    }
    await this.dataSource.discardMcpDraft(id);
    return this.dataSource.getMcpStatus();
  }

  async loadPushStatus(): Promise<PushStatus> {
    return this.dataSource.getPushStatus();
  }

  async getPushPublicKey(): Promise<string> {
    const status = await this.dataSource.getPushStatus();
    if (!status.key || status.key.trim().length === 0) {
      throw new DataSourceError(
        "Chave pública de notificações push indisponível.",
        "MISSING_VAPID_KEY",
      );
    }
    return status.key;
  }

  async enablePush(subscription: Record<string, unknown>): Promise<void> {
    await this.dataSource.savePushSubscription(subscription);
  }

  async disablePush(): Promise<void> {
    await this.dataSource.savePushSubscription({ disable: true });
  }

  async loadHistoryOverview(expectedEmail: string): Promise<HistoryOverview> {
    const overview = await this.dataSource.getHistoryOverview();
    if (overview.email !== expectedEmail) {
      throw new AuthError(
        "Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente.",
      );
    }
    return overview;
  }

  async restoreRevision(
    revision: number,
    expectedEmail: string,
  ): Promise<HistoryRestorePayload> {
    if (!Number.isInteger(revision) || revision < 0) {
      throw new ValidationError("Revisão do histórico inválida.");
    }
    const payload = await this.dataSource.getHistoryRevision(revision);
    if (payload.email !== expectedEmail) {
      throw new AuthError(
        "Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente.",
      );
    }
    return payload;
  }

  async restoreTrashItem(
    kind: HistoryKind,
    item: string,
    expectedEmail: string,
  ): Promise<HistoryRestorePayload> {
    if (!item.trim()) {
      throw new ValidationError("Item da lixeira inválido.");
    }
    const payload = await this.dataSource.getHistoryTrashItem(kind, item);
    if (payload.email !== expectedEmail) {
      throw new AuthError(
        "Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente.",
      );
    }
    return payload;
  }

  async deleteTrashItem(
    entry: HistoryTrashEntry,
    expectedEmail: string,
  ): Promise<HistoryOverview> {
    if (!expectedEmail.trim()) {
      throw new AuthError("Sessão inválida para remover item da lixeira.");
    }
    await this.dataSource.deleteHistoryTrashItem({
      ...entry,
      email: expectedEmail,
    });
    return this.loadHistoryOverview(expectedEmail);
  }

  buildIdeaFromOfflineNote(note: string): OfflineIdeaDraft {
    const trimmed = note.trim();
    if (!trimmed) {
      throw new ValidationError("Não há rascunho offline salvo para importar.");
    }
    return {
      title: trimmed.split("\n")[0].slice(0, 80),
      content: note,
      pinned: false,
      draft: false,
      category: "personal",
    };
  }
}
