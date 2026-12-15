import type {
  AgendaTask,
  GoalItem,
  HabitItem,
  LibraryItem,
} from "@/shared/types/domain";
import type {
  AgendaFilter,
  DailyWrapUpSummary,
  MonthlyAnalysis,
  MonthlyBucket,
  MonthlyMetricKey,
  NewTaskFormInput,
  PanelLayout,
  PlannedBlock,
  ProposedNextStep,
  TodayAgendaSummary,
  TodayDayPlanContext,
  TodaySourceState,
  WeeklyMetricKey,
  WeeklyReviewMetrics,
  WeeklyReviewSummary,
} from "../model/todayTypes";

/**
 * Contrato de casos de uso da feature Hoje.
 */
export interface ITodayUseCases {
  getGreeting(hour: number): string;
  formatOverlineDate(isoDate: string): string;
  summarizeToday(state: TodaySourceState, today: string): TodayAgendaSummary;
  filterAgendaTasks(tasks: AgendaTask[], filter: AgendaFilter): AgendaTask[];
  countCompletedTasks(tasks: AgendaTask[]): number;
  getReadingQueue(library: LibraryItem[], limit?: number): LibraryItem[];
  buildGoalTitleMap(goals: GoalItem[]): Record<string, string>;
  getHabitsDoneCount(habits: HabitItem[]): number;

  prepareNewTask(input: NewTaskFormInput): Omit<AgendaTask, "id" | "completed">;

  computeDailyWrapUp(state: TodaySourceState, today: string): DailyWrapUpSummary;
  formatMovedPendingFeedback(movedCount: number): string;

  computeWeeklyReview(
    state: TodaySourceState,
    today: string,
    metric: WeeklyMetricKey,
  ): WeeklyReviewSummary;
  buildWeeklyReviewPrompt(metrics: WeeklyReviewMetrics): string;

  isValidMonthKey(month: string): boolean;
  computeMonthBucket(
    state: TodaySourceState,
    month: string,
    today: string,
  ): MonthlyBucket;
  computeMonthlyAnalysis(
    state: TodaySourceState,
    month: string,
    metric: MonthlyMetricKey,
    today: string,
  ): MonthlyAnalysis;

  proposeNextStep(tasks: AgendaTask[], day: string, nowTime: string): ProposedNextStep;
  buildWeekPlan(tasks: AgendaTask[], today: string, nowTime: string): PlannedBlock[];
  reorderWeekPlan(plan: PlannedBlock[], reply: string): PlannedBlock[] | undefined;
  findHighlightedGoal(goals: GoalItem[]): GoalItem | undefined;
  buildDayPlanPrompt(
    task: AgendaTask | undefined,
    overdueCount: number,
    goal: GoalItem | undefined,
  ): string;
  buildDayPlanContext(
    state: TodaySourceState,
    today: string,
    nowTime: string,
  ): TodayDayPlanContext;
  suggestDayPlan(input: {
    task?: AgendaTask;
    overdueCount: number;
    goal?: GoalItem;
    model?: string;
    signal?: AbortSignal;
  }): Promise<{ prompt: string; text: string }>;
  prioritizeWeekPlan(input: {
    blocks: PlannedBlock[];
    model?: string;
    signal?: AbortSignal;
  }): Promise<PlannedBlock[]>;

  getDefaultPanelLayout(): PanelLayout;
  normalizePanelLayout(raw: unknown): PanelLayout;
  movePanelSection(layout: PanelLayout, index: number, delta: number): PanelLayout;
  togglePanelSection(layout: PanelLayout, sectionId: number, visible: boolean): PanelLayout;
}
