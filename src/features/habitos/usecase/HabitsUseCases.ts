import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { HabitItem } from "@/shared/types/domain";
import type {
  CreateHabitInput,
  CreateHabitPayload,
  HabitFilter,
  HabitFrequency,
  HabitHistoryDay,
  HabitHistorySummary,
  HabitsProgressSummary,
  UpdateHabitInput,
  UpdateHabitPatch,
} from "../model/HabitTypes";
import type { IHabitsDataSource } from "../model/IHabitsDataSource";
import type { IHabitsUseCases } from "./IHabitsUseCases";

const DEFAULT_HABIT_DESCRIPTION = "Pequena meta acompanhada na sua rotina.";
const VALID_FREQUENCIES: ReadonlySet<HabitFrequency> = new Set([
  "Diário",
  "Semanal",
]);
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Calcula o resumo de progresso diário dos hábitos.
 */
export function calculateHabitsProgress(
  habits: HabitItem[],
): HabitsProgressSummary {
  const total = habits.length;
  const completedCount = habits.filter((habit) => habit.completedToday).length;
  const remainingCount = Math.max(0, total - completedCount);
  const percentage = total === 0 ? 0 : Math.round((completedCount / total) * 100);

  return {
    total,
    completedCount,
    remainingCount,
    percentage,
  };
}

function shiftISODate(baseISO: string, offsetDays: number): string {
  const date = new Date(`${baseISO}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - offsetDays);
  return date.toISOString().slice(0, 10);
}

function formatDayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/**
 * Implementação pura dos casos de uso da feature Hábitos.
 * Sem dependências de React, Next.js ou transporte HTTP.
 */
export class HabitsUseCases implements IHabitsUseCases {
  constructor(private readonly habitsDataSource: IHabitsDataSource) {}

  calculateProgress(habits: HabitItem[]): HabitsProgressSummary {
    return calculateHabitsProgress(habits);
  }

  prepareCreateHabit(input: CreateHabitInput): CreateHabitPayload {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para o hábito.");
    }

    if (!VALID_FREQUENCIES.has(input.frequency)) {
      throw new ValidationError("Frequência do hábito inválida.");
    }

    const trimmedDescription = (input.description ?? "").trim();
    const goalId = input.goalId?.trim();
    const dates = input.dates
      ? input.dates.map((date) => this.validateDateISO(date))
      : undefined;

    return {
      title: trimmedTitle,
      description: trimmedDescription || DEFAULT_HABIT_DESCRIPTION,
      frequency: input.frequency,
      ...(goalId ? { goalId } : {}),
      ...(dates ? { dates } : {}),
    };
  }

  prepareUpdateHabit(input: UpdateHabitInput): UpdateHabitPatch {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe um título para o hábito.");
    }

    if (!VALID_FREQUENCIES.has(input.frequency)) {
      throw new ValidationError("Frequência do hábito inválida.");
    }

    const trimmedGoalId = input.goalId?.trim();

    return {
      title: trimmedTitle,
      description: (input.description ?? "").trim(),
      frequency: input.frequency,
      ...(input.goalId !== undefined ? { goalId: trimmedGoalId || undefined } : {}),
    };
  }

  validateDirectCreate(input: CreateHabitPayload): CreateHabitPayload {
    return this.prepareCreateHabit({
      title: input.title,
      description: input.description,
      frequency: input.frequency,
      goalId: input.goalId,
      dates: input.dates,
    });
  }

  validateDirectPatch(patch: UpdateHabitPatch): UpdateHabitPatch {
    const nextPatch: UpdateHabitPatch = { ...patch };

    if (patch.title !== undefined) {
      const trimmedTitle = patch.title.trim();
      if (!trimmedTitle) {
        throw new ValidationError("Informe um título para o hábito.");
      }
      nextPatch.title = trimmedTitle;
    }

    if (patch.description !== undefined) {
      nextPatch.description = patch.description.trim();
    }

    if (patch.frequency !== undefined && !VALID_FREQUENCIES.has(patch.frequency)) {
      throw new ValidationError("Frequência do hábito inválida.");
    }

    if (patch.dates !== undefined) {
      nextPatch.dates = patch.dates.map((date) => this.validateDateISO(date));
    }

    return nextPatch;
  }

  validateHabitId(habitId: string): string {
    const trimmedId = habitId.trim();
    if (!trimmedId) {
      throw new ValidationError("Identificador do hábito inválido.");
    }
    return trimmedId;
  }

  validateDateISO(dateISO: string): string {
    const trimmedDate = dateISO.trim();
    if (!ISO_DATE_PATTERN.test(trimmedDate)) {
      throw new ValidationError("Data de check-in do hábito inválida.");
    }
    const parsed = new Date(`${trimmedDate}T12:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmedDate) {
      throw new ValidationError("Data de check-in do hábito inválida.");
    }
    return trimmedDate;
  }

  computeHistory(
    habit: HabitItem,
    todayISO: string,
    daysCount = 7,
  ): HabitHistorySummary {
    const validToday = this.validateDateISO(todayISO);
    const totalDays = Math.max(1, Math.trunc(daysCount));
    const isCompleted = habit.completedToday;
    const dates = new Set(habit.dates ?? (isCompleted ? [validToday] : []));

    let streak = 0;
    const startOffset = isCompleted ? 0 : 1;
    while (dates.has(shiftISODate(validToday, streak + startOffset))) {
      streak += 1;
    }

    const last7Days: HabitHistoryDay[] = Array.from(
      { length: totalDays },
      (_, index) => {
        const offset = totalDays - 1 - index;
        const iso = shiftISODate(validToday, offset);
        return {
          iso,
          dayNumber: iso.slice(-2),
          label: formatDayLabel(iso),
          completed: dates.has(iso),
        };
      },
    );

    const weeklyCount = last7Days.filter((day) => day.completed).length;
    const statusLabel =
      habit.frequency === "Diário"
        ? `Sequência de ${streak} ${streak === 1 ? "dia" : "dias"}`
        : `${weeklyCount} registros nos últimos sete dias`;

    return {
      streak,
      weeklyCount,
      last7Days,
      statusLabel,
    };
  }

  filterHabits(habits: HabitItem[], filter?: HabitFilter): HabitItem[] {
    if (!filter) return habits;

    const search = filter.search?.trim().toLowerCase() ?? "";

    return habits.filter((habit) => {
      if (filter.frequency && habit.frequency !== filter.frequency) {
        return false;
      }
      if (
        filter.completedToday !== undefined &&
        habit.completedToday !== filter.completedToday
      ) {
        return false;
      }
      if (filter.goalId && habit.goalId !== filter.goalId) {
        return false;
      }
      if (search) {
        const haystack = `${habit.title} ${habit.description ?? ""}`.toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }
      return true;
    });
  }

  async listHabits(): Promise<HabitItem[]> {
    return this.habitsDataSource.listHabits();
  }

  async createHabit(input: CreateHabitInput): Promise<HabitItem> {
    const payload = this.prepareCreateHabit(input);
    return this.habitsDataSource.createHabit(payload);
  }

  async updateHabit(
    habitId: string,
    input: UpdateHabitInput,
  ): Promise<HabitItem> {
    const validId = this.validateHabitId(habitId);
    const patch = this.prepareUpdateHabit(input);
    return this.habitsDataSource.updateHabit(validId, patch);
  }

  async toggleHabit(habitId: string, todayISO: string): Promise<HabitItem> {
    const validId = this.validateHabitId(habitId);
    const validToday = this.validateDateISO(todayISO);
    return this.habitsDataSource.toggleHabit(validId, validToday);
  }

  async deleteHabit(habitId: string): Promise<void> {
    const validId = this.validateHabitId(habitId);
    return this.habitsDataSource.deleteHabit(validId);
  }
}
