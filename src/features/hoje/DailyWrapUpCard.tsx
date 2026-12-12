"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button, Card } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";

export function DailyWrapUpCard() {
  const { state, movePendingTasksToTomorrow } = useCaderno();
  const [movedFeedback, setMovedFeedback] = useState<string>("");
  const today = getTodayISO();

  const summary = useMemo(() => {
    const todayTasks = state.tasks.filter((t) => t.date === today);
    const completedTasks = todayTasks.filter((t) => t.completed).length;
    const pendingTasks = todayTasks.length - completedTasks;
    const habitsDone = state.habits.filter((h) => {
      const dates = h.dates ?? (h.completedToday ? [today] : []);
      return dates.includes(today);
    }).length;
    const focusMinutes = (state.focus.sessions ?? [])
      .filter((s) => s.date === today)
      .reduce((acc, s) => acc + s.minutes, 0);

    return {
      totalTasks: todayTasks.length,
      completedTasks,
      pendingTasks,
      habitsDone,
      totalHabits: state.habits.length,
      focusMinutes,
    };
  }, [state.tasks, state.habits, state.focus.sessions, today]);

  const handleMovePending = () => {
    const count = movePendingTasksToTomorrow();
    if (count > 0) {
      setMovedFeedback(
        count === 1
          ? "1 tarefa pendente movida para amanhã."
          : `${count} tarefas pendentes movidas para amanhã.`
      );
    }
  };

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
              onClick={handleMovePending}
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
