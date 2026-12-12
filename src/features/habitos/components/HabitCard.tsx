"use client";

import React from "react";
import { Badge, Button, Card, Checkbox } from "@/shared/ui";
import type { HabitItem } from "@/shared/types/domain";

interface HabitCardProps {
  habit: HabitItem;
  onToggle: (habitId: string) => void;
}

export function HabitCard({ habit, onToggle }: HabitCardProps) {
  const isCompleted = habit.completedToday;

  return (
    <Card
      className={`flex flex-col justify-between p-6 transition-colors ${
        isCompleted
          ? "border-[var(--role-habit)]/25 bg-[var(--role-habit-bg)]"
          : ""
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-xl font-semibold text-[var(--text-dark-primary)]">
            {habit.title}
          </h3>
          <Badge>{habit.frequency}</Badge>
        </div>

        <p className="mt-2 text-sm text-[var(--text-dark-secondary)]">
          {habit.description}
        </p>

        <div className="mt-5 flex items-center gap-2.5">
          <Checkbox
            checked={isCompleted}
            onChange={() => onToggle(habit.id)}
            label={
              isCompleted
                ? `Desmarcar ${habit.title}`
                : `Marcar ${habit.title} como concluído`
            }
            accent="habit"
          />
          <span
            className={`text-sm ${
              isCompleted
                ? "font-medium text-[var(--role-habit)]"
                : "text-[var(--text-dark-secondary)]"
            }`}
          >
            {isCompleted ? "Concluído hoje" : "Ainda não concluído"}
          </span>
        </div>
      </div>

      <div className="mt-5">
        {isCompleted ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onToggle(habit.id)}
            className="px-4 py-2 text-xs font-medium"
          >
            Desmarcar
          </Button>
        ) : (
          <Button
            variant="habit"
            size="sm"
            onClick={() => onToggle(habit.id)}
            className="px-4 py-2 text-xs font-medium"
          >
            Marcar como concluído
          </Button>
        )}
      </div>
    </Card>
  );
}
