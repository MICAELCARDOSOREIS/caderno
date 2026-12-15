export type FocusTimerStatus = "idle" | "running" | "paused" | "completed";

export interface FocusDurationPreset {
  minutes: number;
  label: string;
  kind: "Foco" | "Pausa";
}

export interface FocusGuidanceCard {
  title: string;
  description: string;
}

export interface FocusPriorityInput {
  title: string;
  description: string;
  goalId?: string;
}

export interface ValidatedFocusPriority {
  priorityTitle: string;
  priorityDescription: string;
  goalId?: string;
}

export interface FocusSessionSummary {
  sessionsCount: number;
  totalMinutes: number;
  formattedSummary: string;
  linkedGoalId?: string;
  linkedGoalTitle?: string;
  linkedGoalSessionsCount: number;
  linkedGoalMinutes: number;
}

export interface GoalFocusMetrics {
  sessionsCount: number;
  totalMinutes: number;
  isCurrentPriority: boolean;
}

export interface FocusTimerCircleGeometry {
  dashOffset: number;
  dotX: number;
  dotY: number;
  showDot: boolean;
}

/** Formata segundos totais no padrão MM:SS para exibição no cronômetro de foco. */
export function formatTimerSeconds(totalSeconds: number): string {
  const safeSeconds = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.floor(totalSeconds))
    : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
