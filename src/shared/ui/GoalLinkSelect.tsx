"use client";

import React from "react";

interface GoalOption {
  id: string;
  title: string;
  current: number;
  target: number;
}

interface GoalLinkSelectProps {
  id: string;
  goals: GoalOption[];
  value: string;
  onChange: (goalId: string) => void;
}

/**
 * Seletor opcional para vincular uma tarefa, hábito ou foco a uma meta em andamento.
 */
export function GoalLinkSelect({
  id,
  goals,
  value,
  onChange,
}: GoalLinkSelectProps) {
  const activeGoals = goals.filter((goal) => goal.current < goal.target);
  if (activeGoals.length === 0) return null;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-medium text-[var(--text-dark-secondary)]"
      >
        Vincular à meta (opcional)
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2 text-sm text-[var(--text-dark-primary)] focus:border-white focus:outline-none"
      >
        <option value="">Nenhuma meta vinculada</option>
        {activeGoals.map((goal) => (
          <option key={goal.id} value={goal.id}>
            {goal.title} ({goal.current}/{goal.target})
          </option>
        ))}
      </select>
    </div>
  );
}
