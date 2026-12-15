import type {
  FocusSessionRecord,
  FocusSessionState,
  GoalItem,
} from "@/shared/types/domain";
import type {
  FocusPriorityInput,
  FocusSessionSummary,
  FocusTimerCircleGeometry,
  GoalFocusMetrics,
  ValidatedFocusPriority,
} from "../model/focusTypes";

/**
 * Contrato puro dos casos de uso da feature Foco.
 * Concentra validações de prioridade/duração, formatação de tempo, geometria e métricas.
 */
export interface IFocusUseCases {
  formatTimerSeconds(totalSeconds: number): string;
  validatePriority(input: FocusPriorityInput): ValidatedFocusPriority;
  validateDurationMinutes(minutes: number): number;
  isBreakDuration(minutes: number): boolean;
  computeTodaySummary(
    focus: FocusSessionState,
    todayISO: string,
    goals?: GoalItem[],
  ): FocusSessionSummary;
  computeGoalFocusMetrics(
    goalId: string,
    focus: FocusSessionState,
  ): GoalFocusMetrics;
  computeCircleGeometry(progress: number): FocusTimerCircleGeometry;

  getFocusState(): Promise<FocusSessionState>;
  savePriority(input: FocusPriorityInput): Promise<FocusSessionState>;
  saveDuration(minutes: number): Promise<FocusSessionState>;
  recordCompletedSession(
    minutes: number,
    label: string,
    dateISO: string,
    goalId?: string,
  ): Promise<FocusSessionRecord>;
}
