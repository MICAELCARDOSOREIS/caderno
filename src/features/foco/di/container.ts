import { MemoryFocusDataSource } from "../infra/MemoryFocusDataSource";
import type { IFocusDataSource } from "../model/IFocusDataSource";
import { FocusUseCases } from "../usecase/FocusUseCases";
import type { IFocusUseCases } from "../usecase/IFocusUseCases";

/**
 * Composition Root da feature Foco.
 * Instancia DataSource e UseCases uma única vez fora do ciclo de renderização.
 */
function createFocusDataSource(): IFocusDataSource {
  return new MemoryFocusDataSource();
}

const focusDataSource = createFocusDataSource();

export const focusUseCases: IFocusUseCases = new FocusUseCases(focusDataSource);
