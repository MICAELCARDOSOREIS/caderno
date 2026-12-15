import { getTodayISO } from "@/shared/lib/date";
import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type {
  AgendaTask,
  GoalItem,
  HabitItem,
  LibraryItem,
} from "@/shared/types/domain";
import type { ITodayAiDataSource } from "../model/ITodayAiDataSource";
import {
  PANEL_SECTION_NAMES,
  type AgendaFilter,
  type DailyWrapUpSummary,
  type MonthlyAnalysis,
  type MonthlyBucket,
  type MonthlyMetricKey,
  type NewTaskFormInput,
  type PanelLayout,
  type PlannedBlock,
  type ProposedNextStep,
  type TodayAgendaSummary,
  type TodayDayPlanContext,
  type TodaySourceState,
  type WeeklyDayPoint,
  type WeeklyMetricKey,
  type WeeklyReviewMetrics,
  type WeeklyReviewSummary,
} from "../model/todayTypes";
import type { ITodayUseCases } from "./ITodayUseCases";

const DEFAULT_PANEL_ORDER = PANEL_SECTION_NAMES.map((_, index) => index);

function timeToMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

/**
 * Propõe a próxima tarefa prioritária e o próximo horário livre no dia.
 */
export function propose(
  tasks: AgendaTask[],
  day: string,
  now: string,
): ProposedNextStep {
  const due = tasks
    .filter((t) => !t.completed && t.date <= day)
    .sort(
      (a, b) =>
        Number(!!b.urgent) - Number(!!a.urgent) ||
        a.date.localeCompare(b.date) ||
        a.time.localeCompare(b.time),
    );
  const overdue = due.filter((t) => t.date < day || t.time < now);
  const task = overdue[0] ?? due[0];
  const busy = tasks
    .filter((t) => t.date === day && t.id !== task?.id)
    .map((t) => timeToMinutes(t.time));
  let slot = "";
  if (overdue.length) {
    for (let start = 480; start <= 21 * 60; start += 30) {
      if (start <= timeToMinutes(now) || busy.some((n) => Math.abs(start - n) < 30)) {
        continue;
      }
      slot =
        String(Math.floor(start / 60)).padStart(2, "0") +
        (start % 60 ? ":30" : ":00");
      break;
    }
  }
  return { task, count: overdue.length, slot };
}

/**
 * Distribui tarefas em atraso em blocos de 30 minutos nos próximos 7 dias sem alterar as originais.
 */
export function weekPlan(
  tasks: AgendaTask[],
  today: string,
  now: string,
): PlannedBlock[] {
  const pending = tasks
    .filter((t) => !t.completed && (t.date < today || (t.date === today && t.time < now)))
    .sort(
      (a, b) =>
        Number(!!b.urgent) - Number(!!a.urgent) ||
        (a.date + a.time).localeCompare(b.date + b.time),
    );
  const plan: PlannedBlock[] = [];
  const day = new Date(`${today}T12:00:00Z`);
  for (let i = 0; i < 7 && plan.length < pending.length; i++, day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    const busy = tasks
      .filter((t) => t.date === date)
      .map((t) => timeToMinutes(t.time));
    for (let n = 480; n <= 1260 && plan.length < pending.length; n += 30) {
      const time = String(Math.floor(n / 60)).padStart(2, "0") + (n % 60 ? ":30" : ":00");
      if ((!i && time <= now) || busy.some((m) => Math.abs(m - n) < 30)) {
        continue;
      }
      plan.push({ task: pending[plan.length], date, time });
    }
  }
  return plan;
}

/**
 * Permuta apenas as tarefas entre os blocos exibidos, sem criar tarefas ou horários.
 */
export function reorderPlan(
  plan: PlannedBlock[],
  reply: string,
): PlannedBlock[] | undefined {
  if (!/^\s*\d+(?:\s*,\s*\d+)*\s*$/.test(reply)) return undefined;
  const order = reply.split(",").map(Number);
  if (
    order.length !== plan.length ||
    new Set(order).size !== plan.length ||
    order.some((n) => n < 1 || n > plan.length)
  ) {
    return undefined;
  }
  return plan.map((block, i) => ({ ...block, task: plan[order[i] - 1].task }));
}

function getLast7DaysSet(today: string): Set<string> {
  const base = new Date(`${today}T12:00:00Z`);
  const set = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - i);
    set.add(d.toISOString().slice(0, 10));
  }
  return set;
}

/**
 * Casos de uso da feature Hoje.
 * Concentra regras puras de planejamento, agregações e orquestração com a IA.
 */
export class TodayUseCases implements ITodayUseCases {
  constructor(private readonly aiDataSource: ITodayAiDataSource) {}

  getGreeting(hour: number): string {
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
  }

  formatOverlineDate(isoDate: string): string {
    const date = new Date(`${isoDate}T12:00:00`);
    const formatted = new Intl.DateTimeFormat("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(date);
    return formatted.toUpperCase();
  }

  summarizeToday(state: TodaySourceState, today: string): TodayAgendaSummary {
    const todayTasks = state.tasks.filter((task) => task.date === today);
    const pendingTodayCount = todayTasks.filter((task) => !task.completed).length;
    return {
      todayTasks,
      pendingTodayCount,
      readingQueue: this.getReadingQueue(state.library, 3),
      goalTitleById: this.buildGoalTitleMap(state.goals),
    };
  }

  filterAgendaTasks(tasks: AgendaTask[], filter: AgendaFilter): AgendaTask[] {
    if (filter === "all") return tasks;
    return tasks.filter((task) => task.category === filter);
  }

  countCompletedTasks(tasks: AgendaTask[]): number {
    return tasks.filter((task) => task.completed).length;
  }

  getReadingQueue(library: LibraryItem[], limit = 3): LibraryItem[] {
    return library
      .filter(
        (item) =>
          !item.archived &&
          !item.trashed &&
          (item.reading === "Lendo" || item.reading === "Quero ler"),
      )
      .slice(0, limit);
  }

  buildGoalTitleMap(goals: GoalItem[]): Record<string, string> {
    const map: Record<string, string> = {};
    for (const goal of goals) {
      map[goal.id] = goal.title;
    }
    return map;
  }

  getHabitsDoneCount(habits: HabitItem[]): number {
    return habits.filter((habit) => habit.completedToday).length;
  }

  prepareNewTask(input: NewTaskFormInput): Omit<AgendaTask, "id" | "completed"> {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para a tarefa.");
    }

    const trimmedSubtitle = input.subtitle.trim();
    const fallbackSubtitle = input.category === "work" ? "Trabalho" : "Pessoal";

    return {
      title: trimmedTitle,
      subtitle: trimmedSubtitle || fallbackSubtitle,
      category: input.category,
      date: input.date || getTodayISO(),
      time: input.time || "09:00",
      recurrence: input.recurrence,
      urgent: input.urgent,
      ...(input.goalId ? { goalId: input.goalId } : {}),
      ...(input.spaceId ? { spaceId: input.spaceId } : {}),
    };
  }

  computeDailyWrapUp(state: TodaySourceState, today: string): DailyWrapUpSummary {
    const todayTasks = state.tasks.filter((t) => t.date === today);
    const completedTasks = todayTasks.filter((t) => t.completed).length;
    const pendingTasks = todayTasks.length - completedTasks;
    const habitsDone = state.habits.filter((h) => {
      const dates = h.dates ?? (h.completedToday ? [today] : []);
      return dates.includes(today);
    }).length;
    const focusMinutes = (state.focus.sessions ?? [])
      .filter((s) => s.date === today)
      .reduce((acc, s) => acc + s.minutes, 0);

    return {
      totalTasks: todayTasks.length,
      completedTasks,
      pendingTasks,
      habitsDone,
      totalHabits: state.habits.length,
      focusMinutes,
    };
  }

  formatMovedPendingFeedback(movedCount: number): string {
    if (movedCount <= 0) return "";
    return movedCount === 1
      ? "1 tarefa pendente movida para amanhã."
      : `${movedCount} tarefas pendentes movidas para amanhã.`;
  }

  computeWeeklyReview(
    state: TodaySourceState,
    today: string,
    metric: WeeklyMetricKey,
  ): WeeklyReviewSummary {
    const weekDays = getLast7DaysSet(today);
    const days: WeeklyDayPoint[] = Array.from(weekDays)
      .reverse()
      .map((date) => ({
        date,
        tarefas: state.tasks.filter((t) => t.completed && t.date === date).length,
        hábitos: state.habits.filter(
          (h) => h.dates?.includes(date) ?? (date === today && h.completedToday),
        ).length,
        foco: (state.focus.sessions ?? []).reduce(
          (acc, s) => acc + (s.date === date ? s.minutes : 0),
          0,
        ),
      }));

    const weekTasks = state.tasks.filter((t) => weekDays.has(t.date));
    const completedTasks = weekTasks.filter((t) => t.completed).length;

    const habitChecks = state.habits.reduce((acc, h) => {
      const dates = h.dates ?? (h.completedToday ? [today] : []);
      return acc + dates.filter((d) => weekDays.has(d)).length;
    }, 0);

    const weekSessions = (state.focus.sessions ?? []).filter((s) =>
      weekDays.has(s.date),
    );
    const focusMinutes = weekSessions.reduce((acc, s) => acc + s.minutes, 0);
    const completedGoals = state.goals.filter((g) => g.current >= g.target).length;

    const metrics: WeeklyReviewMetrics = {
      completedTasks,
      totalTasks: weekTasks.length,
      habitChecks,
      focusBlocks: weekSessions.length,
      focusMinutes,
      completedGoals,
      totalGoals: state.goals.length,
    };

    const maxDayValue = Math.max(1, ...days.map((d) => d[metric]));

    return { metrics, days, maxDayValue };
  }

  buildWeeklyReviewPrompt(metrics: WeeklyReviewMetrics): string {
    return `Faça uma revisão rápida da minha semana: concluí ${metrics.completedTasks} de ${metrics.totalTasks} tarefas, ${metrics.habitChecks} check-ins de hábitos, ${metrics.focusBlocks} blocos de foco (${metrics.focusMinutes} min) e ${metrics.completedGoals} de ${metrics.totalGoals} metas. O que ajustar para a próxima semana?`;
  }

  isValidMonthKey(month: string): boolean {
    return /^\d{4}-\d{2}$/.test(month);
  }

  computeMonthBucket(
    state: TodaySourceState,
    month: string,
    today: string,
  ): MonthlyBucket {
    const tasks = state.tasks.filter((t) => t.date.slice(0, 7) === month);
    const done = tasks.filter((t) => t.completed).length;
    const sessions =
      state.focus.sessions?.filter((f) => f.date.slice(0, 7) === month) ?? [];
    const minutes = sessions.reduce((n, f) => n + f.minutes, 0);
    const checks = state.habits
      .flatMap((h) => h.dates ?? (h.completedToday ? [today] : []))
      .filter((d) => d.slice(0, 7) === month).length;
    return { date: month, done, total: tasks.length, minutes, checks };
  }

  computeMonthlyAnalysis(
    state: TodaySourceState,
    month: string,
    metric: MonthlyMetricKey,
    today: string,
  ): MonthlyAnalysis {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(`${month}-01T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + i - 5);
      const date = d.toISOString().slice(0, 7);
      return this.computeMonthBucket(state, date, today);
    });
    const current = months[5];
    const previous = months[4];
    const high = Math.max(1, ...months.map((m) => m[metric]));
    const diff = current[metric] - previous[metric];
    const completionPercent = current.total
      ? Math.round((current.done / current.total) * 100)
      : null;

    return {
      months,
      current,
      previous,
      diff,
      completionPercent,
      high,
    };
  }

  proposeNextStep(
    tasks: AgendaTask[],
    day: string,
    nowTime: string,
  ): ProposedNextStep {
    return propose(tasks, day, nowTime);
  }

  buildWeekPlan(
    tasks: AgendaTask[],
    today: string,
    nowTime: string,
  ): PlannedBlock[] {
    return weekPlan(tasks, today, nowTime);
  }

  reorderWeekPlan(
    plan: PlannedBlock[],
    reply: string,
  ): PlannedBlock[] | undefined {
    return reorderPlan(plan, reply);
  }

  findHighlightedGoal(goals: GoalItem[]): GoalItem | undefined {
    return goals
      .filter((g) => g.current < g.target && g.current >= g.target * 0.8)
      .sort((a, b) => b.current / b.target - a.current / a.target)[0];
  }

  buildDayPlanPrompt(
    task: AgendaTask | undefined,
    overdueCount: number,
    goal: GoalItem | undefined,
  ): string {
    return (
      "Ajude a planejar o restante do dia. " +
      (task
        ? `Tenho ${overdueCount} tarefas em atraso. Minha prioridade é “${task.title}”. `
        : "") +
      (goal
        ? `Minha meta “${goal.title}” está em ${goal.current}/${goal.target} ${goal.unitLabel}. `
        : "") +
      "Proponha uma sequência curta. Não altere nada sem minha confirmação."
    );
  }

  buildDayPlanContext(
    state: TodaySourceState,
    today: string,
    nowTime: string,
  ): TodayDayPlanContext {
    const proposed = this.proposeNextStep(state.tasks, today, nowTime);
    const localPlan = this.buildWeekPlan(state.tasks, today, nowTime);
    const highlightedGoal = this.findHighlightedGoal(state.goals);
    const prompt = this.buildDayPlanPrompt(
      proposed.task,
      proposed.count,
      highlightedGoal,
    );
    return { proposed, localPlan, highlightedGoal, prompt };
  }

  async suggestDayPlan(input: {
    task?: AgendaTask;
    overdueCount: number;
    goal?: GoalItem;
    model?: string;
    signal?: AbortSignal;
  }): Promise<{ prompt: string; text: string }> {
    if (!input.task && !input.goal) {
      throw new ValidationError(
        "Não há tarefas pendentes ou metas próximas da conclusão para gerar um plano.",
      );
    }

    const prompt = this.buildDayPlanPrompt(
      input.task,
      input.overdueCount,
      input.goal,
    );
    const result = await this.aiDataSource.suggestDayPlan({
      prompt,
      model: input.model,
      signal: input.signal,
    });

    if (result.local) {
      return {
        prompt,
        text: "Configure um provedor de IA em Configurações para gerar o plano. A sugestão local continua disponível.",
      };
    }

    return { prompt, text: result.content };
  }

  async prioritizeWeekPlan(input: {
    blocks: PlannedBlock[];
    model?: string;
    signal?: AbortSignal;
  }): Promise<PlannedBlock[]> {
    if (input.blocks.length < 2 || input.blocks.length > 10) {
      throw new ValidationError(
        "Para priorizar com IA, reduza a lista para entre 2 e 10 atrasos.",
      );
    }

    const reply = await this.aiDataSource.prioritizeSchedule({
      blocks: input.blocks,
      model: input.model,
      signal: input.signal,
    });

    const reordered = this.reorderWeekPlan(input.blocks, reply);
    if (!reordered) {
      throw new DataSourceError(
        "A IA não devolveu uma ordem válida. Mantivemos os horários locais.",
      );
    }

    return reordered;
  }

  getDefaultPanelLayout(): PanelLayout {
    return { order: [...DEFAULT_PANEL_ORDER], hidden: [] };
  }

  normalizePanelLayout(raw: unknown): PanelLayout {
    if (!raw || typeof raw !== "object") {
      return this.getDefaultPanelLayout();
    }
    const candidate = raw as { order?: unknown; hidden?: unknown };
    if (!Array.isArray(candidate.order) || !Array.isArray(candidate.hidden)) {
      return this.getDefaultPanelLayout();
    }

    const order = [...candidate.order];
    if (order.length === 5) {
      order.push(5);
    }

    const validOrder =
      order.every((item) => typeof item === "number") &&
      [...order].sort((a, b) => a - b).join(",") === DEFAULT_PANEL_ORDER.join(",");

    if (!validOrder) {
      return this.getDefaultPanelLayout();
    }

    const hidden = candidate.hidden.filter(
      (item): item is number =>
        typeof item === "number" && DEFAULT_PANEL_ORDER.includes(item),
    );

    if (hidden.length >= order.length) {
      return { order, hidden: [] };
    }

    return { order, hidden };
  }

  movePanelSection(layout: PanelLayout, index: number, delta: number): PanelLayout {
    const target = index + delta;
    if (
      index < 0 ||
      index >= layout.order.length ||
      target < 0 ||
      target >= layout.order.length
    ) {
      return layout;
    }
    const nextOrder = [...layout.order];
    nextOrder.splice(target, 0, nextOrder.splice(index, 1)[0]);
    return { order: nextOrder, hidden: layout.hidden };
  }

  togglePanelSection(
    layout: PanelLayout,
    sectionId: number,
    visible: boolean,
  ): PanelLayout {
    if (visible) {
      return {
        order: layout.order,
        hidden: layout.hidden.filter((id) => id !== sectionId),
      };
    }
    if (
      layout.hidden.includes(sectionId) ||
      layout.hidden.length >= layout.order.length - 1
    ) {
      return layout;
    }
    return {
      order: layout.order,
      hidden: [...layout.hidden, sectionId],
    };
  }
}
