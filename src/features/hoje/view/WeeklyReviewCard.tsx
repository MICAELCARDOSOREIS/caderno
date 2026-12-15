"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button, Card } from "@/shared/ui";
import type { WeeklyMetricKey } from "../model/todayTypes";
import { useHojeViewModel } from "../viewmodel/useHojeViewModel";

export function WeeklyReviewCard() {
  const router = useRouter();
  const [
    { weeklyMetric, weeklyReview },
    { setWeeklyMetric, getWeeklyReviewPrompt },
  ] = useHojeViewModel();
  const { metrics, days, maxDayValue } = weeklyReview;

  const handleAnalyzeInChat = () => {
    const prompt = getWeeklyReviewPrompt();
    try {
      sessionStorage.setItem("caderno-chat-prefill", prompt);
    } catch {
      /* Preferência opcional */
    }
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
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm">
          Por dia ·{" "}
          {weeklyMetric === "foco"
            ? "minutos de foco"
            : weeklyMetric === "tarefas"
              ? "tarefas concluídas"
              : "hábitos registrados"}
        </h3>
        <div className="flex flex-wrap gap-1">
          {(["tarefas", "hábitos", "foco"] as WeeklyMetricKey[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={weeklyMetric === key}
              onClick={() => setWeeklyMetric(key)}
              className="min-h-9 rounded-lg px-2 text-xs capitalize aria-pressed:bg-[var(--surface-dark-elevated)]"
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      <ol className="mt-3 grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
        {days.map((d) => (
          <li key={d.date} className="flex flex-col items-center justify-end gap-1">
            <span>{d[weeklyMetric]}</span>
            <div
              className="w-3/5 rounded-t motion-safe:transition-[height]"
              style={{
                height: 2 + (d[weeklyMetric] / maxDayValue) * 68,
                background: d[weeklyMetric]
                  ? `var(--role-${
                      weeklyMetric === "foco"
                        ? "focus"
                        : weeklyMetric === "hábitos"
                          ? "habit"
                          : "work"
                    })`
                  : "var(--surface-dark-border)",
              }}
            />
            <time
              dateTime={d.date}
              aria-label={d.date.split("-").reverse().join("/")}
              className="text-[var(--text-dark-secondary)]"
            >
              {d.date.slice(8)}
              <span className="hidden sm:inline">/{d.date.slice(5, 7)}</span>
            </time>
          </li>
        ))}
      </ol>
    </Card>
  );
}
