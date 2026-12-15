import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { GoalItem } from "@/shared/types/domain";
import type { IGoalsDataSource } from "../model/IGoalsDataSource";
import {
  GOAL_CATEGORY_OPTIONS,
  MAX_GOAL_TARGET,
  MIN_GOAL_TARGET,
} from "../model/goalConstants";
import type {
  GoalCreateFormInput,
  GoalEditFormInput,
  GoalFilter,
  GoalGroupedResult,
  GoalLinkedMetrics,
  GoalSummary,
  GoalWorkspaceSnapshot,
} from "../model/goalTypes";
import type { IGoalsUseCases } from "./IGoalsUseCases";

/**
 * Implementação pura dos casos de uso da feature Metas.
 * Não possui dependências de React, Next.js ou transporte HTTP.
 */
export class GoalsUseCases implements IGoalsUseCases {
  constructor(private readonly goalsDataSource: IGoalsDataSource) {}

  getPercentage(goal: Pick<GoalItem, "current" | "target">): number {
    if (goal.target <= 0) return 0;
    return Math.min(100, Math.round((goal.current / goal.target) * 100));
  }

  isCompleted(goal: Pick<GoalItem, "current" | "target">): boolean {
    return goal.target > 0 && goal.current >= goal.target;
  }

  prepareCreateGoal(input: GoalCreateFormInput): Omit<GoalItem, "id"> {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para a meta.");
    }

    const parsedTarget =
      typeof input.target === "number"
        ? input.target
        : Number.parseInt(String(input.target), 10);

    if (
      !Number.isFinite(parsedTarget) ||
      parsedTarget < MIN_GOAL_TARGET ||
      parsedTarget > MAX_GOAL_TARGET
    ) {
      throw new ValidationError(
        `O total de etapas deve ser um número entre ${MIN_GOAL_TARGET} e ${MAX_GOAL_TARGET}.`,
      );
    }

    const selectedCategory =
      GOAL_CATEGORY_OPTIONS[input.categoryIndex] ?? GOAL_CATEGORY_OPTIONS[0];
    const unitLabel = input.unitLabel.trim() || selectedCategory.defaultUnit;
    const spaceId = input.spaceId?.trim();

    return {
      title: trimmedTitle,
      description: input.description.trim(),
      badgeLabel: selectedCategory.badgeLabel,
      role: selectedCategory.role,
      current: 0,
      target: Math.trunc(parsedTarget),
      unitLabel,
      ...(spaceId ? { spaceId } : {}),
    };
  }

  prepareUpdateGoal(
    input: GoalEditFormInput,
    fallbackUnitLabel: string,
  ): Partial<Omit<GoalItem, "id">> {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para a meta.");
    }

    const parsedTarget =
      typeof input.target === "number"
        ? input.target
        : Number.parseInt(String(input.target), 10);

    if (!Number.isFinite(parsedTarget) || parsedTarget < MIN_GOAL_TARGET) {
      throw new ValidationError(
        `O total de etapas deve ser pelo menos ${MIN_GOAL_TARGET}.`,
      );
    }

    const normalizedUnit = input.unitLabel.trim() || fallbackUnitLabel.trim();
    if (!normalizedUnit) {
      throw new ValidationError("Informe uma unidade para a meta.");
    }

    return {
      title: trimmedTitle,
      description: input.description.trim(),
      target: Math.trunc(parsedTarget),
      unitLabel: normalizedUnit,
    };
  }

  validateDirectCreate(input: Omit<GoalItem, "id">): Omit<GoalItem, "id"> {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para a meta.");
    }

    if (
      !Number.isFinite(input.target) ||
      input.target < MIN_GOAL_TARGET ||
      input.target > MAX_GOAL_TARGET
    ) {
      throw new ValidationError(
        `O total de etapas deve ser um número entre ${MIN_GOAL_TARGET} e ${MAX_GOAL_TARGET}.`,
      );
    }

    const normalizedTarget = Math.trunc(input.target);
    const normalizedCurrent = Math.max(
      0,
      Math.min(normalizedTarget, Math.trunc(input.current ?? 0)),
    );

    return {
      ...input,
      title: trimmedTitle,
      description: (input.description ?? "").trim(),
      target: normalizedTarget,
      current: normalizedCurrent,
      unitLabel: input.unitLabel.trim() || "etapas",
    };
  }

  validateDirectPatch(
    patch: Partial<Omit<GoalItem, "id">>,
  ): Partial<Omit<GoalItem, "id">> {
    const nextPatch: Partial<Omit<GoalItem, "id">> = { ...patch };

    if (patch.title !== undefined) {
      const trimmedTitle = patch.title.trim();
      if (!trimmedTitle) {
        throw new ValidationError("Informe um título para a meta.");
      }
      nextPatch.title = trimmedTitle;
    }

    if (patch.description !== undefined) {
      nextPatch.description = patch.description.trim();
    }

    if (patch.target !== undefined) {
      if (!Number.isFinite(patch.target) || patch.target < MIN_GOAL_TARGET) {
        throw new ValidationError(
          `O total de etapas deve ser pelo menos ${MIN_GOAL_TARGET}.`,
        );
      }
      nextPatch.target = Math.trunc(patch.target);
    }

    if (patch.current !== undefined) {
      if (!Number.isFinite(patch.current) || patch.current < 0) {
        throw new ValidationError(
          "O progresso atual não pode ser negativo.",
        );
      }
      nextPatch.current = Math.trunc(patch.current);
    }

    if (patch.unitLabel !== undefined) {
      const trimmedUnit = patch.unitLabel.trim();
      if (!trimmedUnit) {
        throw new ValidationError("Informe uma unidade para a meta.");
      }
      nextPatch.unitLabel = trimmedUnit;
    }

    return nextPatch;
  }

  computeLinkedMetrics(
    goal: GoalItem,
    snapshot: Omit<GoalWorkspaceSnapshot, "goals">,
  ): GoalLinkedMetrics {
    const linkedTasks = (snapshot.tasks ?? []).filter(
      (task) => task.goalId === goal.id,
    );
    const completedTasksCount = linkedTasks.filter(
      (task) => task.completed,
    ).length;
    const linkedHabits = (snapshot.habits ?? []).filter(
      (habit) => habit.goalId === goal.id,
    );
    const linkedSessions = (snapshot.focus?.sessions ?? []).filter(
      (session) => session.goalId === goal.id,
    );
    const focusMinutesTotal = linkedSessions.reduce(
      (total, session) => total + session.minutes,
      0,
    );
    const isFocusPriority = snapshot.focus?.goalId === goal.id;

    return {
      tasksCount: linkedTasks.length,
      completedTasksCount,
      habitsCount: linkedHabits.length,
      focusSessionsCount: linkedSessions.length,
      focusMinutesTotal,
      isFocusPriority,
      totalLinks:
        linkedTasks.length +
        linkedHabits.length +
        linkedSessions.length +
        (isFocusPriority ? 1 : 0),
    };
  }

  computeSummary(goals: GoalItem[]): GoalSummary {
    const inProgress = goals.filter((goal) => !this.isCompleted(goal));
    const completed = goals.filter((goal) => this.isCompleted(goal));

    const topGoal =
      inProgress.length > 0
        ? inProgress.reduce((best, current) =>
            this.getPercentage(current) > this.getPercentage(best)
              ? current
              : best,
          )
        : null;

    const total = goals.length;
    const completionRatio =
      total > 0 ? Math.round((completed.length / total) * 100) : 0;

    return {
      total,
      inProgressCount: inProgress.length,
      completedCount: completed.length,
      completionRatio,
      topGoal,
      topGoalPercentage: topGoal ? this.getPercentage(topGoal) : 0,
    };
  }

  filterGoals(goals: GoalItem[], filter?: GoalFilter): GoalItem[] {
    if (!filter) return goals;

    const search = filter.search?.trim().toLowerCase() ?? "";

    return goals.filter((goal) => {
      if (filter.status === "in_progress" && this.isCompleted(goal)) {
        return false;
      }
      if (filter.status === "completed" && !this.isCompleted(goal)) {
        return false;
      }
      if (filter.spaceId && goal.spaceId !== filter.spaceId) {
        return false;
      }
      if (search) {
        const haystack = `${goal.title} ${goal.description ?? ""}`.toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }
      return true;
    });
  }

  groupGoals(
    snapshot: GoalWorkspaceSnapshot,
    filter?: GoalFilter,
  ): GoalGroupedResult {
    const inProgress = snapshot.goals.filter(
      (goal) => !this.isCompleted(goal),
    );
    const completed = snapshot.goals.filter((goal) => this.isCompleted(goal));
    const filtered = this.filterGoals(snapshot.goals, filter);
    const summary = this.computeSummary(snapshot.goals);

    const linkedMetricsByGoalId: Record<string, GoalLinkedMetrics> = {};
    for (const goal of snapshot.goals) {
      linkedMetricsByGoalId[goal.id] = this.computeLinkedMetrics(goal, {
        tasks: snapshot.tasks,
        habits: snapshot.habits,
        focus: snapshot.focus,
      });
    }

    return {
      inProgress,
      completed,
      filtered,
      summary,
      linkedMetricsByGoalId,
    };
  }

  buildAiCoachingPrompt(inProgressGoals: GoalItem[]): string | null {
    if (inProgressGoals.length === 0) return null;

    const summary = inProgressGoals
      .slice(0, 5)
      .map((goal) => `${goal.title} (${goal.current}/${goal.target} ${goal.unitLabel})`)
      .join(", ");

    return `Sugira passos práticos para destravar minhas metas em andamento: ${summary}.`;
  }

  async listGoals(): Promise<GoalItem[]> {
    return this.goalsDataSource.listGoals();
  }

  async createGoal(input: GoalCreateFormInput): Promise<GoalItem> {
    const payload = this.prepareCreateGoal(input);
    return this.goalsDataSource.createGoal(payload);
  }

  async updateGoal(
    goalId: string,
    input: GoalEditFormInput,
    fallbackUnitLabel: string,
  ): Promise<GoalItem> {
    if (!goalId.trim()) {
      throw new ValidationError("Identificador da meta inválido.");
    }
    const patch = this.prepareUpdateGoal(input, fallbackUnitLabel);
    return this.goalsDataSource.updateGoal(goalId, patch);
  }

  async incrementGoal(goalId: string): Promise<GoalItem> {
    if (!goalId.trim()) {
      throw new ValidationError("Identificador da meta inválido.");
    }
    return this.goalsDataSource.incrementGoal(goalId);
  }

  async deleteGoal(goalId: string): Promise<void> {
    if (!goalId.trim()) {
      throw new ValidationError("Identificador da meta inválido.");
    }
    return this.goalsDataSource.deleteGoal(goalId);
  }
}
