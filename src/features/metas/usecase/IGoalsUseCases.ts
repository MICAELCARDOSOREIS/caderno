import type { GoalItem } from "@/shared/types/domain";
import type {
  GoalCreateFormInput,
  GoalEditFormInput,
  GoalFilter,
  GoalGroupedResult,
  GoalLinkedMetrics,
  GoalSummary,
  GoalWorkspaceSnapshot,
} from "../model/goalTypes";

/**
 * Contrato dos casos de uso de metas.
 * Concentra regras de validação, cálculo de progresso, vínculos e orquestração pura.
 */
export interface IGoalsUseCases {
  getPercentage(goal: Pick<GoalItem, "current" | "target">): number;
  isCompleted(goal: Pick<GoalItem, "current" | "target">): boolean;
  prepareCreateGoal(input: GoalCreateFormInput): Omit<GoalItem, "id">;
  prepareUpdateGoal(
    input: GoalEditFormInput,
    fallbackUnitLabel: string,
  ): Partial<Omit<GoalItem, "id">>;
  validateDirectCreate(input: Omit<GoalItem, "id">): Omit<GoalItem, "id">;
  validateDirectPatch(
    patch: Partial<Omit<GoalItem, "id">>,
  ): Partial<Omit<GoalItem, "id">>;
  computeLinkedMetrics(
    goal: GoalItem,
    snapshot: Omit<GoalWorkspaceSnapshot, "goals">,
  ): GoalLinkedMetrics;
  computeSummary(goals: GoalItem[]): GoalSummary;
  filterGoals(goals: GoalItem[], filter?: GoalFilter): GoalItem[];
  groupGoals(
    snapshot: GoalWorkspaceSnapshot,
    filter?: GoalFilter,
  ): GoalGroupedResult;
  buildAiCoachingPrompt(inProgressGoals: GoalItem[]): string | null;

  listGoals(): Promise<GoalItem[]>;
  createGoal(input: GoalCreateFormInput): Promise<GoalItem>;
  updateGoal(
    goalId: string,
    input: GoalEditFormInput,
    fallbackUnitLabel: string,
  ): Promise<GoalItem>;
  incrementGoal(goalId: string): Promise<GoalItem>;
  deleteGoal(goalId: string): Promise<void>;
}
