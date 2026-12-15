import { INITIAL_FOCUS_SECONDS } from "../model/landingData";
import type {
  PreviewAgendaItem,
  PreviewFilter,
  PreviewHabit,
  PreviewStats,
} from "../model/landingTypes";

/**
 * Formata um total de segundos no padrão MM:SS para exibição no cronômetro da prévia.
 */
export function formatFocusTimer(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Calcula a porcentagem concluída (0..100) de um bloco de foco.
 */
export function calculateFocusProgress(
  secondsLeft: number,
  totalSeconds: number = INITIAL_FOCUS_SECONDS,
): number {
  if (totalSeconds <= 0) return 0;
  const clamped = Math.min(totalSeconds, Math.max(0, secondsLeft));
  return Math.round(((totalSeconds - clamped) / totalSeconds) * 100);
}

/**
 * Alterna o estado de conclusão de um hábito da prévia interativa.
 */
export function toggleHabitCompletion(
  habits: PreviewHabit[],
  habitId: string,
): PreviewHabit[] {
  return habits.map((habit) =>
    habit.id === habitId ? { ...habit, completed: !habit.completed } : habit,
  );
}

/**
 * Alterna o estado de conclusão de um compromisso da prévia interativa.
 */
export function toggleAgendaCompletion(
  agenda: PreviewAgendaItem[],
  itemId: string,
): PreviewAgendaItem[] {
  return agenda.map((item) =>
    item.id === itemId ? { ...item, completed: !item.completed } : item,
  );
}

/**
 * Filtra os compromissos da prévia de acordo com o contexto selecionado.
 */
export function filterPreviewAgenda(
  agenda: PreviewAgendaItem[],
  filter: PreviewFilter,
): PreviewAgendaItem[] {
  return filter === "tudo"
    ? agenda
    : agenda.filter((item) => item.category === filter);
}

/**
 * Calcula os indicadores derivados exibidos na prévia interativa.
 */
export function computePreviewStats(
  habits: PreviewHabit[],
  agenda: PreviewAgendaItem[],
  visibleAgenda: PreviewAgendaItem[],
): PreviewStats {
  const completedHabits = habits.filter((habit) => habit.completed).length;
  const habitPercent = habits.length
    ? Math.round((completedHabits / habits.length) * 100)
    : 0;
  const completedCount = visibleAgenda.filter((item) => item.completed).length;
  const pendingAgendaCount = agenda.filter((item) => !item.completed).length;

  return {
    completedHabits,
    habitPercent,
    completedCount,
    pendingAgendaCount,
  };
}
