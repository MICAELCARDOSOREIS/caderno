import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { GoalItem } from "@/shared/types/domain";
import type { IGoalsDataSource } from "../model/IGoalsDataSource";

/**
 * Fonte de dados em memória para metas.
 * Útil para testes unitários isolados e desenvolvimento desacoplado de rede.
 */
export class MemoryGoalsDataSource implements IGoalsDataSource {
  private goals: GoalItem[];
  private sequence = 0;

  constructor(initialGoals: GoalItem[] = []) {
    this.goals = initialGoals.map((goal) => ({ ...goal }));
  }

  async listGoals(): Promise<GoalItem[]> {
    return this.goals.map((goal) => ({ ...goal }));
  }

  async createGoal(input: Omit<GoalItem, "id">): Promise<GoalItem> {
    this.sequence += 1;
    const created: GoalItem = {
      ...input,
      id: `goal-mem-${this.sequence}`,
    };
    this.goals = [...this.goals, created];
    return { ...created };
  }

  async updateGoal(
    goalId: string,
    patch: Partial<Omit<GoalItem, "id">>,
  ): Promise<GoalItem> {
    const index = this.goals.findIndex((goal) => goal.id === goalId);
    if (index === -1) {
      throw new DataSourceError("Meta não encontrada.", "GOAL_NOT_FOUND", 404);
    }

    const current = this.goals[index];
    const nextTarget =
      patch.target !== undefined ? Math.max(1, patch.target) : current.target;
    const updated: GoalItem = {
      ...current,
      ...patch,
      target: nextTarget,
      current: Math.min(nextTarget, patch.current ?? current.current),
    };

    this.goals = this.goals.map((goal) => (goal.id === goalId ? updated : goal));
    return { ...updated };
  }

  async incrementGoal(goalId: string): Promise<GoalItem> {
    const current = this.goals.find((goal) => goal.id === goalId);
    if (!current) {
      throw new DataSourceError("Meta não encontrada.", "GOAL_NOT_FOUND", 404);
    }

    const updated: GoalItem = {
      ...current,
      current: Math.min(current.target, current.current + 1),
    };
    this.goals = this.goals.map((goal) => (goal.id === goalId ? updated : goal));
    return { ...updated };
  }

  async deleteGoal(goalId: string): Promise<void> {
    const exists = this.goals.some((goal) => goal.id === goalId);
    if (!exists) {
      throw new DataSourceError("Meta não encontrada.", "GOAL_NOT_FOUND", 404);
    }
    this.goals = this.goals.filter((goal) => goal.id !== goalId);
  }
}
