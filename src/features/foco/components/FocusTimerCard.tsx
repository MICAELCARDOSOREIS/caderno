"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Badge, Button } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import {
  useFocusTimer,
  type FocusTimerStatus,
} from "../hooks/useFocusTimer";

const DURATION_PRESETS = [
  { minutes: 25, label: "25 min", kind: "Foco" },
  { minutes: 50, label: "50 min", kind: "Foco" },
  { minutes: 90, label: "90 min", kind: "Foco" },
  { minutes: 5, label: "Pausa 5m", kind: "Pausa" },
  { minutes: 15, label: "Pausa 15m", kind: "Pausa" },
];

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch { /* Ambiente sem Web Audio */ }
}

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


const CIRCLE_RADIUS = 112;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

export function FocusTimerCard() {
  const { state, updateFocusDuration } = useCaderno();
  const { formattedTime, status, progress, start, pause, resume, reset } =
    useFocusTimer();
  const [soundOn, setSoundOn] = useState(true);
  const prevStatus = useRef(status);

  useEffect(() => {
    if (soundOn && prevStatus.current === "running" && status === "completed") {
      playSoftChime();
    }
    prevStatus.current = status;
  }, [status, soundOn]);

  const isBreak = state.focus.durationMinutes <= 15;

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
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Badge role="focus">{isBreak ? "Pausa" : "Sessão de foco"}</Badge>
        <button
          type="button"
          onClick={() => setSoundOn((v) => !v)}
          aria-label={soundOn ? "Desativar som ao concluir" : "Ativar som ao concluir"}
          aria-pressed={soundOn}
          title={soundOn ? "Som ligado" : "Som desligado"}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--role-focus)]/25 px-2.5 py-1 text-xs text-[var(--text-dark-secondary)] hover:text-white cursor-pointer"
        >
          {soundOn ? <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> : <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{soundOn ? "Som" : "Mudo"}</span>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-1.5" role="group" aria-label="Duração do bloco">
        {DURATION_PRESETS.map((preset) => {
          const active = state.focus.durationMinutes === preset.minutes;
          return (
            <button
              key={preset.minutes}
              type="button"
              aria-pressed={active}
              onClick={() => updateFocusDuration(preset.minutes)}
              className={`rounded-full px-3 py-1 text-xs transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--role-focus)] font-semibold text-[#111111]"
                  : "border border-[var(--role-focus)]/25 text-[var(--text-dark-secondary)] hover:text-white"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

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
