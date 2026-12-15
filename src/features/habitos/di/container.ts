import { MemoryHabitsDataSource } from "../infra/MemoryHabitsDataSource";
import type { IHabitsDataSource } from "../model/IHabitsDataSource";
import { HabitsUseCases } from "../usecase/HabitsUseCases";
import type { IHabitsUseCases } from "../usecase/IHabitsUseCases";

/**
 * Composition Root da feature Hábitos.
 * Monta DataSource e UseCases uma única vez fora do ciclo de renderização.
 */
function createHabitsDataSource(): IHabitsDataSource {
  return new MemoryHabitsDataSource();
}

const habitsDataSource = createHabitsDataSource();

export const habitsUseCases: IHabitsUseCases = new HabitsUseCases(habitsDataSource);
