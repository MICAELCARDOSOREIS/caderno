"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { Button, Card } from "@/shared/ui";
import { useHojeViewModel } from "../viewmodel/useHojeViewModel";

export function DailyWrapUpCard() {
  const [{ dailyWrapUp: summary, movedFeedback }, { movePendingTasksToTomorrow }] =
    useHojeViewModel();

  return (
    <Card className="mt-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
            Fechamento do dia
          </h2>
          <p className="mt-1 text-xs text-[var(--text-dark-secondary)]">
            {summary.pendingTasks > 0
              ? `${summary.pendingTasks} ${summary.pendingTasks === 1 ? "pendência" : "pendências"} na agenda de hoje.`
              : summary.totalTasks > 0
                ? "Tudo concluído na agenda de hoje."
                : "Nenhuma tarefa agendada para hoje."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-4 text-xs text-[var(--text-dark-secondary)] tabular-nums">
            <span>
              Tarefas:{" "}
              <strong className="text-[var(--text-dark-primary)]">
                {summary.completedTasks}/{summary.totalTasks}
              </strong>
            </span>
            <span>
              Hábitos:{" "}
              <strong className="text-[var(--text-dark-primary)]">
                {summary.habitsDone}/{summary.totalHabits}
              </strong>
            </span>
            <span>
              Foco:{" "}
              <strong className="text-[var(--text-dark-primary)]">
                {summary.focusMinutes} min
              </strong>
            </span>
          </div>

          {summary.pendingTasks > 0 ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={movePendingTasksToTomorrow}
              className="gap-1.5"
            >
              <span>Mover pendentes para amanhã</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {movedFeedback ? (
        <p role="status" className="mt-3 text-xs text-[var(--role-habit)]">
          {movedFeedback}
        </p>
      ) : null}
    </Card>
  );
}
