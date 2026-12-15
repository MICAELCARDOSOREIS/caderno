import { MemoryGoalsDataSource } from "../infra/MemoryGoalsDataSource";
import type { IGoalsDataSource } from "../model/IGoalsDataSource";
import { GoalsUseCases } from "../usecase/GoalsUseCases";
import type { IGoalsUseCases } from "../usecase/IGoalsUseCases";

/**
 * Composition Root da feature Metas.
 * Instancia DataSource e UseCases uma única vez fora do ciclo de renderização.
 * Na Fase 2 (desacoplamento do CadernoProvider), este container poderá alternar para HttpGoalsDataSource.
 */
function createGoalsDataSource(): IGoalsDataSource {
  return new MemoryGoalsDataSource();
}

const goalsDataSource = createGoalsDataSource();

export const goalsUseCases: IGoalsUseCases = new GoalsUseCases(goalsDataSource);
