import type {
  AgendaTask,
  CustomSpace,
  GoalItem,
  IdeaItem,
  LibraryItem,
  SemanticRole,
  SpaceIconName,
  SpaceNoteItem,
} from "@/shared/types/domain";

export type SpaceNoteFilter = "all" | "pending" | "done";

export type SpaceViewMode = "list" | "map";

export type LinkEntityType = "task" | "goal" | "idea" | "library";

export interface SpaceIconMetadata {
  label: string;
  role: SemanticRole;
  description: string;
}

export const SPACE_ICON_METADATA: Record<SpaceIconName, SpaceIconMetadata> = {
  projetos: {
    label: "Projetos",
    role: "work",
    description: "Reúna anotações, próximos passos e entregas deste projeto.",
  },
  ideias: {
    label: "Ideias",
    role: "focus",
    description: "Capture rascunhos, referências e insights em um só lugar.",
  },
  metas: {
    label: "Metas",
    role: "habit",
    description: "Acompanhe marcos e pequenas ações ligadas a este objetivo.",
  },
  leitura: {
    label: "Leitura",
    role: "personal",
    description: "Registre trechos, livros e materiais para consultar depois.",
  },
};

export const VALID_SPACE_ICONS: readonly SpaceIconName[] = [
  "projetos",
  "ideias",
  "metas",
  "leitura",
];

export interface SpaceShortcut {
  href: string;
  title: string;
  countLabel: string;
  description: string;
  highlighted: boolean;
}

export interface SpaceLinkedItems {
  tasks: AgendaTask[];
  goals: GoalItem[];
  ideas: IdeaItem[];
  library: LibraryItem[];
}

export interface SpaceAvailableOption {
  id: string;
  label: string;
}

export interface SpaceMapBranch {
  title: string;
  items: string[];
}

export interface SpaceMarkdownExport {
  filename: string;
  content: string;
}

export interface SpaceSummary {
  totalNotes: number;
  completedNotes: number;
  pendingNotes: number;
  tasksCount: number;
  goalsCount: number;
  ideasCount: number;
  libraryCount: number;
  totalLinked: number;
}

export interface SpaceWorkspaceSnapshot {
  spaces: CustomSpace[];
  tasks: AgendaTask[];
  goals: GoalItem[];
  ideas: IdeaItem[];
  library: LibraryItem[];
}

export interface SpaceNotesImportResult {
  nextNotes: SpaceNoteItem[];
  importedCount: number;
}
