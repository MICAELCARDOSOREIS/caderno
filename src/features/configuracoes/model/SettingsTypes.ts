import type { Action } from "@/shared/lib/assistant-actions";

export const CONFIG_SECTION_IDS = [
  "conta",
  "avisos",
  "offline",
  "api",
  "ia",
  "mcp",
  "dados",
] as const;

export type ConfigSectionId = (typeof CONFIG_SECTION_IDS)[number];

export const MAX_AI_MODELS = 12;

export const REMINDERS_STORAGE_KEY = "caderno-reminders";
export const OFFLINE_NOTE_STORAGE_KEY = "caderno-offline-note";

export interface CustomAiModel {
  id: string;
  label: string;
  modelId: string;
}

export interface PublicAiConfig {
  apiBaseUrl: string;
  encryptedStorage: boolean;
  hasApiKey: boolean;
  apiKeyPreview: string;
  models: CustomAiModel[];
  imageModel: string;
}

export interface PrivateAiConfigPatch {
  apiBaseUrl?: string;
  apiKey?: string;
  models?: CustomAiModel[];
  imageModel?: string;
}

export type AiConnectionAction = "edit" | "remove" | "reset";

export interface AiConnectionFormInput {
  apiBaseUrl: string;
  apiKey: string;
  imageModel: string;
}

export type AddAiModelOutcome =
  | { kind: "saved"; config: PublicAiConfig }
  | { kind: "list_full"; candidate: CustomAiModel };

export interface EndpointParseResult {
  url: string;
  extractedToken: string;
  originChanged: boolean;
}

export type McpAccessLevel = "draft" | "read" | "full";

export const MCP_LEVEL_LABELS: Record<McpAccessLevel, string> = {
  draft: "Somente propostas",
  read: "Consulta resumida e propostas",
  full: "Acesso completo aos conteúdos",
};

export const MCP_CAN_READ_LABELS = [
  "Somente propostas",
  "Consulta resumida e propostas",
  "Acesso completo aos conteúdos",
] as const;

export interface McpAccessInfo {
  expires: number;
  can_read: number;
}

export interface McpDraft {
  id: string;
  created?: number;
  plan: Action[];
}

export interface McpStatus {
  access: McpAccessInfo | null;
  drafts: McpDraft[];
}

export interface IssueMcpTokenInput {
  password: string;
  level: McpAccessLevel;
}

export interface IssueMcpTokenResult {
  token: string;
  expires?: number;
}

export interface PushStatus {
  enabled: boolean;
  key?: string;
}

export type PushSubscriptionPayload = Record<string, unknown> | { disable: true };

export type HistoryKind =
  | "tasks"
  | "habits"
  | "ideas"
  | "goals"
  | "conversations"
  | "spaces";

export const HISTORY_KIND_LABELS: Record<HistoryKind, string> = {
  tasks: "Tarefa",
  habits: "Hábito",
  ideas: "Ideia",
  goals: "Meta",
  conversations: "Conversa",
  spaces: "Espaço",
};

export interface HistoryTrashEntry {
  kind: HistoryKind;
  item: string;
  saved: number;
  title: string;
}

export interface HistoryVersionEntry {
  revision: number;
  saved: number;
}

export interface HistoryOverview {
  email: string;
  trash: HistoryTrashEntry[];
  versions: HistoryVersionEntry[];
}

export interface HistoryRestorePayload {
  email: string;
  data: Record<string, unknown>;
}

export interface DeleteHistoryTrashInput extends HistoryTrashEntry {
  email: string;
}

export interface OfflineIdeaDraft {
  title: string;
  content: string;
  pinned: false;
  draft: false;
  category: "personal";
}
