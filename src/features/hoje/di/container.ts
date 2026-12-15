import { sharedContainer } from "@/shared/di/container";
import { HttpTodayAiDataSource } from "../infra/HttpTodayAiDataSource";
import { MemoryTodayAiDataSource } from "../infra/MemoryTodayAiDataSource";
import type { ITodayAiDataSource } from "../model/ITodayAiDataSource";
import type { ITodayUseCases } from "../usecase/ITodayUseCases";
import { TodayUseCases } from "../usecase/TodayUseCases";

/**
 * Composition Root da feature Hoje.
 * Instancia o DataSource de IA conforme `sharedContainer.mode` fora do ciclo de renderização.
 */
function createTodayAiDataSource(): ITodayAiDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemoryTodayAiDataSource();
  }
  return new HttpTodayAiDataSource(sharedContainer.httpClient);
}

const todayAiDataSource = createTodayAiDataSource();

export const todayUseCases: ITodayUseCases = new TodayUseCases(todayAiDataSource);
