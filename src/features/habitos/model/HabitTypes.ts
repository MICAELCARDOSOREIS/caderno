import type { HabitItem } from "@/shared/types/domain";

export type HabitFrequency = HabitItem["frequency"];

export interface HabitsProgressSummary {
  total: number;
  completedCount: number;
  remainingCount: number;
  percentage: number;
}

export interface CreateHabitInput {
  title: string;
  description?: string;
  frequency: HabitFrequency;
  goalId?: string;
  dates?: string[];
}

export interface UpdateHabitInput {
  title: string;
  description?: string;
  frequency: HabitFrequency;
  goalId?: string;
}

export interface HabitFilter {
  frequency?: HabitFrequency;
  completedToday?: boolean;
  goalId?: string;
  search?: string;
}

export interface HabitHistoryDay {
  iso: string;
  dayNumber: string;
  label: string;
  completed: boolean;
}

export interface HabitHistorySummary {
  streak: number;
  weeklyCount: number;
  last7Days: HabitHistoryDay[];
  statusLabel: string;
}

export type CreateHabitPayload = Omit<HabitItem, "id" | "completedToday">;
export type UpdateHabitPatch = Partial<Omit<HabitItem, "id">>;
