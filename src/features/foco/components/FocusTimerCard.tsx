"use client";

import React from "react";
import { Badge, Button } from "@/shared/ui";
import {
  useFocusTimer,
  type FocusTimerStatus,
} from "../hooks/useFocusTimer";

const STATUS_LABELS: Record<FocusTimerStatus, string> = {
  idle: "Pronto para iniciar",
  running: "Em foco",
  paused: "Pausado",
  completed: "Sessão concluída",
};

const PRIMARY_ACTION_LABELS: Record<FocusTimerStatus, string> = {
  idle: "Iniciar foco",
  running: "Pausar",
  paused: "Retomar",
  completed: "Iniciar foco",
};

interface FocusTimerCardProps {
  durationMinutes: number;
}

const CIRCLE_RADIUS = 112;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

export function FocusTimerCard({ durationMinutes }: FocusTimerCardProps) {
  const { formattedTime, status, progress, start, pause, resume, reset } =
    useFocusTimer(durationMinutes);

  const handlePrimaryAction = () => {
    if (status === "idle" || status === "completed") {
      start();
    } else if (status === "running") {
      pause();
    } else {
      resume();
    }
  };

  const dashOffset = CIRCLE_CIRCUMFERENCE * (1 - progress);
  const angleRadians = (-90 + 360 * progress) * (Math.PI / 180);
  const dotX = 128 + CIRCLE_RADIUS * Math.cos(angleRadians);
  const dotY = 128 + CIRCLE_RADIUS * Math.sin(angleRadians);

  return (
    <section
      aria-label="Cronômetro de foco"
      className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-[var(--role-focus)]/20 bg-[var(--role-focus-bg)] p-8 text-center md:p-10"
    >
      <Badge role="focus">Sessão de foco</Badge>

      <div className="relative my-8 flex h-64 w-64 items-center justify-center">
        <svg
          className="h-full w-full"
          viewBox="0 0 256 256"
          aria-hidden="true"
        >
          <circle
            cx="128"
            cy="128"
            r={CIRCLE_RADIUS}
            fill="none"
            stroke="var(--role-focus)"
            strokeOpacity={0.22}
            strokeWidth="2"
          />
          <circle
            cx="128"
            cy="128"
            r={CIRCLE_RADIUS}
            fill="none"
            stroke="var(--role-focus)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={CIRCLE_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 128 128)"
            className="transition-[stroke-dashoffset] duration-300 ease-linear"
          />
          {progress > 0 ? (
            <circle
              cx={dotX}
              cy={dotY}
              r="4"
              fill="var(--role-focus)"
            />
          ) : null}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            data-testid="focus-timer-display"
            className="tabular-nums text-5xl font-semibold tracking-tight text-[var(--role-focus)] md:text-6xl"
          >
            {formattedTime}
          </span>
          <span
            role="status"
            aria-live="polite"
            className="mt-2 text-xs text-[var(--text-dark-secondary)] md:text-sm"
          >
            {STATUS_LABELS[status]}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <Button
          variant="focus"
          onClick={handlePrimaryAction}
          className="min-w-36 px-6 py-2.5"
        >
          {PRIMARY_ACTION_LABELS[status]}
        </Button>

        {status !== "idle" ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={reset}
            className="text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
          >
            Reiniciar
          </Button>
        ) : null}
      </div>
    </section>
  );
}
