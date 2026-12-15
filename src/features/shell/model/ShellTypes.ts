import type { SpaceIconName } from "@/shared/types/domain";

export interface SearchResult {
  body?: string;
  id: string;
  title: string;
  subtitle: string;
  section: string;
  href: string;
}

export type QuickSearchHighlightKey = "task" | "idea" | "chat";

export interface QuickSearchSelectionTarget {
  href: string;
  highlight?: {
    key: QuickSearchHighlightKey;
    id: string;
  };
}

export type ShellTheme = "claro" | "grafite" | "preto" | "contraste";
export type ShellShortcut = "k" | "j" | "off";

export interface ShellPreferences {
  theme: string;
  shortcut: string;
  first: string;
}

export const DEFAULT_SHELL_PREFERENCES: ShellPreferences = {
  theme: "grafite",
  shortcut: "k",
  first: "/hoje",
};

export const SHELL_FIRST_MODULE_OPTIONS: ReadonlyArray<{
  label: string;
  href: string;
}> = [
  { label: "Hoje", href: "/hoje" },
  { label: "Chat", href: "/chat" },
  { label: "Agenda", href: "/agenda" },
  { label: "Foco", href: "/foco" },
  { label: "Hábitos", href: "/habitos" },
  { label: "Ideias", href: "/ideias" },
  { label: "Diário", href: "/diario" },
  { label: "Metas", href: "/metas" },
  { label: "Biblioteca", href: "/biblioteca" },
];

export const SCREEN_RESULTS: readonly SearchResult[] = [
  { id: "nav-hoje", title: "Hoje", subtitle: "Visão geral do dia", section: "Telas", href: "/hoje" },
  { id: "nav-chat", title: "Chat IA", subtitle: "Assistente de planejamento", section: "Telas", href: "/chat" },
  { id: "nav-agenda", title: "Agenda", subtitle: "Semana e compromissos", section: "Telas", href: "/agenda" },
  { id: "nav-foco", title: "Foco do Dia", subtitle: "Cronômetro Pomodoro", section: "Telas", href: "/foco" },
  { id: "nav-habitos", title: "Hábitos", subtitle: "Rotina e constância", section: "Telas", href: "/habitos" },
  { id: "nav-ideias", title: "Ideias", subtitle: "Notas e rascunhos", section: "Telas", href: "/ideias" },
  { id: "nav-diario", title: "Diário", subtitle: "Caderno pessoal e registros por data", section: "Telas", href: "/diario" },
  { id: "nav-metas", title: "Metas", subtitle: "Objetivos e progresso", section: "Telas", href: "/metas" },
  { id: "nav-biblioteca", title: "Biblioteca", subtitle: "Livros, documentos e links", section: "Telas", href: "/biblioteca" },
];

export const VALID_SPACE_ICONS: readonly SpaceIconName[] = [
  "projetos",
  "ideias",
  "metas",
  "leitura",
];

export interface CreateSpaceInput {
  name: string;
  icon: SpaceIconName;
}

export interface IssueRecoveryInput {
  password: string;
}

export interface IssueRecoveryResult {
  code: string;
}

export interface DueTaskNotification {
  key: string;
  title: string;
  detail: string;
  route: string;
  routeLabel: string;
  role: "work" | "personal";
  color: string;
}
