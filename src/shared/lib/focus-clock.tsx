"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type FocusTimerStatus = "idle" | "running" | "paused" | "completed";

export function formatTimerSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function useClock(durationMinutes: number, account?: string) {
  const totalSeconds = durationMinutes * 60;
  const key = account ? "caderno:foco:" + account : "";
  const [initial] = useState(() => {
    const idle = { remaining: totalSeconds, end: null as number | null };
    if (!key) return idle;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "null");
      if (saved?.duration !== totalSeconds) return idle;
      const end = saved.end;
      const remaining = end === null ? saved.remaining : Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (end !== null && (!Number.isSafeInteger(end) || end <= 0)) return idle;
      if (!Number.isInteger(remaining) || remaining < 0 || remaining > totalSeconds) return idle;
      return { remaining, end: end as number | null };
    } catch { return idle; }
  });
  const [secondsLeft, setSecondsLeft] = useState(initial.remaining);
  const [paused, setPaused] = useState(initial.end === null && initial.remaining < totalSeconds && initial.remaining > 0);
  const [end, setDeadline] = useState<number | null>(initial.end);
  const deadline = secondsLeft > 0 ? end : null;
  const remaining = deadline === null ? secondsLeft : null;
  useEffect(() => {
    if (!key) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({ duration: totalSeconds, end, remaining }));
    } catch { /* O contador continua em memória se o navegador bloquear o armazenamento. */ }
  }, [end, remaining, key, totalSeconds]);
  const status: FocusTimerStatus = secondsLeft === 0 ? "completed"
    : deadline !== null ? "running" : paused ? "paused" : "idle";

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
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
    if (deadline !== null) {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(left);
      if (!left) return;
    }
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
    completedAt: secondsLeft === 0 ? end : null,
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

export function FocusClock({ minutes, account, children }: { account?: string; minutes: number; children: React.ReactNode }) {
  const clock = useClock(minutes, account);
  return <TimerContext.Provider value={clock}>{children}</TimerContext.Provider>;
}

export function useFocusTimer() {
  const clock = useContext(TimerContext);
  if (!clock) throw new Error("Cronômetro fora do Caderno.");
  return clock;
}
