import { MemoryIdeasDataSource } from "../infra/MemoryIdeasDataSource";
import type { IIdeasDataSource } from "../model/IIdeasDataSource";
import { IdeasUseCases } from "../usecase/IdeasUseCases";
import type { IIdeasUseCases } from "../usecase/IIdeasUseCases";

/**
 * Composition Root da feature Ideias.
 * Instancia DataSource e UseCases uma única vez fora do ciclo de renderização.
 */
function createIdeasDataSource(): IIdeasDataSource {
  return new MemoryIdeasDataSource();
}

const ideasDataSource = createIdeasDataSource();

export const ideasUseCases: IIdeasUseCases = new IdeasUseCases(ideasDataSource);
