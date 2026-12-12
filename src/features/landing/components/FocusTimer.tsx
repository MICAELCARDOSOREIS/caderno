"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { INITIAL_FOCUS_SECONDS } from "../data/landing-data";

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

export function FocusTimer({ compact = false }: { compact?: boolean }) {
  const timer = useContext(TimerContext);
  if (!timer) return <FocusTimerProvider><FocusTimer compact={compact} /></FocusTimerProvider>;

  const { secondsLeft, isRunning, handleToggleTimer } = timer;
  if (compact) {
    const Icon = isRunning ? Pause : Play;
    return (
      <button
        type="button"
        aria-label={isRunning ? "Pausar foco na abertura" : "Iniciar foco na abertura"}
        onClick={handleToggleTimer}
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 font-mono text-xl text-(--role-focus) transition-colors hover:bg-(--role-focus-bg) sm:text-2xl"
      >
        <Icon size={16} fill="currentColor" aria-hidden="true" />
        {formatTimer(secondsLeft)}
      </button>
    );
  }
  return (
    <div className="flex items-center gap-2.5 self-start sm:self-center">
      <span
        aria-label="Tempo restante de foco"
        className="tabular-nums rounded-md bg-[#F5E6D6] px-3 py-1.5 text-[13px] font-semibold text-[#91430C]"
      >
        {formatTimer(secondsLeft)}
      </span>
      <button
        type="button"
        onClick={handleToggleTimer}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#A94B10] px-3.5 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#B25416] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A94B10]"
      >
        {isRunning ? (
          <>
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pausar</span>
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Iniciar foco</span>
          </>
        )}
      </button>
    </div>
  );
}
