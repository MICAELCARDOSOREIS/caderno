"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type FocusTimerStatus = "idle" | "running" | "paused" | "completed";

export function formatTimerSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function useClock(durationMinutes: number) {
  const totalSeconds = durationMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [paused, setPaused] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const status: FocusTimerStatus = secondsLeft === 0 ? "completed"
    : deadline !== null ? "running" : paused ? "paused" : "idle";

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (!remaining) setDeadline(null);
    };
    const interval = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  const start = () => {
    const remaining = secondsLeft || totalSeconds;
    setSecondsLeft(remaining);
    setDeadline(Date.now() + remaining * 1000);
  };
  const pause = () => {
    setPaused(true);
    if (deadline !== null) setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    setDeadline(null);
  };
  const resume = start;
  const reset = useCallback(() => {
    setPaused(false);
    setDeadline(null);
    setSecondsLeft(totalSeconds);
  }, [totalSeconds]);

  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, secondsLeft / totalSeconds)) : 0;

  return {
    secondsLeft,
    totalSeconds,
    formattedTime: formatTimerSeconds(secondsLeft),
    status,
    progress,
    start,
    pause,
    resume,
    reset,
  };
}


const TimerContext = createContext<ReturnType<typeof useClock> | null>(null);

export function FocusClock({ minutes, children }: { minutes: number; children: React.ReactNode }) {
  const clock = useClock(minutes);
  return <TimerContext.Provider value={clock}>{children}</TimerContext.Provider>;
}

export function useFocusTimer() {
  const clock = useContext(TimerContext);
  if (!clock) throw new Error("Cronômetro fora do Caderno.");
  return clock;
}
