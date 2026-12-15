"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { INITIAL_FOCUS_SECONDS } from "../data/landing-data";
import styles from "./landing.module.css";

function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

interface TimerContextValue {
  secondsLeft: number;
  isRunning: boolean;
  progressPercent: number;
  handleToggleTimer: () => void;
  handleResetTimer: () => void;
}

const TimerContext = createContext<TimerContextValue | null>(null);

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_FOCUS_SECONDS);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!isRunning) return;

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isRunning]);

  const handleToggleTimer = () => {
    if (secondsLeft === 0) {
      setSecondsLeft(INITIAL_FOCUS_SECONDS);
    }
    setIsRunning((prev) => !prev);
  };

  const handleResetTimer = () => {
    setIsRunning(false);
    setSecondsLeft(INITIAL_FOCUS_SECONDS);
  };

  const progressPercent = Math.round(
    ((INITIAL_FOCUS_SECONDS - secondsLeft) / INITIAL_FOCUS_SECONDS) * 100
  );

  return (
    <TimerContext.Provider
      value={{
        secondsLeft,
        isRunning,
        progressPercent,
        handleToggleTimer,
        handleResetTimer,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useOptionalFocusTimer() {
  return useContext(TimerContext);
}

export function FocusTimer() {
  const timer = useContext(TimerContext);
  if (!timer) {
    return (
      <FocusTimerProvider>
        <FocusTimer />
      </FocusTimerProvider>
    );
  }

  const { secondsLeft, isRunning, progressPercent, handleToggleTimer, handleResetTimer } = timer;
  const hasElapsed = secondsLeft < INITIAL_FOCUS_SECONDS;

  return (
    <div className="mt-6 border-t border-[var(--l-dark-line)] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          aria-label="Tempo restante de foco"
          className={`${styles.mono} text-3xl font-semibold tracking-tight text-[var(--l-focus)] sm:text-4xl`}
        >
          {formatTimer(secondsLeft)}
        </span>

        <div className="flex items-center gap-2">
          {hasElapsed && (
            <button
              type="button"
              onClick={handleResetTimer}
              aria-label="Reiniciar cronômetro"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-[var(--l-dark-line)] bg-[var(--l-dark-surface)] text-[#A6A6A2] transition-colors hover:border-[#4A4A46] hover:text-[#F5F5F3]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleTimer}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              isRunning
                ? "border border-[var(--l-dark-line)] bg-[var(--l-dark-elevated)] text-[#F5F5F3] hover:border-[#4A4A46]"
                : "bg-[var(--l-focus)] text-[#111111] hover:bg-[#efa867]"
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Iniciar foco</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-4 h-1 w-full overflow-hidden rounded-full bg-[#242422]"
      >
        <div
          className="h-full rounded-full bg-[var(--l-focus)] transition-[width] duration-300 ease-out"
          style={{ width: `${Math.max(hasElapsed ? 4 : 0, progressPercent)}%` }}
        />
      </div>
    </div>
  );
}
