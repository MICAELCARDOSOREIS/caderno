import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { FocusSessionRecord, FocusSessionState } from "@/shared/types/domain";
import type { IFocusDataSource } from "../model/IFocusDataSource";
import type { ValidatedFocusPriority } from "../model/focusTypes";

const DEFAULT_FOCUS_STATE: FocusSessionState = {
  priorityTitle: "Revisar proposta de arquitetura",
  priorityDescription: "Finalizar escopo e cronograma antes da reunião das 11:00.",
  durationMinutes: 25,
  sessions: [],
};

/**
 * Fonte de dados em memória para a feature Foco.
 * Usada em testes unitários isolados de FocusUseCases e como fallback local no container.
 */
export class MemoryFocusDataSource implements IFocusDataSource {
  private state: FocusSessionState;
  private sequence = 0;

  constructor(initialState?: Partial<FocusSessionState>) {
    this.state = {
      ...DEFAULT_FOCUS_STATE,
      ...initialState,
      sessions: initialState?.sessions
        ? initialState.sessions.map((session) => ({ ...session }))
        : [...(DEFAULT_FOCUS_STATE.sessions ?? [])],
    };
  }

  private cloneState(): FocusSessionState {
    return {
      ...this.state,
      sessions: (this.state.sessions ?? []).map((session) => ({ ...session })),
    };
  }

  async getFocusState(): Promise<FocusSessionState> {
    return this.cloneState();
  }

  async updatePriority(priority: ValidatedFocusPriority): Promise<FocusSessionState> {
    this.state = {
      ...this.state,
      priorityTitle: priority.priorityTitle,
      priorityDescription: priority.priorityDescription,
      goalId: priority.goalId,
    };
    return this.cloneState();
  }

  async updateDuration(minutes: number): Promise<FocusSessionState> {
    if (!Number.isFinite(minutes) || minutes <= 0) {
      throw new DataSourceError(
        "Duração inválida ao persistir estado de foco.",
        "INVALID_FOCUS_DURATION",
        400,
      );
    }

    this.state = {
      ...this.state,
      durationMinutes: minutes,
    };
    return this.cloneState();
  }

  async recordSession(
    session: Omit<FocusSessionRecord, "id">,
  ): Promise<FocusSessionRecord> {
    this.sequence += 1;
    const created: FocusSessionRecord = {
      ...session,
      id: `focus-mem-${this.sequence}`,
    };

    this.state = {
      ...this.state,
      sessions: [created, ...(this.state.sessions ?? [])].slice(0, 100),
    };
    return { ...created };
  }
}
