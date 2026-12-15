import type {
  TodayAiPlanRequest,
  TodayAiPlanResponse,
  TodayAiPrioritizeRequest,
} from "./todayTypes";

/**
 * Contrato da fonte de dados de IA para planejamento diário e priorização da agenda.
 */
export interface ITodayAiDataSource {
  suggestDayPlan(input: TodayAiPlanRequest): Promise<TodayAiPlanResponse>;
  prioritizeSchedule(input: TodayAiPrioritizeRequest): Promise<string>;
}
