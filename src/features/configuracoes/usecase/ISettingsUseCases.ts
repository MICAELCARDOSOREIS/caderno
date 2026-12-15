import type {
  AddAiModelOutcome,
  AiConnectionAction,
  AiConnectionFormInput,
  CustomAiModel,
  EndpointParseResult,
  HistoryKind,
  HistoryOverview,
  HistoryRestorePayload,
  HistoryTrashEntry,
  IssueMcpTokenInput,
  McpStatus,
  OfflineIdeaDraft,
  PrivateAiConfigPatch,
  PublicAiConfig,
  PushStatus,
} from "@/features/configuracoes/model/SettingsTypes";

export type PreparedAddAiModel =
  | { kind: "list_full"; candidate: CustomAiModel }
  | { kind: "ready"; nextModels: CustomAiModel[] };

/**
 * Casos de uso da feature `configuracoes`.
 */
export interface ISettingsUseCases {
  loadAiConfig(signal?: AbortSignal): Promise<PublicAiConfig>;
  saveAiConfig(patch: PrivateAiConfigPatch): Promise<PublicAiConfig>;
  prepareAddAiModel(
    currentModels: CustomAiModel[],
    rawLabel: string,
    rawModelId: string,
  ): PreparedAddAiModel;
  addAiModel(
    currentModels: CustomAiModel[],
    rawLabel: string,
    rawModelId: string,
  ): Promise<AddAiModelOutcome>;
  removeAiModel(
    currentModels: CustomAiModel[],
    id: string,
  ): Promise<PublicAiConfig>;
  saveSelectedModels(chosen: CustomAiModel[]): Promise<PublicAiConfig>;
  discoverAiModels(): Promise<CustomAiModel[]>;
  testAiModel(id: string): Promise<void>;
  parseEndpointInput(currentUrl: string, nextUrl: string): EndpointParseResult;
  buildAiConnectionPatch(
    action: AiConnectionAction,
    form: AiConnectionFormInput,
  ): { patch: PrivateAiConfigPatch; successMessage: string };

  loadMcpStatus(): Promise<McpStatus>;
  issueMcpToken(
    input: IssueMcpTokenInput,
  ): Promise<{ token: string; status: McpStatus }>;
  revokeMcpAccess(): Promise<McpStatus>;
  discardMcpDraft(id: string): Promise<McpStatus>;

  loadPushStatus(): Promise<PushStatus>;
  getPushPublicKey(): Promise<string>;
  enablePush(subscription: Record<string, unknown>): Promise<void>;
  disablePush(): Promise<void>;

  loadHistoryOverview(expectedEmail: string): Promise<HistoryOverview>;
  restoreRevision(
    revision: number,
    expectedEmail: string,
  ): Promise<HistoryRestorePayload>;
  restoreTrashItem(
    kind: HistoryKind,
    item: string,
    expectedEmail: string,
  ): Promise<HistoryRestorePayload>;
  deleteTrashItem(
    entry: HistoryTrashEntry,
    expectedEmail: string,
  ): Promise<HistoryOverview>;

  buildIdeaFromOfflineNote(note: string): OfflineIdeaDraft;
}
