import type { GoalItem } from "@/shared/types/domain";

/**
 * Contrato puro de fonte de dados para metas.
 * Permite desacoplar regras de negócio (UseCases) do provedor de estado ou API.
 */
export interface IGoalsDataSource {
  listGoals(): Promise<GoalItem[]>;
  createGoal(input: Omit<GoalItem, "id">): Promise<GoalItem>;
  updateGoal(
    goalId: string,
    patch: Partial<Omit<GoalItem, "id">>,
  ): Promise<GoalItem>;
  incrementGoal(goalId: string): Promise<GoalItem>;
  deleteGoal(goalId: string): Promise<void>;
}
