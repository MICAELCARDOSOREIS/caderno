import type {
  AgendaTask,
  CadernoState,
  GoalItem,
  LibraryItem,
  TaskCategory,
  TaskRecurrence,
} from "@/shared/types/domain";

export type AgendaFilter = "all" | TaskCategory;

export interface ProposedNextStep {
  task: AgendaTask | undefined;
  count: number;
  slot: string;
}

export interface PlannedBlock {
  task: AgendaTask;
  date: string;
  time: string;
}

export interface NewTaskFormInput {
  title: string;
  subtitle: string;
  category: TaskCategory;
  date: string;
  time: string;
  recurrence: TaskRecurrence;
  urgent: boolean;
  goalId?: string;
  spaceId?: string;
}

export interface DailyWrapUpSummary {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  habitsDone: number;
  totalHabits: number;
  focusMinutes: number;
}

export type WeeklyMetricKey = "tarefas" | "hábitos" | "foco";

export interface WeeklyDayPoint {
  date: string;
  tarefas: number;
  hábitos: number;
  foco: number;
}

export interface WeeklyReviewMetrics {
  completedTasks: number;
  totalTasks: number;
  habitChecks: number;
  focusBlocks: number;
  focusMinutes: number;
  completedGoals: number;
  totalGoals: number;
}

export interface WeeklyReviewSummary {
  metrics: WeeklyReviewMetrics;
  days: WeeklyDayPoint[];
  maxDayValue: number;
}

export type MonthlyMetricKey = "done" | "minutes" | "checks";

export interface MonthlyBucket {
  date: string;
  done: number;
  total: number;
  minutes: number;
  checks: number;
}

export interface MonthlyAnalysis {
  months: MonthlyBucket[];
  current: MonthlyBucket;
  previous: MonthlyBucket;
  diff: number;
  completionPercent: number | null;
  high: number;
}

export const PANEL_SECTION_NAMES = [
  "Planejamento",
  "Agenda e rotina",
  "Acesso rápido",
  "Fechamento",
  "Revisão semanal",
  "Produtividade mensal",
] as const;

export interface PanelLayout {
  order: number[];
  hidden: number[];
}

export interface TodayAiPlanRequest {
  prompt: string;
  model?: string;
  signal?: AbortSignal;
}

export interface TodayAiPlanResponse {
  content: string;
  local?: boolean;
}

export interface TodayAiPrioritizeRequest {
  blocks: PlannedBlock[];
  model?: string;
  signal?: AbortSignal;
}

export interface TodayAgendaSummary {
  todayTasks: AgendaTask[];
  pendingTodayCount: number;
  readingQueue: LibraryItem[];
  goalTitleById: Record<string, string>;
}

export type TodaySourceState = Pick<
  CadernoState,
  "tasks" | "habits" | "goals" | "library" | "focus"
>;

export interface TodayDayPlanContext {
  proposed: ProposedNextStep;
  localPlan: PlannedBlock[];
  highlightedGoal: GoalItem | undefined;
  prompt: string;
}
