"use client";

import { useCallback, useEffect, useState } from "react";

export type FocusTimerStatus = "idle" | "running" | "paused" | "completed";

export function formatTimerSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function useFocusTimer(durationMinutes = 25) {
  const totalSeconds = durationMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [status, setStatus] = useState<FocusTimerStatus>("idle");

  useEffect(() => {
    if (status !== "running") return;

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setStatus("completed");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [status]);

  const start = useCallback(() => {
    setSecondsLeft((prev) => (prev === 0 ? totalSeconds : prev));
    setStatus("running");
  }, [totalSeconds]);

  const pause = useCallback(() => {
    setStatus((prev) => (prev === "running" ? "paused" : prev));
  }, []);

  const resume = useCallback(() => {
    setStatus((prev) => (prev === "paused" ? "running" : prev));
  }, []);

  const reset = useCallback(() => {
    setStatus("idle");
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
