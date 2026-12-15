import type { HabitItem } from "@/shared/types/domain";
import type {
  CreateHabitInput,
  CreateHabitPayload,
  HabitFilter,
  HabitHistorySummary,
  HabitsProgressSummary,
  UpdateHabitInput,
  UpdateHabitPatch,
} from "../model/HabitTypes";

/**
 * Contrato dos casos de uso da feature Hábitos.
 * Concentra validações de domínio, cálculo de progresso, histórico/streak e orquestração pura.
 */
export interface IHabitsUseCases {
  calculateProgress(habits: HabitItem[]): HabitsProgressSummary;
  prepareCreateHabit(input: CreateHabitInput): CreateHabitPayload;
  prepareUpdateHabit(input: UpdateHabitInput): UpdateHabitPatch;
  validateDirectCreate(input: CreateHabitPayload): CreateHabitPayload;
  validateDirectPatch(patch: UpdateHabitPatch): UpdateHabitPatch;
  validateHabitId(habitId: string): string;
  validateDateISO(dateISO: string): string;
  computeHistory(
    habit: HabitItem,
    todayISO: string,
    daysCount?: number,
  ): HabitHistorySummary;
  filterHabits(habits: HabitItem[], filter?: HabitFilter): HabitItem[];

  listHabits(): Promise<HabitItem[]>;
  createHabit(input: CreateHabitInput): Promise<HabitItem>;
  updateHabit(habitId: string, input: UpdateHabitInput): Promise<HabitItem>;
  toggleHabit(habitId: string, todayISO: string): Promise<HabitItem>;
  deleteHabit(habitId: string): Promise<void>;
}
