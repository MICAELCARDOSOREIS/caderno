"use client";

import React from "react";
import type { MonthlyMetricKey } from "../model/todayTypes";
import { useHojeViewModel } from "../viewmodel/useHojeViewModel";

const METRIC_LABELS: Record<MonthlyMetricKey, string> = {
  done: "Tarefas concluídas",
  minutes: "Minutos de foco",
  checks: "Registros de hábitos",
};

export function Monthly() {
  const [
    { monthlyMonth, monthlyMetric, monthlyAnalysis },
    { setMonthlyMonth, setMonthlyMetric },
  ] = useHojeViewModel();
  const { months, current, diff, completionPercent, high } = monthlyAnalysis;

  return (
    <details className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 text-sm">
      <summary className="cursor-pointer font-medium">
        Produtividade mensal · {current.done}/{current.total} tarefas
      </summary>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <input
          aria-label="Mês da análise"
          type="month"
          min="1900-01"
          max="9999-12"
          value={monthlyMonth}
          className="min-w-0 rounded-lg bg-[var(--surface-dark-elevated)] p-2"
          onChange={(e) => {
            if (e.target.validity.valid) {
              setMonthlyMonth(e.target.value);
            }
          }}
        />
        <p>
          {completionPercent !== null
            ? `${completionPercent}% das tarefas do mês concluídas`
            : "Sem tarefas neste mês"}
        </p>
      </div>
      <div className="my-4 grid gap-2 sm:grid-cols-3">
        {(Object.keys(METRIC_LABELS) as MonthlyMetricKey[]).map((key) => (
          <button
            key={key}
            type="button"
            className="flex flex-wrap justify-between gap-2 rounded-lg border border-[var(--surface-dark-border)] p-3 text-left aria-pressed:bg-[var(--surface-dark-elevated)]"
            aria-pressed={monthlyMetric === key}
            onClick={() => setMonthlyMetric(key)}
          >
            {METRIC_LABELS[key]} <strong>{current[key]}</strong>
          </button>
        ))}
      </div>
      <h3>
        {METRIC_LABELS[monthlyMetric]} · {diff > 0 ? "+" : ""}
        {diff} em relação ao mês anterior
      </h3>
      <ol className="mt-4 grid grid-cols-6 gap-1 text-center text-xs tabular-nums">
        {months.map((m) => (
          <li key={m.date} className="flex flex-col justify-end gap-2">
            {m[monthlyMetric]}
            <div
              className="mx-auto w-3/5 rounded-t bg-[var(--role-work)]"
              style={{ height: Math.round((m[monthlyMetric] / high) * 90) }}
            />
            {m.date.slice(5)}/{m.date.slice(2, 4)}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-[var(--text-dark-secondary)]">
        Tarefas pela data agendada. Foco e hábitos pelo dia do registro.
      </p>
    </details>
  );
}
