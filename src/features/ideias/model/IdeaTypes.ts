import type {
  AgendaTask,
  GoalItem,
  IdeaItem,
  TaskCategory,
} from "@/shared/types/domain";

export type IdeaFilter = "all" | "pinned" | "drafts";

export type IdeaSortOrder = "recent" | "pinned_first" | "title_asc";

export interface CreateIdeaInput {
  title: string;
  content: string;
  category: TaskCategory;
  pinned?: boolean;
  draft?: boolean;
  spaceId?: string;
  tags?: string[];
}

export interface UpdateIdeaInput {
  title?: string;
  content?: string;
  category?: TaskCategory;
  pinned?: boolean;
  draft?: boolean;
  spaceId?: string;
  tags?: string[];
}

export type PreparedIdeaInput = Omit<IdeaItem, "id" | "dateLabel">;

export interface IdeaSearchOptions {
  filter?: IdeaFilter;
  query?: string;
  sortBy?: IdeaSortOrder;
}

export interface IdeaSectionedResult {
  filtered: IdeaItem[];
  pinned: IdeaItem[];
  recent: IdeaItem[];
}

export interface MarkdownImportInput {
  fileName: string;
  rawText: string;
}

export interface PromoteIdeaToTaskInput {
  idea: IdeaItem;
  date: string;
  time?: string;
}

export type PromotedTaskInput = Omit<AgendaTask, "id" | "completed">;

export interface PromoteIdeaToGoalInput {
  idea: IdeaItem;
  target?: number | string;
  unitLabel?: string;
}

export type PromotedGoalInput = Omit<GoalItem, "id">;
