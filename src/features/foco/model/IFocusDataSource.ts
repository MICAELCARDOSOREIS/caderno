import type { FocusSessionRecord, FocusSessionState } from "@/shared/types/domain";
import type { ValidatedFocusPriority } from "./focusTypes";

/**
 * Contrato puro de fonte de dados para a feature Foco.
 * Permite testar casos de uso sem acoplamento a React ou armazenamento do navegador.
 */
export interface IFocusDataSource {
  getFocusState(): Promise<FocusSessionState>;
  updatePriority(priority: ValidatedFocusPriority): Promise<FocusSessionState>;
  updateDuration(minutes: number): Promise<FocusSessionState>;
  recordSession(session: Omit<FocusSessionRecord, "id">): Promise<FocusSessionRecord>;
}
