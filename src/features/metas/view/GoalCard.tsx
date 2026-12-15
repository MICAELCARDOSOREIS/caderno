"use client";

import React from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { Badge, Button, Card } from "@/shared/ui";
import type { GoalItem } from "@/shared/types/domain";
import { GOAL_ROLE_COLOR } from "../model/goalConstants";

interface GoalCardProps {
  goal: GoalItem;
  percentage?: number;
  onIncrement: (goalId: string) => void;
  onEdit?: (goal: GoalItem) => void;
  onDelete?: (goalId: string) => void;
}

export function GoalCard({
  goal,
  percentage,
  onIncrement,
  onEdit,
  onDelete,
}: GoalCardProps) {
  const percent =
    percentage ??
    (goal.target > 0
      ? Math.min(100, Math.round((goal.current / goal.target) * 100))
      : 0);
  const completed = goal.current >= goal.target;
  const roleColor = GOAL_ROLE_COLOR[goal.role];
  const segmentsCount = Math.max(1, goal.target);

  return (
    <Card className="flex h-full flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Badge role={goal.role}>{goal.badgeLabel}</Badge>
          <div className="flex items-center gap-1">
            {onEdit ? (
              <button
                type="button"
                onClick={() => onEdit(goal)}
                aria-label={`Editar meta ${goal.title}`}
                title="Editar meta"
                className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(goal.id)}
                aria-label={`Excluir meta ${goal.title}`}
                title="Excluir meta"
                className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
        <h3 className="mt-4 text-lg font-semibold leading-snug text-[var(--text-dark-primary)]">
          {goal.title}
        </h3>
        {goal.description ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-dark-secondary)]">
            {goal.description}
          </p>
        ) : null}
      </div>

      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-[var(--text-dark-secondary)]">
            {goal.current} de {goal.target} {goal.unitLabel}
          </span>
          <span
            className="text-xl font-semibold tabular-nums"
            style={{ color: roleColor }}
          >
            {percent}%
          </span>
        </div>

        <div
          className="mt-2.5 flex items-center gap-1.5"
          role="progressbar"
          aria-label={`Progresso de ${goal.title}`}
          aria-valuemin={0}
          aria-valuemax={goal.target}
          aria-valuenow={goal.current}
        >
          {Array.from({ length: segmentsCount }).map((_, index) => {
            const filled = index < goal.current;
            return (
              <span
                key={index}
                aria-hidden="true"
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{
                  backgroundColor: filled
                    ? roleColor
                    : "var(--surface-dark-elevated)",
                }}
              />
            );
          })}
        </div>

        <div className="mt-4">
          {completed ? (
            <div className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-4 py-2 text-sm text-[var(--role-done)]">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Meta concluída</span>
            </div>
          ) : (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => onIncrement(goal.id)}
            >
              Atualizar progresso
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
