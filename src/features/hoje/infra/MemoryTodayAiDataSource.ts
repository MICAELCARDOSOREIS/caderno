import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { ITodayAiDataSource } from "../model/ITodayAiDataSource";
import type {
  TodayAiPlanResponse,
  TodayAiPrioritizeRequest,
} from "../model/todayTypes";

export interface MemoryTodayAiOptions {
  planResponse?: TodayAiPlanResponse;
  prioritizeReply?: string;
  shouldFail?: boolean;
  failureMessage?: string;
}

/**
 * DataSource em memória para IA da feature Hoje.
 * Utilizado em testes unitários e quando `sharedContainer.mode === "memory"`.
 */
export class MemoryTodayAiDataSource implements ITodayAiDataSource {
  private readonly options: MemoryTodayAiOptions;

  constructor(options: MemoryTodayAiOptions = {}) {
    this.options = options;
  }

  async suggestDayPlan(): Promise<TodayAiPlanResponse> {
    if (this.options.shouldFail) {
      throw new DataSourceError(
        this.options.failureMessage ??
          "Não foi possível gerar o plano. Tente novamente mais tarde.",
      );
    }

    return (
      this.options.planResponse ?? {
        content:
          "1. Resolva primeiro a prioridade em atraso.\n2. Avance em um bloco curto na meta mais próxima.\n3. Revise o restante no fechamento do dia.",
        local: false,
      }
    );
  }

  async prioritizeSchedule(input: TodayAiPrioritizeRequest): Promise<string> {
    if (this.options.shouldFail) {
      throw new DataSourceError(
        this.options.failureMessage ??
          "A IA não devolveu uma ordem válida. Mantivemos os horários locais.",
      );
    }

    if (this.options.prioritizeReply !== undefined) {
      return this.options.prioritizeReply;
    }

    return input.blocks.map((_, index) => index + 1).join(", ");
  }
}
