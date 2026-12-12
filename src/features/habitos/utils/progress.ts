import type { HabitItem } from "@/shared/types/domain";

export interface HabitsProgressSummary {
  total: number;
  completedCount: number;
  remainingCount: number;
  percentage: number;
}

/**
 * Calcula o resumo de progresso diário dos hábitos.
 */
export function calculateHabitsProgress(
  habits: HabitItem[]
): HabitsProgressSummary {
  const total = habits.length;
  const completedCount = habits.filter((h) => h.completedToday).length;
  const remainingCount = Math.max(0, total - completedCount);
  const percentage = total === 0 ? 0 : Math.round((completedCount / total) * 100);

  return {
    total,
    completedCount,
    remainingCount,
    percentage,
  };
}
