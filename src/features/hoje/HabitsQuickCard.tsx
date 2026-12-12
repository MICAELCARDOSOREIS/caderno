"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Badge, Card, Checkbox } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { HabitItem } from "@/shared/types/domain";

interface HabitsQuickCardProps {
  habits: HabitItem[];
  onToggleHabit: (habitId: string) => void;
}

export function HabitsQuickCard({
  habits,
  onToggleHabit,
}: HabitsQuickCardProps) {
  const { state } = useCaderno();
  const goalTitleById = useMemo(
    () => new Map(state.goals.map((g) => [g.id, g.title])),
    [state.goals]
  );
  const doneCount = habits.filter((h) => h.completedToday).length;

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-[var(--text-dark-primary)]">
          Hábitos
        </h2>
        <Badge role="habit" className="tabular-nums">
          {doneCount} de {habits.length}
        </Badge>
      </div>

      {habits.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--text-dark-secondary)]">
          Nenhum hábito cadastrado ainda.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--surface-dark-border)]">
          {habits.map((habit) => (
            <li
              key={habit.id}
              className="flex items-center justify-between gap-4 py-3.5"
            >
              <div className="min-w-0">
                <p
                  className={`wrap-anywhere text-sm font-medium ${
                    habit.completedToday
                      ? "text-[var(--role-habit)]"
                      : "text-[var(--text-dark-primary)]"
                  }`}
                >
                  {habit.title}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
                  {habit.frequency === "Diário"
                    ? "Meta diária"
                    : "Meta semanal"}
                  {habit.goalId && goalTitleById.get(habit.goalId)
                    ? ` · Meta: ${goalTitleById.get(habit.goalId)}`
                    : ""}
                </p>
              </div>

              <Checkbox
                checked={habit.completedToday}
                onChange={() => onToggleHabit(habit.id)}
                label={`Marcar ${habit.title}`}
                accent="habit"
              />
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 border-t border-[var(--surface-dark-border)] pt-3 text-xs text-[var(--text-dark-secondary)]">
        <Link href="/habitos" className="block py-1 hover:underline">{habits.length ? "Ver meus hábitos →" : "Criar meu primeiro hábito →"}</Link>
      </p>
    </Card>
  );
}
