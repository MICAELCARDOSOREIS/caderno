"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { GoalItem, HabitItem } from "@/shared/types/domain";
import { habitsUseCases as defaultHabitsUseCases } from "../di/container";
import type {
  CreateHabitInput,
  HabitFilter,
  HabitHistorySummary,
  HabitsProgressSummary,
  UpdateHabitInput,
} from "../model/HabitTypes";
import type { IHabitsUseCases } from "../usecase/IHabitsUseCases";

export interface HabitosViewModelState {
  habits: HabitItem[];
  filteredHabits: HabitItem[];
  filter: HabitFilter;
  progress: HabitsProgressSummary;
  historyByHabitId: Record<string, HabitHistorySummary>;
  linkedGoalTitlesByHabitId: Record<string, string>;
  goals: GoalItem[];
  loading: boolean;
  error: string | null;
  formError: string | null;
}

export interface HabitosViewModelActions {
  setFilter: (filter: HabitFilter) => void;
  createHabit: (input: CreateHabitInput) => boolean;
  updateHabit: (habitId: string, input: UpdateHabitInput) => boolean;
  toggleHabit: (habitId: string) => boolean;
  deleteHabit: (habitId: string) => boolean;
  clearError: () => void;
  clearFormError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel da feature Hábitos.
 * Conecta o estado reativo do CadernoProvider às regras puras de IHabitsUseCases.
 */
export function useHabitosViewModel(
  habitsUseCases: IHabitsUseCases = defaultHabitsUseCases,
): [HabitosViewModelState, HabitosViewModelActions] {
  const {
    state,
    toggleHabit: storeToggleHabit,
    addHabit: storeAddHabit,
    updateHabit: storeUpdateHabit,
    deleteHabit: storeDeleteHabit,
  } = useCaderno();

  const [filter, setFilter] = useState<HabitFilter>({});
  const [loading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const todayISO = getTodayISO();

  const progress = useMemo(
    () => habitsUseCases.calculateProgress(state.habits),
    [habitsUseCases, state.habits],
  );

  const filteredHabits = useMemo(
    () => habitsUseCases.filterHabits(state.habits, filter),
    [habitsUseCases, state.habits, filter],
  );

  const historyByHabitId = useMemo(() => {
    const map: Record<string, HabitHistorySummary> = {};
    for (const habit of state.habits) {
      map[habit.id] = habitsUseCases.computeHistory(habit, todayISO);
    }
    return map;
  }, [habitsUseCases, state.habits, todayISO]);

  const linkedGoalTitlesByHabitId = useMemo(() => {
    const goalTitles = new Map<string, string>();
    for (const goal of state.goals) {
      goalTitles.set(goal.id, goal.title);
    }

    const map: Record<string, string> = {};
    for (const habit of state.habits) {
      if (habit.goalId) {
        const title = goalTitles.get(habit.goalId);
        if (title) {
          map[habit.id] = title;
        }
      }
    }
    return map;
  }, [state.goals, state.habits]);

  const clearError = useCallback(() => setError(null), []);
  const clearFormError = useCallback(() => setFormError(null), []);

  const createHabit = useCallback(
    (input: CreateHabitInput): boolean => {
      try {
        setError(null);
        setFormError(null);
        const payload = habitsUseCases.prepareCreateHabit(input);
        storeAddHabit(payload);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Falha inesperada ao criar o hábito.",
        );
        setFormError(message);
        return false;
      }
    },
    [habitsUseCases, storeAddHabit],
  );

  const updateHabit = useCallback(
    (habitId: string, input: UpdateHabitInput): boolean => {
      try {
        setError(null);
        setFormError(null);
        const validId = habitsUseCases.validateHabitId(habitId);
        const patch = habitsUseCases.prepareUpdateHabit(input);
        storeUpdateHabit(validId, patch);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Falha inesperada ao atualizar o hábito.",
        );
        setFormError(message);
        return false;
      }
    },
    [habitsUseCases, storeUpdateHabit],
  );

  const toggleHabit = useCallback(
    (habitId: string): boolean => {
      try {
        setError(null);
        const validId = habitsUseCases.validateHabitId(habitId);
        storeToggleHabit(validId);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao alternar o hábito."),
        );
        return false;
      }
    },
    [habitsUseCases, storeToggleHabit],
  );

  const deleteHabit = useCallback(
    (habitId: string): boolean => {
      try {
        setError(null);
        const validId = habitsUseCases.validateHabitId(habitId);
        storeDeleteHabit(validId);
        return true;
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao excluir o hábito."),
        );
        return false;
      }
    },
    [habitsUseCases, storeDeleteHabit],
  );

  return [
    {
      habits: state.habits,
      filteredHabits,
      filter,
      progress,
      historyByHabitId,
      linkedGoalTitlesByHabitId,
      goals: state.goals,
      loading,
      error,
      formError,
    },
    {
      setFilter,
      createHabit,
      updateHabit,
      toggleHabit,
      deleteHabit,
      clearError,
      clearFormError,
    },
  ];
}
