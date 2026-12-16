export type SemanticRole =
  | "focus"
  | "work"
  | "personal"
  | "habit"
  | "done"
  | "urgent";

export type TaskCategory = "work" | "personal";

export interface UserProfile {
  name: string;
  email: string;
  authenticated: boolean;
}

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly";

export interface AgendaTask {
  id: string;
  title: string;
  subtitle: string;
  category: TaskCategory;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm (24h)
  completed: boolean;
  urgent?: boolean;
  recurrence?: TaskRecurrence;
  monthDay?: number;
  inProgress?: boolean;
  subtasks?: TaskSubtask[];
  goalId?: string;
  spaceId?: string;
}

export interface FocusSessionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  label: string;
  goalId?: string;
}

export interface FocusSessionState {
  priorityTitle: string;
  priorityDescription: string;
  durationMinutes: number;
  goalId?: string;
  sessions?: FocusSessionRecord[];
}

export interface HabitItem {
  id: string;
  title: string;
  description: string;
  frequency: "Diário" | "Semanal";
  completedToday: boolean;
  dates?: string[];
  goalId?: string;
}

export interface IdeaItem {
  id: string;
  title: string;
  content: string;
  category: TaskCategory;
  pinned: boolean;
  draft: boolean;
  dateLabel: string;
  spaceId?: string;
}

export interface GoalItem {
  id: string;
  title: string;
  description: string;
  badgeLabel: "Projeto" | "Foco" | "Leitura";
  role: "work" | "focus" | "personal";
  current: number;
  target: number;
  unitLabel: string;
  spaceId?: string;
}

export const readingStates = ["Quero ler", "Lendo", "Concluído", "Abandonado"] as const;

export interface StickyNoteItem {
  id: string;
  text: string;
  quote?: string;
  color: "focus" | "habit" | "personal" | "work";
  createdAt: string;
  x?: number;
  y?: number;
}

export interface ReviewCard {
  id: string;
  question: string;
  answer: string;
  due: string;
  step: number;
}

export interface BoardDocument {
  title: string;
  pages: string[];
  width: number;
  x?: number;
  y: number;
}

export interface LibraryItem {
  boardDocument?: BoardDocument;
  block?: import("../lib/workspace-block").WorkspaceBlock;
  boardId?: string;
  layout?: import("../lib/studio").BoardLayout;
  position?: { x: number; y: number };
  sheetWidth?: number;
  typography?: {
    font?: "sans-serif" | "serif" | "monospace";
    size?: number;
    align?: "left" | "center" | "right" | "justify";
    spacing?: number;
  };
  sticky?: boolean;
  mark?: import("../lib/studio").BoardMark;
  reviews?: ReviewCard[];
  studio?: import("../lib/studio").StudioData;
  related?: string[];
  versions?: { savedAt: number; title: string; content: string }[];
  bookmarks?: number[];
  stickyNotes?: StickyNoteItem[];
  favorite?: boolean;
  pinned?: boolean;
  archived?: boolean;
  trashed?: boolean;
  accessed?: number;
  editedAt?: number;
  isBoard?: boolean;
  collection?: string;
  tags?: string[];
  reading?: typeof readingStates[number];
  page?: number;
  pages?: number;
  author?: string;
  year?: number;
  cover?: string;
  rating?: number;
  notes?: string;
  highlights?: string[];
  fileId?: string;
  fileName?: string;
  truncated?: boolean;
  id: string;
  type: "Documento" | "Livro" | "Link";
  title: string;
  subtitle: string;
  addedLabel: string;
  url?: string;
  spaceId?: string;
  content?: string;
}

export type SpaceIconName = "projetos" | "ideias" | "metas" | "leitura";

export interface SpaceNoteItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface CustomSpace {
  notes?: SpaceNoteItem[];
  id: string;
  slug: string;
  name: string;
  icon: SpaceIconName;
}

export interface ChatMessage {
  art?: import("./diary").Art;
  proposals?: import("../lib/assistant-actions").Proposal[];
  images?: string[];
  source?: string;
  id: string;
  sender: "user" | "assistant";
  content: string;
  timestamp: string;
  suggestedTask?: {
    title: string;
    subtitle: string;
    category: TaskCategory;
    time: string;
    applied?: boolean;
  };
}

export type ChatMode = "editorial" | "direto" | "professor" | "revisor";

export interface ChatConversation {
  id: string;
  title: string;
  dateLabel: string;
  pinned?: boolean;
  mode?: ChatMode;
  messages: ChatMessage[];
}

export interface CadernoState {
  links?: { from:string; to:string }[];
  user: UserProfile;
  tasks: AgendaTask[];
  focus: FocusSessionState;
  habits: HabitItem[];
  ideas: IdeaItem[];
  diary?: Record<string, import("./diary").DiaryEntry>;
  journals?: import("./diary").Journal[];
  coverStickers?: import("./diary").Sticker[];
  goals: GoalItem[];
  library: LibraryItem[];
  spaces: CustomSpace[];
  conversations: ChatConversation[];
}
