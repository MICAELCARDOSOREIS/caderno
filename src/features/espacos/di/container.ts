import { MemorySpacesDataSource } from "../infra/MemorySpacesDataSource";
import type { ISpacesDataSource } from "../model/ISpacesDataSource";
import type { ISpacesUseCases } from "../usecase/ISpacesUseCases";
import { SpacesUseCases } from "../usecase/SpacesUseCases";

/**
 * Composition Root da feature Espaços.
 * Instancia DataSource e UseCases uma única vez fora do ciclo de renderização.
 */
function createSpacesDataSource(): ISpacesDataSource {
  return new MemorySpacesDataSource();
}

const spacesDataSource = createSpacesDataSource();

export const spacesUseCases: ISpacesUseCases = new SpacesUseCases(
  spacesDataSource,
);
