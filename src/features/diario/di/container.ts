import { sharedContainer } from "@/shared/di/container";
import { HttpDiaryStickersDataSource } from "../infra/HttpDiaryStickersDataSource";
import { MemoryDiaryStickersDataSource } from "../infra/MemoryDiaryStickersDataSource";
import type { IDiaryStickersDataSource } from "../model/IDiaryStickersDataSource";
import { DiaryUseCases } from "../usecase/DiaryUseCases";
import type { IDiaryUseCases } from "../usecase/IDiaryUseCases";

function createDiaryStickersDataSource(): IDiaryStickersDataSource {
  if (sharedContainer.mode === "memory") {
    return new MemoryDiaryStickersDataSource();
  }
  return new HttpDiaryStickersDataSource(sharedContainer.httpClient);
}

const diaryStickersDataSource: IDiaryStickersDataSource = createDiaryStickersDataSource();

/**
 * Composition Root da feature Diário.
 * Instancia DataSource e UseCases uma única vez fora do ciclo de renderização.
 */
export const diaryUseCases: IDiaryUseCases = new DiaryUseCases(diaryStickersDataSource);
