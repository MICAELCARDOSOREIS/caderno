"use client";

import React from "react";
import { Badge } from "@/shared/ui";
import type { HabitsProgressSummary } from "../model/HabitTypes";

interface HabitProgressCardProps {
  progress: HabitsProgressSummary;
  dateLabel?: string;
}

function getProgressSubtitle(progress: HabitsProgressSummary): string {
  if (progress.total === 0) {
    return "Nenhum hábito cadastrado ainda. Crie o primeiro para começar.";
  }
  if (progress.remainingCount === 0) {
    return "Todas as metas de hoje concluídas!";
  }
  if (progress.remainingCount === 1) {
    return "Falta 1 hábito para completar suas metas de hoje.";
  }
  return `Faltam ${progress.remainingCount} hábitos para completar suas metas de hoje.`;
}

export function HabitProgressCard({
  progress,
  dateLabel = `Hoje • ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long" })}`,
}: HabitProgressCardProps) {
  const subtitle = getProgressSubtitle(progress);

  return (
    <section
      aria-label="Progresso de hoje"
      className="rounded-2xl border border-[var(--role-habit)]/20 bg-[var(--role-habit-bg)] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge className="bg-white/10 text-[var(--text-dark-primary)] border-white/10">
          {dateLabel}
        </Badge>
        <Badge role="habit">
          {progress.completedCount} de {progress.total} concluídos
        </Badge>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-dark-primary)]">
            Progresso de hoje
          </h2>
          <p className="mt-1 text-sm text-[var(--text-dark-secondary)]">
            {subtitle}
          </p>
        </div>

        <span className="text-3xl font-semibold tracking-tight text-[var(--role-habit)] tabular-nums">
          {progress.percentage}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Progresso de hoje"
        aria-valuenow={progress.percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full rounded-full bg-[var(--role-habit)] transition-all duration-300"
          style={{ width: `${progress.percentage}%` }}
        />
      </div>
    </section>
  );
}
