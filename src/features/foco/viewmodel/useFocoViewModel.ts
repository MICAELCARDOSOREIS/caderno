"use client";

import { useCallback, useMemo, useState } from "react";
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

export interface FocoViewModelState {
  priorityTitle: string;
  priorityDescription: string;
  durationMinutes: number;
  goalId?: string;
  linkedGoal?: GoalItem;
  tasks: AgendaTask[];
  goals: GoalItem[];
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
  const { state, updateFocusDuration, updateFocusPriority } = useCaderno();
  const clock = useFocusTimer();

  const [priorityError, setPriorityError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const todayISO = getTodayISO();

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

  return [
    {
      priorityTitle: state.focus.priorityTitle,
      priorityDescription: state.focus.priorityDescription,
      durationMinutes: state.focus.durationMinutes,
      goalId: state.focus.goalId,
      linkedGoal,
      tasks: state.tasks,
      goals: state.goals,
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
      clearPriorityError,
      clearError,
    },
  ];
}
