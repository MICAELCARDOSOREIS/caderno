import type {
  BoardKanbanData,
  BoardLayout,
  BoardMark,
  BoardTableData,
  BoardTimelineData,
  Diagram,
  MermaidDiagram,
  Sketch,
} from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";

export type LibraryFilter = "Todos" | "Quadros" | "Arquivos" | "Livros" | "Links" | "Favoritos";

export type LibrarySection =
  | "Ativos"
  | "Favoritos"
  | "Recentes"
  | "Quero ler"
  | "Lendo"
  | "Concluído"
  | "Arquivados"
  | "Lixeira";

export type LibrarySortOrder = "Adicionados" | "Título" | "Último acesso";

export type LibraryFileUsage = {
  usedBytes: number;
  fileCount: number;
  reclaimableBytes: number;
  quotaBytes: number;
};

export interface AiConfigModel {
  id: string;
  label: string;
  modelId: string;
}

export interface AiConfigPayload {
  models?: AiConfigModel[];
}

export interface ChatAiMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ChatAiResponse {
  content?: string;
  local?: boolean;
}

export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
export type Camera = Point & { zoom: number };
export type BoardView = Camera;
export type Guides = { x?: number; y?: number };

export type BoardObject = { item: LibraryItem; box: Box; rawBox?: Box; origin: Point };

export type BoardTool = "select" | "marquee" | "pan" | "link" | "pen" | "highlighter" | "eraser";
export type BoardGridMode = NonNullable<BoardLayout["grid"]>;
export type BoardAlignment = "left" | "center" | "right" | "top" | "middle" | "bottom";
export type BoardDistributeAxis = "horizontal" | "vertical";
export type FrameProgress = { done: number; total: number };
export type BoardLinkMeta = { label?: string; style?: "solid" | "dashed"; arrow?: boolean };
export type BoardKindFilter = "all" | "notes" | "frames" | "maps" | "structured";

export type BoardCommand =
  | "center"
  | "duplicate"
  | "group"
  | "ungroup"
  | "lock"
  | "delete"
  | "frame"
  | "arrange"
  | "all"
  | "present"
  | "fit"
  | "align-left"
  | "align-center"
  | "align-top"
  | "distribute-h"
  | "distribute-v"
  | "promote-task"
  | "promote-goal"
  | "frame-flashcards"
  | "export-md"
  | "export-png";

export type MarkDraft = Pick<LibraryItem, "id" | "title" | "content" | "mark">;

export type MapLibraryItem = LibraryItem & { studio: Diagram };
export type KanbanLibraryItem = LibraryItem & { studio: BoardKanbanData };
export type TableLibraryItem = LibraryItem & { studio: BoardTableData };
export type TimelineLibraryItem = LibraryItem & { studio: BoardTimelineData };
export type MermaidLibraryItem = LibraryItem & { studio: MermaidDiagram };
export type SketchLibraryItem = LibraryItem & { studio: Sketch };

export type TemplateId =
  | "brainstorm"
  | "swot"
  | "fluxograma"
  | "estudo"
  | "projeto"
  | "cornell"
  | "eisenhower"
  | "weekly-review";

export interface BoardTemplate {
  id: TemplateId;
  name: string;
  category: string;
  description: string;
  tone: BoardMark["tone"];
}

export type TemplateDraftItem = Omit<LibraryItem, "id" | "addedLabel">;

export type MermaidShape = "rect" | "round" | "diamond" | "circle";

export interface MermaidNode {
  id: string;
  label: string;
  shape: MermaidShape;
  x: number;
  y: number;
  w: number;
  h: number;
  tone: "work" | "focus" | "personal" | "habit" | "done";
}

export interface MermaidEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  thick: boolean;
}

export interface SequenceParticipant {
  id: string;
  label: string;
  x: number;
}

export interface SequenceMessage {
  id: string;
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  y: number;
}

export interface ParsedMermaid {
  kind: "flowchart" | "sequence" | "mindmap";
  direction: "TD" | "LR";
  width: number;
  height: number;
  nodes: MermaidNode[];
  edges: MermaidEdge[];
  participants?: SequenceParticipant[];
  messages?: SequenceMessage[];
  error?: string;
}

export type BoardHistoryLink = { from: string; to: string };

export type BoardHistoryPatchData = {
  block?: LibraryItem["block"];
  layout?: BoardLayout;
  position?: { x: number; y: number };
  sheetWidth?: number;
  mark?: BoardMark;
  trashed?: boolean;
  archived?: boolean;
  studio?: LibraryItem["studio"];
  title?: string;
  content?: string;
};

export type BoardHistoryEntry = {
  patches: {
    id: string;
    before: Partial<BoardHistoryPatchData>;
    after: Partial<BoardHistoryPatchData>;
  }[];
  links: BoardHistoryLink[];
};

export type BoardHistoryState = {
  undo: BoardHistoryEntry[];
  redo: BoardHistoryEntry[];
};

export type BoardAiAction = "mindmap" | "mermaid" | "summary" | "cluster";

export type BoardAiResult =
  | { kind: "mindmap"; title: string; branches: { title: string; items: string[] }[] }
  | { kind: "mermaid"; title: string; code: string }
  | { kind: "summary"; title: string; content: string }
  | { kind: "cluster"; groups: { title: string; itemIds: string[] }[] };

export type BoardAiExternalRequest = {
  model: string;
  instruction: string;
  key: string;
};

export type ReaderViewMode = "word" | "edit" | "split" | "preview";

export interface ReaderOutlineItem {
  level: number;
  text: string;
  offset: number;
}

export type BoardEditorSlots = {
  documentTools?: HTMLDivElement | null;
  side: HTMLDivElement | null;
  footer: HTMLDivElement | null;
  active: boolean;
  reveal: (element: HTMLElement) => void;
  focusSheet: (enabled: boolean) => void;
};

export type StudyMode =
  | "Traduzir" | "Exercícios" | "Feynman" | "Relações" | "Revisar" | "Níveis"
  | "Perguntar"
  | "Resumir"
  | "Flashcards"
  | "Tarefas"
  | "Mapa mental"
  | "Comparar"
  | "Buscar";

export interface RoutedEdge {
  path: string;
  arrow: string;
  labelX: number;
  labelY: number;
  textAnchor: "start" | "middle" | "end";
}

export interface AddLibraryItemInput {
  type: LibraryItem["type"];
  title: string;
  subtitle: string;
  url: string;
  collection: string;
  tagsRaw: string;
  spaceId: string;
  file?: File;
}

export type BoardMode = import("@/shared/lib/workspace-block").BlockKind | "planning" | "documents" | "maps" | "drawing" | "diagrams";
