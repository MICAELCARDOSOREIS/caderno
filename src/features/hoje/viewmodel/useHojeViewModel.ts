"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { useFocusTimer, type FocusTimerStatus } from "@/shared/lib/focus-clock";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type {
  AgendaTask,
  CustomSpace,
  FocusSessionState,
  GoalItem,
  HabitItem,
  LibraryItem,
} from "@/shared/types/domain";
import { todayUseCases as defaultTodayUseCases } from "../di/container";
import type {
  AgendaFilter,
  DailyWrapUpSummary,
  MonthlyAnalysis,
  MonthlyMetricKey,
  NewTaskFormInput,
  PanelLayout,
  WeeklyMetricKey,
  WeeklyReviewSummary,
} from "../model/todayTypes";
import type { ITodayUseCases } from "../usecase/ITodayUseCases";

export interface HojeViewModelState {
  userName: string;
  userEmail: string;
  today: string;
  greeting: string;
  overlineDate: string;
  todayTasks: AgendaTask[];
  pendingTodayCount: number;
  agendaFilter: AgendaFilter;
  filteredAgendaTasks: AgendaTask[];
  agendaCompletedCount: number;
  agendaTotalCount: number;
  focus: FocusSessionState;
  focusStatus: FocusTimerStatus;
  habits: HabitItem[];
  habitsDoneCount: number;
  readingQueue: LibraryItem[];
  goalTitleById: Record<string, string>;
  goals: GoalItem[];
  spaces: CustomSpace[];
  dailyWrapUp: DailyWrapUpSummary;
  movedFeedback: string;
  weeklyMetric: WeeklyMetricKey;
  weeklyReview: WeeklyReviewSummary;
  monthlyMonth: string;
  monthlyMetric: MonthlyMetricKey;
  monthlyAnalysis: MonthlyAnalysis;
  newTaskFormError: string;
  loading: boolean;
  error: string | null;
}

export interface HojeViewModelActions {
  setAgendaFilter: (filter: AgendaFilter) => void;
  filterAgendaTasks: (tasks: AgendaTask[], filter: AgendaFilter) => AgendaTask[];
  countCompletedTasks: (tasks: AgendaTask[]) => number;
  toggleTask: (taskId: string) => void;
  toggleHabit: (habitId: string) => void;
  createTask: (input: NewTaskFormInput) => boolean;
  clearNewTaskFormError: () => void;
  movePendingTasksToTomorrow: () => number;
  setWeeklyMetric: (metric: WeeklyMetricKey) => void;
  getWeeklyReviewPrompt: () => string;
  setMonthlyMonth: (month: string) => void;
  setMonthlyMetric: (metric: MonthlyMetricKey) => void;
  getDefaultPanelLayout: () => PanelLayout;
  normalizePanelLayout: (raw: unknown) => PanelLayout;
  movePanelSection: (layout: PanelLayout, index: number, delta: number) => PanelLayout;
  togglePanelSection: (
    layout: PanelLayout,
    sectionId: number,
    visible: boolean,
  ) => PanelLayout;
  clearError: () => void;
}

function getCurrentSaoPauloHour(): number {
  return Number(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel principal da feature Hoje.
 * Conecta o estado reativo do `CadernoProvider` às regras de domínio de `ITodayUseCases`.
 */
export function useHojeViewModel(
  useCases: ITodayUseCases = defaultTodayUseCases,
): [HojeViewModelState, HojeViewModelActions] {
  const {
    state,
    toggleTask: storeToggleTask,
    toggleHabit: storeToggleHabit,
    addTask,
    movePendingTasksToTomorrow: storeMovePendingTasksToTomorrow,
  } = useCaderno();
  const { status: focusStatus } = useFocusTimer();

  const today = getTodayISO();
  const [agendaFilter, setAgendaFilter] = useState<AgendaFilter>("all");
  const [movedFeedback, setMovedFeedback] = useState("");
  const [weeklyMetric, setWeeklyMetric] = useState<WeeklyMetricKey>("tarefas");
  const [monthlyMonth, setMonthlyMonth] = useState(() => today.slice(0, 7));
  const [monthlyMetric, setMonthlyMetric] = useState<MonthlyMetricKey>("done");
  const [newTaskFormError, setNewTaskFormError] = useState("");
  const [loading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const greeting = useMemo(
    () => useCases.getGreeting(getCurrentSaoPauloHour()),
    [useCases],
  );

  const overlineDate = useMemo(
    () => useCases.formatOverlineDate(today),
    [useCases, today],
  );

  const todaySummary = useMemo(
    () =>
      useCases.summarizeToday(
        {
          tasks: state.tasks,
          habits: state.habits,
          goals: state.goals,
          library: state.library,
          focus: state.focus,
        },
        today,
      ),
    [useCases, state.tasks, state.habits, state.goals, state.library, state.focus, today],
  );

  const filteredAgendaTasks = useMemo(
    () => useCases.filterAgendaTasks(todaySummary.todayTasks, agendaFilter),
    [useCases, todaySummary.todayTasks, agendaFilter],
  );

  const agendaCompletedCount = useMemo(
    () => useCases.countCompletedTasks(todaySummary.todayTasks),
    [useCases, todaySummary.todayTasks],
  );

  const habitsDoneCount = useMemo(
    () => useCases.getHabitsDoneCount(state.habits),
    [useCases, state.habits],
  );

  const dailyWrapUp = useMemo(
    () =>
      useCases.computeDailyWrapUp(
        {
          tasks: state.tasks,
          habits: state.habits,
          goals: state.goals,
          library: state.library,
          focus: state.focus,
        },
        today,
      ),
    [useCases, state.tasks, state.habits, state.goals, state.library, state.focus, today],
  );

  const weeklyReview = useMemo(
    () =>
      useCases.computeWeeklyReview(
        {
          tasks: state.tasks,
          habits: state.habits,
          goals: state.goals,
          library: state.library,
          focus: state.focus,
        },
        today,
        weeklyMetric,
      ),
    [useCases, state.tasks, state.habits, state.goals, state.library, state.focus, today, weeklyMetric],
  );

  const monthlyAnalysis = useMemo(
    () =>
      useCases.computeMonthlyAnalysis(
        {
          tasks: state.tasks,
          habits: state.habits,
          goals: state.goals,
          library: state.library,
          focus: state.focus,
        },
        monthlyMonth,
        monthlyMetric,
        today,
      ),
    [
      useCases,
      state.tasks,
      state.habits,
      state.goals,
      state.library,
      state.focus,
      monthlyMonth,
      monthlyMetric,
      today,
    ],
  );

  const filterAgendaTasks = useCallback(
    (tasks: AgendaTask[], filter: AgendaFilter) =>
      useCases.filterAgendaTasks(tasks, filter),
    [useCases],
  );

  const countCompletedTasks = useCallback(
    (tasks: AgendaTask[]) => useCases.countCompletedTasks(tasks),
    [useCases],
  );

  const toggleTask = useCallback(
    (taskId: string) => {
      try {
        setError(null);
        storeToggleTask(taskId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao atualizar tarefa."),
        );
      }
    },
    [storeToggleTask],
  );

  const toggleHabit = useCallback(
    (habitId: string) => {
      try {
        setError(null);
        storeToggleHabit(habitId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao atualizar hábito."),
        );
      }
    },
    [storeToggleHabit],
  );

  const createTask = useCallback(
    (input: NewTaskFormInput): boolean => {
      try {
        setError(null);
        setNewTaskFormError("");
        const prepared = useCases.prepareNewTask(input);
        addTask(prepared);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível adicionar a tarefa.",
        );
        setNewTaskFormError(message);
        return false;
      }
    },
    [useCases, addTask],
  );

  const clearNewTaskFormError = useCallback(() => setNewTaskFormError(""), []);

  const movePendingTasksToTomorrow = useCallback((): number => {
    try {
      setError(null);
      const count = storeMovePendingTasksToTomorrow();
      setMovedFeedback(useCases.formatMovedPendingFeedback(count));
      return count;
    } catch (err) {
      setError(
        getDomainErrorMessage(
          err,
          "Não foi possível mover as tarefas pendentes.",
        ),
      );
      return 0;
    }
  }, [storeMovePendingTasksToTomorrow, useCases]);

  const getWeeklyReviewPrompt = useCallback(
    () => useCases.buildWeeklyReviewPrompt(weeklyReview.metrics),
    [useCases, weeklyReview.metrics],
  );

  const setMonthlyMonthSafe = useCallback(
    (month: string) => {
      if (useCases.isValidMonthKey(month)) {
        setMonthlyMonth(month);
      }
    },
    [useCases],
  );

  const getDefaultPanelLayout = useCallback(
    () => useCases.getDefaultPanelLayout(),
    [useCases],
  );

  const normalizePanelLayout = useCallback(
    (raw: unknown) => useCases.normalizePanelLayout(raw),
    [useCases],
  );

  const movePanelSection = useCallback(
    (layout: PanelLayout, index: number, delta: number) =>
      useCases.movePanelSection(layout, index, delta),
    [useCases],
  );

  const togglePanelSection = useCallback(
    (layout: PanelLayout, sectionId: number, visible: boolean) =>
      useCases.togglePanelSection(layout, sectionId, visible),
    [useCases],
  );

  const clearError = useCallback(() => setError(null), []);

  return [
    {
      userName: state.user.name,
      userEmail: state.user.email,
      today,
      greeting,
      overlineDate,
      todayTasks: todaySummary.todayTasks,
      pendingTodayCount: todaySummary.pendingTodayCount,
      agendaFilter,
      filteredAgendaTasks,
      agendaCompletedCount,
      agendaTotalCount: todaySummary.todayTasks.length,
      focus: state.focus,
      focusStatus,
      habits: state.habits,
      habitsDoneCount,
      readingQueue: todaySummary.readingQueue,
      goalTitleById: todaySummary.goalTitleById,
      goals: state.goals,
      spaces: state.spaces,
      dailyWrapUp,
      movedFeedback,
      weeklyMetric,
      weeklyReview,
      monthlyMonth,
      monthlyMetric,
      monthlyAnalysis,
      newTaskFormError,
      loading,
      error,
    },
    {
      setAgendaFilter,
      filterAgendaTasks,
      countCompletedTasks,
      toggleTask,
      toggleHabit,
      createTask,
      clearNewTaskFormError,
      movePendingTasksToTomorrow,
      setWeeklyMetric,
      getWeeklyReviewPrompt,
      setMonthlyMonth: setMonthlyMonthSafe,
      setMonthlyMetric,
      getDefaultPanelLayout,
      normalizePanelLayout,
      movePanelSection,
      togglePanelSection,
      clearError,
    },
  ];
}
