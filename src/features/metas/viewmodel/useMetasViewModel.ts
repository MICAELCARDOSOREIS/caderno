"use client";

import { useCallback, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { CustomSpace, GoalItem } from "@/shared/types/domain";
import { goalsUseCases as defaultGoalsUseCases } from "../di/container";
import type {
  GoalCreateFormInput,
  GoalEditFormInput,
  GoalLinkedMetrics,
  GoalSummary,
  GoalsTab,
} from "../model/goalTypes";
import type { IGoalsUseCases } from "../usecase/IGoalsUseCases";

export interface MetasViewModelState {
  goals: GoalItem[];
  inProgressGoals: GoalItem[];
  completedGoals: GoalItem[];
  visibleGoals: GoalItem[];
  activeTab: GoalsTab;
  summary: GoalSummary;
  percentagesByGoalId: Record<string, number>;
  linkedMetricsByGoalId: Record<string, GoalLinkedMetrics>;
  spaces: CustomSpace[];
  loading: boolean;
  error: string | null;
  formError: string | null;
}

export interface MetasViewModelActions {
  setActiveTab: (tab: GoalsTab) => void;
  buildCreateGoalInput: (
    input: GoalCreateFormInput,
  ) => Omit<GoalItem, "id"> | null;
  createGoal: (input: Omit<GoalItem, "id">) => boolean;
  createGoalFromForm: (input: GoalCreateFormInput) => boolean;
  updateGoalFromForm: (
    goalId: string,
    input: GoalEditFormInput,
    fallbackUnitLabel: string,
  ) => boolean;
  updateGoal: (
    goalId: string,
    patch: Partial<Omit<GoalItem, "id">>,
  ) => boolean;
  incrementGoal: (goalId: string) => void;
  deleteGoal: (goalId: string) => void;
  toggleGoalStatus: (goal: GoalItem) => void;
  getAiCoachingPrompt: () => string | null;
  clearError: () => void;
  clearFormError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel da feature Metas.
 * Conecta o estado persistido no CadernoProvider às regras puras de IGoalsUseCases.
 */
export function useMetasViewModel(
  goalsUseCases: IGoalsUseCases = defaultGoalsUseCases,
): [MetasViewModelState, MetasViewModelActions] {
  const { state, addGoal, incrementGoal: storeIncrementGoal, updateGoal: storeUpdateGoal, deleteGoal: storeDeleteGoal } =
    useCaderno();

  const [activeTab, setActiveTab] = useState<GoalsTab>("in_progress");
  const [loading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const grouped = useMemo(
    () =>
      goalsUseCases.groupGoals(
        {
          goals: state.goals,
          tasks: state.tasks,
          habits: state.habits,
          focus: state.focus,
        },
        { status: activeTab },
      ),
    [goalsUseCases, state.goals, state.tasks, state.habits, state.focus, activeTab],
  );

  const percentagesByGoalId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const goal of state.goals) {
      map[goal.id] = goalsUseCases.getPercentage(goal);
    }
    return map;
  }, [goalsUseCases, state.goals]);

  const clearError = useCallback(() => setError(null), []);
  const clearFormError = useCallback(() => setFormError(null), []);

  const buildCreateGoalInput = useCallback(
    (input: GoalCreateFormInput): Omit<GoalItem, "id"> | null => {
      try {
        setFormError(null);
        return goalsUseCases.prepareCreateGoal(input);
      } catch (err) {
        setFormError(
          getDomainErrorMessage(err, "Não foi possível validar os dados da meta."),
        );
        return null;
      }
    },
    [goalsUseCases],
  );

  const createGoal = useCallback(
    (input: Omit<GoalItem, "id">): boolean => {
      try {
        setError(null);
        setFormError(null);
        const validated = goalsUseCases.validateDirectCreate(input);
        addGoal(validated);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Falha inesperada ao criar a meta.",
        );
        setFormError(message);
        setError(message);
        return false;
      }
    },
    [goalsUseCases, addGoal],
  );

  const createGoalFromForm = useCallback(
    (input: GoalCreateFormInput): boolean => {
      const prepared = buildCreateGoalInput(input);
      if (!prepared) return false;
      try {
        setError(null);
        addGoal(prepared);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Falha inesperada ao criar a meta.",
        );
        setFormError(message);
        setError(message);
        return false;
      }
    },
    [buildCreateGoalInput, addGoal],
  );

  const updateGoal = useCallback(
    (goalId: string, patch: Partial<Omit<GoalItem, "id">>): boolean => {
      try {
        setError(null);
        setFormError(null);
        const validatedPatch = goalsUseCases.validateDirectPatch(patch);
        storeUpdateGoal(goalId, validatedPatch);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Falha inesperada ao atualizar a meta.",
        );
        setFormError(message);
        setError(message);
        return false;
      }
    },
    [goalsUseCases, storeUpdateGoal],
  );

  const updateGoalFromForm = useCallback(
    (
      goalId: string,
      input: GoalEditFormInput,
      fallbackUnitLabel: string,
    ): boolean => {
      try {
        setError(null);
        setFormError(null);
        const patch = goalsUseCases.prepareUpdateGoal(input, fallbackUnitLabel);
        storeUpdateGoal(goalId, patch);
        return true;
      } catch (err) {
        const message = getDomainErrorMessage(
          err,
          "Não foi possível atualizar a meta.",
        );
        setFormError(message);
        return false;
      }
    },
    [goalsUseCases, storeUpdateGoal],
  );

  const incrementGoal = useCallback(
    (goalId: string) => {
      try {
        setError(null);
        storeIncrementGoal(goalId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao atualizar progresso."),
        );
      }
    },
    [storeIncrementGoal],
  );

  const deleteGoal = useCallback(
    (goalId: string) => {
      try {
        setError(null);
        storeDeleteGoal(goalId);
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao excluir a meta."),
        );
      }
    },
    [storeDeleteGoal],
  );

  const toggleGoalStatus = useCallback(
    (goal: GoalItem) => {
      try {
        setError(null);
        const nextCurrent = goalsUseCases.isCompleted(goal) ? 0 : goal.target;
        storeUpdateGoal(goal.id, { current: nextCurrent });
      } catch (err) {
        setError(
          getDomainErrorMessage(err, "Falha inesperada ao alternar status da meta."),
        );
      }
    },
    [goalsUseCases, storeUpdateGoal],
  );

  const getAiCoachingPrompt = useCallback(
    () => goalsUseCases.buildAiCoachingPrompt(grouped.inProgress),
    [goalsUseCases, grouped.inProgress],
  );

  return [
    {
      goals: state.goals,
      inProgressGoals: grouped.inProgress,
      completedGoals: grouped.completed,
      visibleGoals: grouped.filtered,
      activeTab,
      summary: grouped.summary,
      percentagesByGoalId,
      linkedMetricsByGoalId: grouped.linkedMetricsByGoalId,
      spaces: state.spaces,
      loading,
      error,
      formError,
    },
    {
      setActiveTab,
      buildCreateGoalInput,
      createGoal,
      createGoalFromForm,
      updateGoalFromForm,
      updateGoal,
      incrementGoal,
      deleteGoal,
      toggleGoalStatus,
      getAiCoachingPrompt,
      clearError,
      clearFormError,
    },
  ];
}
