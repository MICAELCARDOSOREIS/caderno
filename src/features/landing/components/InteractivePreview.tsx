"use client";

import { useEffect, useState } from "react";
import { Check, Circle, Droplets, Pause, Play } from "lucide-react";
import {
  INITIAL_FOCUS_SECONDS,
  INITIAL_PREVIEW_AGENDA,
  INITIAL_PREVIEW_HABITS,
} from "../data/landing-data";
import type { PreviewAgendaItem, PreviewFilter, PreviewHabit } from "../types";

function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function InteractivePreview() {
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_FOCUS_SECONDS);
  const [isRunning, setIsRunning] = useState(false);
  const [filter, setFilter] = useState<PreviewFilter>("tudo");
  const [habits, setHabits] = useState<PreviewHabit[]>(INITIAL_PREVIEW_HABITS);
  const [agenda, setAgenda] = useState<PreviewAgendaItem[]>(
    INITIAL_PREVIEW_AGENDA
  );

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

  const handleToggleHabit = (habitId: string) => {
    setHabits((prev) =>
      prev.map((habit) =>
        habit.id === habitId ? { ...habit, completed: !habit.completed } : habit
      )
    );
  };

  const handleToggleAgenda = (itemId: string) => {
    setAgenda((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const visibleAgenda =
    filter === "tudo"
      ? agenda
      : agenda.filter((item) => item.category === filter);

  return (
    <div className="mt-8 rounded-2xl border border-[#E4E4E2] bg-[#F6F6F5] p-4 sm:p-6">
      {/* Card Foco do Dia (Âmbar) */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#EBDCCB] bg-[#FAF6F0] p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#C86820]">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#E89B54]"
            />
            <span>Foco do Dia</span>
          </div>
          <h3 className="text-[15px] font-semibold text-[#111111]">
            Revisar proposta de arquitetura
          </h3>
          <p className="text-[12px] text-[#5C5C5A]">
            Finalizar escopo e cronograma antes da reunião das 11:00.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <span
            aria-label="Tempo restante de foco"
            className="tabular-nums rounded-md bg-[#F5E6D6] px-3 py-1.5 text-[13px] font-semibold text-[#B45916]"
          >
            {formatTimer(secondsLeft)}
          </span>
          <button
            type="button"
            onClick={handleToggleTimer}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#C8641F] px-3.5 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#B25416] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8641F]"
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
      </div>

      {/* Filtros da Agenda e Chips de Hábitos */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filtrar compromissos da prévia"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={filter === "tudo"}
            onClick={() => setFilter("tudo")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
              filter === "tudo"
                ? "bg-[#111111] text-white"
                : "border border-[#E4E4E2] bg-white text-[#5C5C5A] hover:border-[#C8C8C5]"
            }`}
          >
            Tudo
          </button>

          <button
            type="button"
            aria-pressed={filter === "trabalho"}
            onClick={() => setFilter("trabalho")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B8DEF] ${
              filter === "trabalho"
                ? "bg-[#111111] text-white"
                : "border border-[#E4E4E2] bg-white text-[#5C5C5A] hover:border-[#C8C8C5]"
            }`}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#5B8DEF]"
            />
            <span>Trabalho</span>
          </button>

          <button
            type="button"
            aria-pressed={filter === "pessoal"}
            onClick={() => setFilter("pessoal")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9B7EDE] ${
              filter === "pessoal"
                ? "bg-[#111111] text-white"
                : "border border-[#E4E4E2] bg-white text-[#5C5C5A] hover:border-[#C8C8C5]"
            }`}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#9B7EDE]"
            />
            <span>Pessoal</span>
          </button>
        </div>

        {/* Chips de Hábitos (Celeste) */}
        <div
          role="group"
          aria-label="Hábitos da prévia"
          className="flex flex-wrap items-center gap-2"
        >
          {habits.map((habit) => (
            <button
              key={habit.id}
              type="button"
              aria-pressed={habit.completed}
              onClick={() => handleToggleHabit(habit.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#67B7DC] ${
                habit.completed
                  ? "border-[#67B7DC] bg-[#EBF6FB] text-[#1E6E93]"
                  : "border-[#E4E4E2] bg-white text-[#5C5C5A] hover:border-[#C8C8C5]"
              }`}
            >
              {habit.id === "habit-water" ? (
                <Droplets
                  className={`h-3.5 w-3.5 ${
                    habit.completed ? "text-[#2D85AE]" : "text-[#7A7A78]"
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className={`h-3.5 w-3.5 ${
                    habit.completed ? "text-[#2D85AE]" : "text-[#7A7A78]"
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{habit.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Compromissos */}
      <ul className="mt-4 divide-y divide-[#E4E4E2] overflow-hidden rounded-xl border border-[#E4E4E2] bg-white">
        {visibleAgenda.map((item) => {
          const isWork = item.category === "trabalho";
          const roleTextColor = item.completed
            ? "text-[#7A7A78]"
            : isWork
              ? "text-[#3B6FD4]"
              : "text-[#7C5CC4]";
          const dotColor = item.completed
            ? "bg-[#7A7A78]"
            : isWork
              ? "bg-[#5B8DEF]"
              : "bg-[#9B7EDE]";

          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleToggleAgenda(item.id)}
                aria-pressed={item.completed}
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[#FAFAF9] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111]"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                      item.completed
                        ? "bg-[#111111] text-white"
                        : "border border-[#D4D4D0] bg-white"
                    }`}
                  >
                    {item.completed ? (
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    ) : (
                      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                    )}
                  </span>

                  <div>
                    <p
                      className={`text-[13px] font-medium ${
                        item.completed
                          ? "text-[#7A7A78] line-through"
                          : "text-[#111111]"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className={`text-[11px] ${roleTextColor}`}>
                      {item.completed && item.id !== "agenda-1"
                        ? `Concluída • ${item.category === "trabalho" ? "Trabalho" : "Pessoal"}`
                        : item.subtitle}
                    </p>
                  </div>
                </div>

                <span
                  className={`tabular-nums text-[12px] font-medium ${
                    item.completed
                      ? "text-[#7A7A78]"
                      : isWork
                        ? "text-[#3B6FD4]"
                        : "text-[#7C5CC4]"
                  }`}
                >
                  {item.time}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
