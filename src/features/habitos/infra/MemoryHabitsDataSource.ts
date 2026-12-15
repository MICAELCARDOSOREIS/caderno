import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { HabitItem } from "@/shared/types/domain";
import type { CreateHabitPayload, UpdateHabitPatch } from "../model/HabitTypes";
import type { IHabitsDataSource } from "../model/IHabitsDataSource";

function cloneHabit(habit: HabitItem): HabitItem {
  return {
    ...habit,
    ...(habit.dates ? { dates: [...habit.dates] } : {}),
  };
}

/**
 * Fonte de dados em memória para hábitos.
 * Utilizada em testes unitários isolados de UseCases e desenvolvimento offline.
 */
export class MemoryHabitsDataSource implements IHabitsDataSource {
  private habits: HabitItem[];
  private sequence = 0;

  constructor(initialHabits: HabitItem[] = []) {
    this.habits = initialHabits.map(cloneHabit);
  }

  async listHabits(): Promise<HabitItem[]> {
    return this.habits.map(cloneHabit);
  }

  async createHabit(input: CreateHabitPayload): Promise<HabitItem> {
    this.sequence += 1;
    const dates = input.dates ? [...input.dates] : undefined;
    const created: HabitItem = {
      ...input,
      id: `habit-mem-${this.sequence}`,
      completedToday: Boolean(dates && dates.length > 0),
      ...(dates ? { dates } : {}),
    };
    this.habits = [...this.habits, created];
    return cloneHabit(created);
  }

  async updateHabit(habitId: string, patch: UpdateHabitPatch): Promise<HabitItem> {
    const index = this.habits.findIndex((habit) => habit.id === habitId);
    if (index === -1) {
      throw new DataSourceError("Hábito não encontrado.", "HABIT_NOT_FOUND", 404);
    }

    const current = this.habits[index];
    const updated: HabitItem = {
      ...current,
      ...patch,
      ...(patch.dates ? { dates: [...patch.dates] } : {}),
    };

    this.habits = this.habits.map((habit) =>
      habit.id === habitId ? updated : habit,
    );
    return cloneHabit(updated);
  }

  async toggleHabit(habitId: string, todayISO: string): Promise<HabitItem> {
    const current = this.habits.find((habit) => habit.id === habitId);
    if (!current) {
      throw new DataSourceError("Hábito não encontrado.", "HABIT_NOT_FOUND", 404);
    }

    const existingDates =
      current.dates ?? (current.completedToday ? [todayISO] : []);
    const wasDone = existingDates.includes(todayISO);
    const nextDone = !wasDone;
    const nextDates = wasDone
      ? existingDates.filter((date) => date !== todayISO)
      : [...existingDates, todayISO];

    const updated: HabitItem = {
      ...current,
      completedToday: nextDone,
      dates: nextDates,
    };

    this.habits = this.habits.map((habit) =>
      habit.id === habitId ? updated : habit,
    );
    return cloneHabit(updated);
  }

  async deleteHabit(habitId: string): Promise<void> {
    const exists = this.habits.some((habit) => habit.id === habitId);
    if (!exists) {
      throw new DataSourceError("Hábito não encontrado.", "HABIT_NOT_FOUND", 404);
    }
    this.habits = this.habits.filter((habit) => habit.id !== habitId);
  }
}
