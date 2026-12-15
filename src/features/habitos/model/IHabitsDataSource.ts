import type { HabitItem } from "@/shared/types/domain";
import type { CreateHabitPayload, UpdateHabitPatch } from "./HabitTypes";

/**
 * Contrato puro de fonte de dados para hábitos.
 * Desacopla as regras de negócio (UseCases) do provedor de estado ou API.
 */
export interface IHabitsDataSource {
  listHabits(): Promise<HabitItem[]>;
  createHabit(input: CreateHabitPayload): Promise<HabitItem>;
  updateHabit(habitId: string, patch: UpdateHabitPatch): Promise<HabitItem>;
  toggleHabit(habitId: string, todayISO: string): Promise<HabitItem>;
  deleteHabit(habitId: string): Promise<void>;
}
