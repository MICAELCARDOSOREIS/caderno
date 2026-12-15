"use client";

import React from "react";
import { Pencil, Target, Trash2 } from "lucide-react";
import { Badge, Button, Card, Checkbox } from "@/shared/ui";
import type { HabitItem } from "@/shared/types/domain";
import type { HabitHistorySummary } from "../model/HabitTypes";

interface HabitCardProps {
  habit: HabitItem;
  history: HabitHistorySummary;
  linkedGoalTitle?: string;
  onToggle: (habitId: string) => void;
  onEdit?: (habit: HabitItem) => void;
  onDelete?: (habitId: string) => void;
}

export function HabitCard({
  habit,
  history,
  linkedGoalTitle,
  onToggle,
  onEdit,
  onDelete,
}: HabitCardProps) {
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
          <div className="flex items-center gap-1.5">
            <Badge>{habit.frequency}</Badge>
            {onEdit ? (
              <button
                type="button"
                onClick={() => onEdit(habit)}
                aria-label={`Editar hábito ${habit.title}`}
                title="Editar hábito"
                className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(habit.id)}
                aria-label={`Excluir hábito ${habit.title}`}
                title="Excluir hábito"
                className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <p className="mt-2 text-sm text-[var(--text-dark-secondary)]">
          {habit.description}
        </p>

        {linkedGoalTitle ? (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-0.5 text-[11px] text-[var(--text-dark-secondary)]">
            <Target className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{linkedGoalTitle}</span>
          </p>
        ) : null}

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
        <ol
          className="mb-3 grid grid-cols-7 gap-1 text-center text-xs"
          aria-label="Últimos sete dias"
        >
          {history.last7Days.map((day) => (
            <li
              key={day.iso}
              aria-label={day.label + (day.completed ? ", concluído" : ", sem registro")}
              title={day.label}
              className={`rounded-lg py-2 ${
                day.completed ? "bg-[var(--role-habit)] text-black" : "bg-black/20"
              }`}
            >
              {day.dayNumber}
              {day.completed && " ✓"}
            </li>
          ))}
        </ol>
        <p className="mb-4 text-sm text-[var(--text-dark-secondary)]">
          {history.statusLabel}
        </p>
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
