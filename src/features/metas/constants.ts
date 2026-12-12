import type { GoalItem } from "@/shared/types/domain";

export const GOAL_ROLE_COLOR: Record<GoalItem["role"], string> = {
  work: "var(--role-work)",
  focus: "var(--role-focus)",
  personal: "var(--role-personal)",
};

export const GOAL_CATEGORY_OPTIONS: Array<{
  badgeLabel: GoalItem["badgeLabel"];
  role: GoalItem["role"];
  defaultUnit: string;
}> = [
  { badgeLabel: "Projeto", role: "work", defaultUnit: "etapas" },
  { badgeLabel: "Foco", role: "focus", defaultUnit: "sessões" },
  { badgeLabel: "Leitura", role: "personal", defaultUnit: "livros" },
];

export function getGoalPercentage(goal: Pick<GoalItem, "current" | "target">): number {
  if (goal.target <= 0) return 0;
  return Math.min(100, Math.round((goal.current / goal.target) * 100));
}
