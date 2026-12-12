"use client";

import { useFocusTimer } from "@/shared/lib/focus-clock";
import { Pause, Play, Timer } from "lucide-react";
import type { FocusSessionState } from "@/shared/types/domain";

interface FocusQuickCardProps {
  focus: FocusSessionState;
}

export function FocusQuickCard({ focus }: FocusQuickCardProps) {
  const { secondsLeft, formattedTime, status, pause, start } = useFocusTimer();
  const running = status === "running";
  const handleToggle = running ? pause : start;
  const buttonLabel = running ? "Pausar" : status === "paused" ? "Retomar" : "Iniciar foco";

  return (
    <section
      aria-label="Foco do Dia"
      className="rounded-2xl border border-[var(--role-focus)]/25 bg-[var(--role-focus-bg)] p-4 wrap-anywhere sm:p-6"
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--role-focus)]">
        <Timer size={16} aria-hidden="true" />
        <span>Foco do Dia</span>
      </div>

      <h2 className="mt-3 text-xl font-semibold leading-snug text-[var(--text-dark-primary)]">
        {focus.priorityTitle || "Uma tarefa por vez"}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-dark-secondary)]">
        {focus.priorityDescription}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-4xl font-semibold tracking-tight text-[var(--role-focus)] tabular-nums">
            {formattedTime}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
            {running
              ? "Sessão em andamento"
              : secondsLeft === 0
                ? "Sessão concluída"
                : "Sessão de foco"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--role-focus)] px-4 py-2 text-sm font-semibold text-[var(--text-light-primary)] transition-[filter] hover:brightness-105 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {running ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          <span>{buttonLabel}</span>
        </button>
      </div>
    </section>
  );
}
