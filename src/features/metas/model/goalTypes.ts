import type {
  AgendaTask,
  FocusSessionState,
  GoalItem,
  HabitItem,
} from "@/shared/types/domain";

export type GoalsTab = "in_progress" | "completed";

export type GoalStatusFilter = "all" | GoalsTab;

export interface GoalCreateFormInput {
  title: string;
  description: string;
  categoryIndex: number;
  target: string | number;
  unitLabel: string;
  spaceId?: string;
}

export interface GoalEditFormInput {
  title: string;
  description: string;
  target: string | number;
  unitLabel: string;
}

export type GoalFormInput = Omit<GoalItem, "id">;

export interface GoalFilter {
  status?: GoalStatusFilter;
  spaceId?: string;
  search?: string;
}

export interface GoalLinkedMetrics {
  tasksCount: number;
  completedTasksCount: number;
  habitsCount: number;
  focusSessionsCount: number;
  focusMinutesTotal: number;
  isFocusPriority: boolean;
  totalLinks: number;
}

export interface GoalSummary {
  total: number;
  inProgressCount: number;
  completedCount: number;
  completionRatio: number;
  topGoal: GoalItem | null;
  topGoalPercentage: number;
}

export interface GoalWorkspaceSnapshot {
  goals: GoalItem[];
  tasks?: AgendaTask[];
  habits?: HabitItem[];
  focus?: FocusSessionState;
}

export interface GoalGroupedResult {
  inProgress: GoalItem[];
  completed: GoalItem[];
  filtered: GoalItem[];
  summary: GoalSummary;
  linkedMetricsByGoalId: Record<string, GoalLinkedMetrics>;
}
