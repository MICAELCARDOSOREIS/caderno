"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { AgendaTask, GoalItem } from "@/shared/types/domain";
import { focusUseCases as defaultFocusUseCases } from "../di/container";
import type {
  FocusPriorityInput,
  FocusSessionSummary,
  FocusTimerCircleGeometry,
  FocusTimerStatus,
} from "../model/focusTypes";
import type { IFocusUseCases } from "../usecase/IFocusUseCases";
import { useFocusTimer } from "./useFocusTimer";

export interface FocoTimerViewState {
  secondsLeft: number;
  totalSeconds: number;
  completedAt: number | null;
  formattedTime: string;
  status: FocusTimerStatus;
  progress: number;
  circleGeometry: FocusTimerCircleGeometry;
}

export interface FocusSelectableTarget {
  key: string;
  kind: "task" | "library";
  title: string;
  subtitle: string;
  goalId?: string;
}

export interface FocoViewModelState {
  priorityTitle: string;
  priorityDescription: string;
  durationMinutes: number;
  goalId?: string;
  linkedGoal?: GoalItem;
  tasks: AgendaTask[];
  goals: GoalItem[];
  focusTargets: FocusSelectableTarget[];
  selectedTargetKey: string;
  completeTaskOnFinish: boolean;
  todaySummary: FocusSessionSummary;
  isBreak: boolean;
  timer: FocoTimerViewState;
  priorityError: string | null;
  error: string | null;
}

export interface FocoViewModelActions {
  startTimer: () => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
  handlePrimaryTimerAction: () => void;
  selectDuration: (minutes: number) => boolean;
  savePriority: (input: FocusPriorityInput) => boolean;
  applyFocusTarget: (targetKey: string) => void;
  setCompleteTaskOnFinish: (value: boolean) => void;
  clearPriorityError: () => void;
  clearError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel da feature Foco do Dia.
 * Conecta o cronômetro e o estado persistido do Caderno às regras de negócio de IFocusUseCases.
 */
export function useFocoViewModel(
  focusUseCases: IFocusUseCases = defaultFocusUseCases,
): [FocoViewModelState, FocoViewModelActions] {
  const { state, updateFocusDuration, updateFocusPriority, toggleTask, incrementGoal } =
    useCaderno();
  const clock = useFocusTimer();

  const [priorityError, setPriorityError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedTargetKey, setSelectedTargetKey] = useState("");
  const [completeTaskOnFinish, setCompleteTaskOnFinish] = useState(false);
  const lastCompletedAtRef = useRef<number | null>(null);

  const todayISO = getTodayISO();

  const focusTargets = useMemo<FocusSelectableTarget[]>(() => {
    const taskTargets = (state.tasks ?? [])
      .filter((t) => !t.completed)
      .map((t) => ({
        key: `task:${t.id}`,
        kind: "task" as const,
        title: t.title,
        subtitle: t.subtitle || "Agenda",
        goalId: t.goalId,
      }));
    const boardTargets = (state.library ?? [])
      .filter(
        (i) =>
          !i.archived &&
          !i.trashed &&
          (i.boardId || i.sticky) &&
          i.title &&
          i.title !== "Sem título",
      )
      .slice(0, 12)
      .map((i) => ({
        key: `lib:${i.id}`,
        kind: "library" as const,
        title: i.title,
        subtitle: i.subtitle || "Quadro",
        goalId: i.layout?.linkedGoalId,
      }));
    return [...taskTargets, ...boardTargets];
  }, [state.tasks, state.library]);

  const todaySummary = useMemo(
    () => focusUseCases.computeTodaySummary(state.focus, todayISO, state.goals),
    [focusUseCases, state.focus, todayISO, state.goals],
  );

  const linkedGoal = useMemo(
    () =>
      state.focus.goalId
        ? state.goals.find((goal) => goal.id === state.focus.goalId)
        : undefined,
    [state.goals, state.focus.goalId],
  );

  const isBreak = useMemo(
    () => focusUseCases.isBreakDuration(state.focus.durationMinutes),
    [focusUseCases, state.focus.durationMinutes],
  );

  const circleGeometry = useMemo(
    () => focusUseCases.computeCircleGeometry(clock.progress),
    [focusUseCases, clock.progress],
  );

  const formattedTime = useMemo(
    () => focusUseCases.formatTimerSeconds(clock.secondsLeft),
    [focusUseCases, clock.secondsLeft],
  );

  const clearPriorityError = useCallback(() => setPriorityError(null), []);
  const clearError = useCallback(() => setError(null), []);

  const handlePrimaryTimerAction = useCallback(() => {
    if (clock.status === "idle" || clock.status === "completed") {
      clock.start();
    } else if (clock.status === "running") {
      clock.pause();
    } else {
      clock.resume();
    }
  }, [clock]);

  const selectDuration = useCallback(
    (minutes: number): boolean => {
      try {
        setError(null);
        const safeMinutes = focusUseCases.validateDurationMinutes(minutes);
        updateFocusDuration(safeMinutes);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(
            err,
            "Não foi possível atualizar a duração do bloco.",
          ),
        );
        return false;
      }
    },
    [focusUseCases, updateFocusDuration],
  );

  const savePriority = useCallback(
    (input: FocusPriorityInput): boolean => {
      try {
        setError(null);
        setPriorityError(null);
        const validated = focusUseCases.validatePriority(input);
        updateFocusPriority(
          validated.priorityTitle,
          validated.priorityDescription,
          validated.goalId,
        );
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível salvar a prioridade de hoje.",
        );
        setPriorityError(message);
        return false;
      }
    },
    [focusUseCases, updateFocusPriority],
  );

  const applyFocusTarget = useCallback(
    (targetKey: string) => {
      setSelectedTargetKey(targetKey);
      const found = focusTargets.find((t) => t.key === targetKey);
      if (!found) return;
      updateFocusPriority(
        found.title,
        found.subtitle,
        found.goalId ?? state.focus.goalId,
      );
    },
    [focusTargets, state.focus.goalId, updateFocusPriority],
  );

  useEffect(() => {
    if (clock.status !== "completed" || !clock.completedAt) return;
    if (lastCompletedAtRef.current === clock.completedAt) return;
    lastCompletedAtRef.current = clock.completedAt;
    if (isBreak) return;

    if (completeTaskOnFinish && selectedTargetKey.startsWith("task:")) {
      const taskId = selectedTargetKey.slice(5);
      const task = state.tasks.find((t) => t.id === taskId);
      if (task && !task.completed) {
        toggleTask?.(taskId);
      }
    }
    if (state.focus.goalId) {
      incrementGoal?.(state.focus.goalId);
    }
  }, [
    clock.completedAt,
    clock.status,
    completeTaskOnFinish,
    incrementGoal,
    isBreak,
    selectedTargetKey,
    state.focus.goalId,
    state.tasks,
    toggleTask,
  ]);

  return [
    {
      priorityTitle: state.focus.priorityTitle,
      priorityDescription: state.focus.priorityDescription,
      durationMinutes: state.focus.durationMinutes,
      goalId: state.focus.goalId,
      linkedGoal,
      tasks: state.tasks,
      goals: state.goals,
      focusTargets,
      selectedTargetKey,
      completeTaskOnFinish,
      todaySummary,
      isBreak,
      timer: {
        secondsLeft: clock.secondsLeft,
        totalSeconds: clock.totalSeconds,
        completedAt: clock.completedAt,
        formattedTime,
        status: clock.status,
        progress: clock.progress,
        circleGeometry,
      },
      priorityError,
      error,
    },
    {
      startTimer: clock.start,
      pauseTimer: clock.pause,
      resumeTimer: clock.resume,
      resetTimer: clock.reset,
      handlePrimaryTimerAction,
      selectDuration,
      savePriority,
      applyFocusTarget,
      setCompleteTaskOnFinish,
      clearPriorityError,
      clearError,
    },
  ];
}
