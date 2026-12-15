"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import s from "../board.module.css";

const PRESETS = [5, 15, 25] as const;

function formatClock(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

type Props = {
  onClose: () => void;
};

export function BoardTimer({ onClose }: Props) {
  const [minutes, setMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  function selectPreset(mins: number) {
    setRunning(false);
    setMinutes(mins);
    setSecondsLeft(mins * 60);
  }

  function reset() {
    setRunning(false);
    setSecondsLeft(minutes * 60);
  }

  const finished = secondsLeft === 0;

  return (
    <aside
      className={s.timerWidget}
      data-running={running}
      role="region"
      aria-label="Timer da grade"
    >
      <div className={s.timerHead}>
        <Timer size={14} aria-hidden="true" className={s.timerIcon} />
        <span>Foco na grade</span>
        <button type="button" aria-label="Fechar timer da grade" onClick={onClose}>
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className={s.timerClock} aria-label="Tempo restante na grade">
        {formatClock(secondsLeft)}
      </div>

      {finished && (
        <p className={s.timerDone} role="status">
          Bloco concluído!
        </p>
      )}

      <div className={s.timerPresets} role="group" aria-label="Duração do timer">
        {PRESETS.map((mins) => (
          <button
            key={mins}
            type="button"
            aria-pressed={minutes === mins}
            onClick={() => selectPreset(mins)}
          >
            {mins} min
          </button>
        ))}
      </div>

      <div className={s.timerActions}>
        <button
          type="button"
          className={s.timerPrimary}
          aria-label={running ? "Pausar timer da grade" : "Iniciar timer da grade"}
          onClick={() => {
            if (secondsLeft === 0) setSecondsLeft(minutes * 60);
            setRunning((prev) => !prev);
          }}
        >
          {running ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          {running ? "Pausar" : "Iniciar"}
        </button>
        <button
          type="button"
          aria-label="Reiniciar timer da grade"
          title="Reiniciar"
          onClick={reset}
        >
          <RotateCcw size={14} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
