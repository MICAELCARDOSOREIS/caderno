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
} from "./SettingsTypes";

/**
 * Contrato de acesso a dados externos da feature `configuracoes`.
 * Isola chamadas HTTP e persistência remota das camadas UseCase/ViewModel/View.
 */
export interface ISettingsDataSource {
  getAiConfig(signal?: AbortSignal): Promise<PublicAiConfig>;
  saveAiConfig(patch: PrivateAiConfigPatch): Promise<PublicAiConfig>;
  discoverAiModels(): Promise<CustomAiModel[]>;
  testAiModel(id: string): Promise<void>;

  getMcpStatus(): Promise<McpStatus>;
  issueMcpToken(input: IssueMcpTokenInput): Promise<IssueMcpTokenResult>;
  revokeMcpAccess(): Promise<void>;
  discardMcpDraft(id: string): Promise<void>;

  getPushStatus(): Promise<PushStatus>;
  savePushSubscription(payload: PushSubscriptionPayload): Promise<void>;

  getHistoryOverview(): Promise<HistoryOverview>;
  getHistoryRevision(revision: number): Promise<HistoryRestorePayload>;
  getHistoryTrashItem(kind: HistoryKind, item: string): Promise<HistoryRestorePayload>;
  deleteHistoryTrashItem(input: DeleteHistoryTrashInput): Promise<void>;
}
