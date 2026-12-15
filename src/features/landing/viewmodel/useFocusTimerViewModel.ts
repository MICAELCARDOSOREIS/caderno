"use client";

import { useCallback, useEffect, useState } from "react";
import { INITIAL_FOCUS_SECONDS } from "../model/landingData";
import {
  calculateFocusProgress,
  formatFocusTimer,
} from "../usecase/previewUseCases";

export interface FocusTimerViewModel {
  secondsLeft: number;
  formattedTime: string;
  isRunning: boolean;
  hasElapsed: boolean;
  progressPercent: number;
  handleToggleTimer: () => void;
  handleResetTimer: () => void;
}

/**
 * ViewModel do cronômetro de foco da prévia interativa.
 * Gerencia contagem regressiva, pausa e reinício sem expor detalhes de cálculo na View.
 */
export function useFocusTimerViewModel(
  initialSeconds: number = INITIAL_FOCUS_SECONDS,
): FocusTimerViewModel {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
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

  const handleToggleTimer = useCallback(() => {
    if (secondsLeft === 0) {
      setSecondsLeft(initialSeconds);
    }
    setIsRunning((prev) => !prev);
  }, [initialSeconds, secondsLeft]);

  const handleResetTimer = useCallback(() => {
    setIsRunning(false);
    setSecondsLeft(initialSeconds);
  }, [initialSeconds]);

  const progressPercent = calculateFocusProgress(secondsLeft, initialSeconds);

  return {
    secondsLeft,
    formattedTime: formatFocusTimer(secondsLeft),
    isRunning,
    hasElapsed: secondsLeft < initialSeconds,
    progressPercent,
    handleToggleTimer,
    handleResetTimer,
  };
}
