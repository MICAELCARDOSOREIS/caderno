"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button, Card } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";

function getLast7DaysSet(today: string): Set<string> {
  const base = new Date(`${today}T12:00:00Z`);
  const set = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - i);
    set.add(d.toISOString().slice(0, 10));
  }
  return set;
}

export function WeeklyReviewCard() {
  const router = useRouter();
  const { state } = useCaderno();
  const today = getTodayISO();

  const metrics = useMemo(() => {
    const weekDays = getLast7DaysSet(today);
    const weekTasks = state.tasks.filter((t) => weekDays.has(t.date));
    const completedTasks = weekTasks.filter((t) => t.completed).length;

    const habitChecks = state.habits.reduce((acc, h) => {
      const dates = h.dates ?? (h.completedToday ? [today] : []);
      return acc + dates.filter((d) => weekDays.has(d)).length;
    }, 0);

    const weekSessions = (state.focus.sessions ?? []).filter((s) => weekDays.has(s.date));
    const focusMinutes = weekSessions.reduce((acc, s) => acc + s.minutes, 0);
    const completedGoals = state.goals.filter((g) => g.current >= g.target).length;

    return {
      completedTasks,
      totalTasks: weekTasks.length,
      habitChecks,
      focusBlocks: weekSessions.length,
      focusMinutes,
      completedGoals,
      totalGoals: state.goals.length,
    };
  }, [state.tasks, state.habits, state.focus.sessions, state.goals, today]);

  const handleAnalyzeInChat = () => {
    const prompt = `Faça uma revisão rápida da minha semana: concluí ${metrics.completedTasks} de ${metrics.totalTasks} tarefas, ${metrics.habitChecks} check-ins de hábitos, ${metrics.focusBlocks} blocos de foco (${metrics.focusMinutes} min) e ${metrics.completedGoals} de ${metrics.totalGoals} metas. O que ajustar para a próxima semana?`;
    try {
      sessionStorage.setItem("caderno-chat-prefill", prompt);
    } catch { /* Preferência opcional */ }
    router.push("/chat");
  };

  return (
    <Card className="mt-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
            Revisão da semana
          </h2>
          <p className="mt-1 text-xs text-[var(--text-dark-secondary)]">
            Resumo automático dos últimos 7 dias.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleAnalyzeInChat}
          className="gap-1.5 self-start sm:self-center"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Analisar semana com IA</span>
        </Button>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3.5">
          <dt className="text-xs text-[var(--text-dark-secondary)]">Tarefas</dt>
          <dd className="tabular-nums mt-1 text-xl font-semibold text-[var(--role-work)]">
            {metrics.completedTasks}/{metrics.totalTasks}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3.5">
          <dt className="text-xs text-[var(--text-dark-secondary)]">Hábitos</dt>
          <dd className="tabular-nums mt-1 text-xl font-semibold text-[var(--role-habit)]">
            {metrics.habitChecks}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3.5">
          <dt className="text-xs text-[var(--text-dark-secondary)]">Foco</dt>
          <dd className="tabular-nums mt-1 text-xl font-semibold text-[var(--role-focus)]">
            {metrics.focusMinutes} min
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-3.5">
          <dt className="text-xs text-[var(--text-dark-secondary)]">Metas</dt>
          <dd className="tabular-nums mt-1 text-xl font-semibold text-[var(--role-personal)]">
            {metrics.completedGoals}/{metrics.totalGoals}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
