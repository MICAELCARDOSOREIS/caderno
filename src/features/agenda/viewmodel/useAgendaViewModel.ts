"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type {
  AgendaTask,
  CustomSpace,
  GoalItem,
} from "@/shared/types/domain";
import { agendaUseCases as defaultAgendaUseCases } from "../di/container";
import type {
  AgendaViewMode,
  BoardColumnIndex,
  BoardSummary,
  CategoryFilter,
  DaySummary,
  EditTaskFormInput,
  MonthDayCell,
  MonthDaySummary,
  NewTaskFormInput,
  WeekDayInfo,
} from "../model/AgendaTypes";
import type { IAgendaUseCases } from "../usecase/IAgendaUseCases";

export interface AgendaViewModelState {
  selectedDate: string;
  weekStart: string;
  categoryFilter: CategoryFilter;
  viewMode: AgendaViewMode;
  weekDays: WeekDayInfo[];
  weekRangeLabel: string;
  selectedDateTitle: string;
  monthLabel: string;
  monthDays: MonthDayCell[];
  monthDayCounts: Record<string, MonthDaySummary>;
  dayTasks: AgendaTask[];
  filteredTasks: AgendaTask[];
  summary: DaySummary;
  board: BoardSummary;
  goals: GoalItem[];
  goalTitlesById: Record<string, string>;
  spaces: CustomSpace[];
  expandedTaskId: string | null;
  loading: boolean;
  error: string | null;
  formError: string | null;
}

export interface AgendaViewModelActions {
  setSelectedDate: (iso: string) => void;
  selectMonthDay: (iso: string) => void;
  jumpToMonth: (yearMonth: string) => void;
  setCategoryFilter: (filter: CategoryFilter) => void;
  setViewMode: (mode: AgendaViewMode) => void;
  goPreviousPeriod: () => void;
  goNextPeriod: () => void;
  goToday: () => void;
  setExpandedTaskId: (taskId: string | null) => void;
  toggleTask: (taskId: string) => void;
  createTaskFromForm: (input: NewTaskFormInput) => boolean;
  updateTaskFromForm: (
    editingTask: AgendaTask,
    input: EditTaskFormInput,
  ) => boolean;
  deleteTask: (taskId: string) => void;
  moveBoardTask: (task: AgendaTask, targetColumn: BoardColumnIndex) => void;
  addSubtask: (taskId: string, draft: string) => boolean;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  deleteSubtask: (taskId: string, subtaskId: string) => void;
  clearError: () => void;
  clearFormError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel principal da feature Agenda.
 * Orquestra estado de visualização, filtros, board semanal e CRUD de tarefas via `IAgendaUseCases`.
 */
export function useAgendaViewModel(
  agendaUseCases: IAgendaUseCases = defaultAgendaUseCases,
): [AgendaViewModelState, AgendaViewModelActions] {
  const {
    state,
    addTask,
    toggleTask: storeToggleTask,
    updateTask: storeUpdateTask,
    deleteTask: storeDeleteTask,
    addTaskSubtask,
    toggleTaskSubtask,
    deleteTaskSubtask,
  } = useCaderno();

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    agendaUseCases.getTodayIso(),
  );
  const [weekStart, setWeekStart] = useState<string>(() =>
    agendaUseCases.getWeekStartMonday(agendaUseCases.getTodayIso()),
  );
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [viewMode, setViewMode] = useState<AgendaViewMode>("week");
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [loading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const key = "caderno-find-task";
    function locate() {
      const id =
        typeof window !== "undefined" ? window.sessionStorage.getItem(key) : null;
      if (!id) return;
      const task = state.tasks.find((t) => t.id === id);
      if (!task) return;
      setSelectedDate(task.date);
      setWeekStart(agendaUseCases.getWeekStartMonday(task.date));
      setCategoryFilter("all");
      setViewMode("week");
      setExpandedTaskId(task.id);
      window.sessionStorage.removeItem(key);
    }
    locate();
    window.addEventListener(key, locate);
    return () => window.removeEventListener(key, locate);
  }, [agendaUseCases, state.tasks]);

  const weekDays = useMemo(
    () => agendaUseCases.getWeekDays(weekStart),
    [agendaUseCases, weekStart],
  );
  const weekRangeLabel = useMemo(
    () => agendaUseCases.formatWeekRange(weekStart),
    [agendaUseCases, weekStart],
  );
  const selectedDateTitle = useMemo(
    () => agendaUseCases.formatFullDatePtBr(selectedDate),
    [agendaUseCases, selectedDate],
  );
  const monthLabel = useMemo(
    () => agendaUseCases.formatMonthLabelPtBr(selectedDate),
    [agendaUseCases, selectedDate],
  );
  const monthDays = useMemo(
    () => agendaUseCases.getMonthDays(selectedDate),
    [agendaUseCases, selectedDate],
  );
  const monthDayCounts = useMemo(
    () => agendaUseCases.computeMonthDayCounts(state.tasks),
    [agendaUseCases, state.tasks],
  );

  const dayTasks = useMemo(
    () => agendaUseCases.getDayTasks(state.tasks, selectedDate),
    [agendaUseCases, state.tasks, selectedDate],
  );
  const filteredTasks = useMemo(
    () => agendaUseCases.filterDayTasks(dayTasks, categoryFilter),
    [agendaUseCases, dayTasks, categoryFilter],
  );
  const summary = useMemo(
    () => agendaUseCases.computeDaySummary(dayTasks),
    [agendaUseCases, dayTasks],
  );
  const board = useMemo(
    () => agendaUseCases.computeBoard(state.tasks, weekStart),
    [agendaUseCases, state.tasks, weekStart],
  );

  const goalTitlesById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const goal of state.goals) {
      map[goal.id] = goal.title;
    }
    return map;
  }, [state.goals]);

  const clearError = useCallback(() => setError(null), []);
  const clearFormError = useCallback(() => setFormError(null), []);

  const selectMonthDay = useCallback(
    (iso: string) => {
      setSelectedDate(iso);
      setWeekStart(agendaUseCases.getWeekStartMonday(iso));
    },
    [agendaUseCases],
  );

  const jumpToMonth = useCallback(
    (yearMonth: string) => {
      if (!yearMonth) return;
      const first = `${yearMonth}-01`;
      setSelectedDate(first);
      setWeekStart(agendaUseCases.getWeekStartMonday(first));
    },
    [agendaUseCases],
  );

  const goPreviousPeriod = useCallback(() => {
    if (viewMode === "month") {
      const iso = agendaUseCases.shiftMonthIso(selectedDate, -1);
      setSelectedDate(iso);
      setWeekStart(agendaUseCases.getWeekStartMonday(iso));
      return;
    }
    setWeekStart((prev) => agendaUseCases.addDays(prev, -7));
    setSelectedDate((prev) => agendaUseCases.addDays(prev, -7));
  }, [agendaUseCases, selectedDate, viewMode]);

  const goNextPeriod = useCallback(() => {
    if (viewMode === "month") {
      const iso = agendaUseCases.shiftMonthIso(selectedDate, 1);
      setSelectedDate(iso);
      setWeekStart(agendaUseCases.getWeekStartMonday(iso));
      return;
    }
    setWeekStart((prev) => agendaUseCases.addDays(prev, 7));
    setSelectedDate((prev) => agendaUseCases.addDays(prev, 7));
  }, [agendaUseCases, selectedDate, viewMode]);

  const goToday = useCallback(() => {
    const today = agendaUseCases.getTodayIso();
    setWeekStart(agendaUseCases.getWeekStartMonday(today));
    setSelectedDate(today);
  }, [agendaUseCases]);

  const toggleTask = useCallback(
    (taskId: string) => {
      try {
        setError(null);
        storeToggleTask(taskId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível atualizar a tarefa."),
        );
      }
    },
    [storeToggleTask],
  );

  const createTaskFromForm = useCallback(
    (input: NewTaskFormInput): boolean => {
      try {
        setError(null);
        setFormError(null);
        const prepared = agendaUseCases.prepareNewTask(input);
        addTask(prepared);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível adicionar a tarefa.",
        );
        setFormError(message);
        return false;
      }
    },
    [agendaUseCases, addTask],
  );

  const updateTaskFromForm = useCallback(
    (editingTask: AgendaTask, input: EditTaskFormInput): boolean => {
      try {
        setError(null);
        setFormError(null);
        const patch = agendaUseCases.prepareEditTask(editingTask, input);
        storeUpdateTask(editingTask.id, patch);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível atualizar a tarefa.",
        );
        setFormError(message);
        return false;
      }
    },
    [agendaUseCases, storeUpdateTask],
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      try {
        setError(null);
        storeDeleteTask(taskId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível excluir a tarefa."),
        );
      }
    },
    [storeDeleteTask],
  );

  const moveBoardTask = useCallback(
    (task: AgendaTask, targetColumn: BoardColumnIndex) => {
      try {
        setError(null);
        const transition = agendaUseCases.resolveBoardTransition(
          task,
          targetColumn,
        );
        if (transition.shouldToggleCompleted) {
          storeToggleTask(task.id);
        }
        storeUpdateTask(task.id, { inProgress: transition.inProgress });
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível mover a tarefa."),
        );
      }
    },
    [agendaUseCases, storeToggleTask, storeUpdateTask],
  );

  const addSubtask = useCallback(
    (taskId: string, draft: string): boolean => {
      try {
        setError(null);
        const title = agendaUseCases.prepareSubtaskTitle(draft);
        addTaskSubtask(taskId, title);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível adicionar a subtarefa."),
        );
        return false;
      }
    },
    [agendaUseCases, addTaskSubtask],
  );

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      try {
        setError(null);
        toggleTaskSubtask(taskId, subtaskId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível atualizar a subtarefa."),
        );
      }
    },
    [toggleTaskSubtask],
  );

  const deleteSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      try {
        setError(null);
        deleteTaskSubtask(taskId, subtaskId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Não foi possível remover a subtarefa."),
        );
      }
    },
    [deleteTaskSubtask],
  );

  const actions = useMemo<AgendaViewModelActions>(
    () => ({
      setSelectedDate,
      selectMonthDay,
      jumpToMonth,
      setCategoryFilter,
      setViewMode,
      goPreviousPeriod,
      goNextPeriod,
      goToday,
      setExpandedTaskId,
      toggleTask,
      createTaskFromForm,
      updateTaskFromForm,
      deleteTask,
      moveBoardTask,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      clearError,
      clearFormError,
    }),
    [
      selectMonthDay,
      jumpToMonth,
      goPreviousPeriod,
      goNextPeriod,
      goToday,
      toggleTask,
      createTaskFromForm,
      updateTaskFromForm,
      deleteTask,
      moveBoardTask,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      clearError,
      clearFormError,
    ],
  );

  return [
    {
      selectedDate,
      weekStart,
      categoryFilter,
      viewMode,
      weekDays,
      weekRangeLabel,
      selectedDateTitle,
      monthLabel,
      monthDays,
      monthDayCounts,
      dayTasks,
      filteredTasks,
      summary,
      board,
      goals: state.goals,
      goalTitlesById,
      spaces: state.spaces,
      expandedTaskId,
      loading,
      error,
      formError,
    },
    actions,
  ];
}
