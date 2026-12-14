"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { INITIAL_FOCUS_SECONDS } from "../data/landing-data";
import styles from "./landing.module.css";

function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

const TimerContext = createContext<{
  secondsLeft: number;
  isRunning: boolean;
  handleToggleTimer: () => void;
} | null>(null);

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

  return (
    <TimerContext.Provider value={{ secondsLeft, isRunning, handleToggleTimer }}>
      {children}
    </TimerContext.Provider>
  );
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

  const { secondsLeft, isRunning, handleToggleTimer } = timer;

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--l-dark-line)] pt-5">
      <span
        aria-label="Tempo restante de foco"
        className={`${styles.mono} text-3xl font-semibold tracking-tight text-[var(--l-focus)] sm:text-4xl`}
      >
        {formatTimer(secondsLeft)}
      </span>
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
  );
}
