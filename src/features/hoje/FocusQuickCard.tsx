"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { FocusSessionState } from "@/shared/types/domain";

interface FocusQuickCardProps {
  focus: FocusSessionState;
}

function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function FocusQuickCard({ focus }: FocusQuickCardProps) {
  const initialSeconds = focus.durationMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    setSecondsLeft(focus.durationMinutes * 60);
    setRunning(false);
  }, [focus.durationMinutes]);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  const handleToggle = () => {
    if (secondsLeft === 0) {
      setSecondsLeft(initialSeconds);
      setRunning(true);
      return;
    }
    setRunning((prev) => !prev);
  };

  const buttonLabel = running
    ? "Pausar"
    : secondsLeft < initialSeconds && secondsLeft > 0
      ? "Retomar"
      : "Iniciar foco";

  return (
    <section
      aria-label="Foco do Dia"
      className="rounded-2xl border border-[var(--role-focus)]/25 bg-[var(--role-focus-bg)] p-6"
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--role-focus)]">
        <span aria-hidden="true">•</span>
        <span>Foco do Dia</span>
      </div>

      <h2 className="mt-3 text-xl font-semibold leading-snug text-[var(--text-dark-primary)]">
        {focus.priorityTitle}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-dark-secondary)]">
        {focus.priorityDescription}
      </p>

      <div className="mt-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-4xl font-semibold tracking-tight text-[var(--role-focus)] tabular-nums">
            {formatTimer(secondsLeft)}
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
          className="inline-flex items-center gap-2 rounded-full border border-[var(--role-focus)]/35 bg-[var(--role-focus)]/15 px-4 py-2 text-xs font-medium text-[var(--role-focus)] transition-colors hover:bg-[var(--role-focus)]/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
