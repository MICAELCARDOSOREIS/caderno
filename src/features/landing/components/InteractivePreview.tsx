"use client";

import { useState } from "react";
import {
  BookOpen,
  Calendar,
  Check,
  Clock,
  Droplets,
  FolderKanban,
  Home,
  Sparkles,
  Target,
} from "lucide-react";
import { PreviewProvider, useOptionalPreview, usePreview } from "./PreviewState";
import type { PreviewFilter } from "../types";
import { FocusTimer } from "./FocusTimer";
import { Today } from "./Today";
import styles from "./landing.module.css";

const SIDEBAR_ITEMS = [
  { label: "Hoje", icon: Home, active: true },
  { label: "Agenda", icon: Calendar, active: false },
  { label: "Foco", icon: Clock, active: false },
  { label: "Hábitos", icon: Target, active: false },
  { label: "Biblioteca", icon: FolderKanban, active: false },
  { label: "Chat IA", icon: Sparkles, active: false },
] as const;

export function InteractivePreview() {
  const items = useOptionalPreview();
  return items ? (
    <PreviewContent />
  ) : (
    <PreviewProvider>
      <PreviewContent />
    </PreviewProvider>
  );
}

function PreviewContent() {
  const [filter, setFilter] = useState<PreviewFilter>("tudo");
  const { habits, agenda, handleToggleHabit, handleToggleAgenda } = usePreview();

  const visibleAgenda =
    filter === "tudo" ? agenda : agenda.filter((item) => item.category === filter);

  const completedHabits = habits.filter((h) => h.completed).length;
  const habitPercent = habits.length ? Math.round((completedHabits / habits.length) * 100) : 0;
  const completedCount = visibleAgenda.filter((item) => item.completed).length;

  return (
    <div className={`app-frame ${styles.appFrame}`}>
      {/* Barra superior real da janela */}
      <div className={styles.appChrome}>
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold tracking-tight text-[#F5F5F3]">Caderno.</span>
          <span aria-hidden="true" className="text-[#4A4A46]">
            /
          </span>
          <span className="text-[#A6A6A2]">Hoje</span>
        </div>

        <div className={`${styles.mono} flex items-center gap-3 text-xs text-[#A6A6A2]`}>
          <Today />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Sidebar decorativa espelhando a navegação real do app */}
        <aside
          aria-hidden="true"
          className="hidden border-r border-[var(--l-dark-line)] bg-[#161616] p-4 lg:col-span-2 lg:flex lg:flex-col lg:justify-between"
        >
          <ul className="space-y-1 text-sm">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 ${
                    item.active
                      ? "bg-[#222220] font-medium text-[#F5F5F3]"
                      : "text-[#9A9A96]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-[var(--l-dark-line)] pt-3 text-xs text-[#8E8E8A]">
            <p className={styles.mono}>Exportação</p>
            <p className="mt-0.5 text-[#B5B5B0]">JSON · Markdown</p>
          </div>
        </aside>

        {/* Coluna central: Foco do Dia + Hábitos */}
        <div className="flex flex-col justify-between bg-[var(--l-dark-bg)] p-4 sm:p-8 lg:col-span-5 lg:border-r lg:border-[var(--l-dark-line)]">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-[var(--l-focus)]">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--l-focus)]" />
                Foco do Dia
              </span>
              <span className={`${styles.mono} text-[#A6A6A2]`}>Bloco de 25 min</span>
            </div>

            <h3 className="mt-4 text-xl font-medium tracking-[-0.02em] text-[#F5F5F3]">
              Revisar proposta de arquitetura
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#A6A6A2]">
              Finalizar escopo e cronograma antes da reunião das 11:00.
            </p>

            <FocusTimer />
          </div>

          <div className="mt-8 border-t border-[var(--l-dark-line)] pt-6">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-[#A6A6A2]">Hábitos de hoje</span>
              <span className={`${styles.mono} text-xs text-[var(--l-habit)]`}>
                {completedHabits}/{habits.length} · {habitPercent}%
              </span>
            </div>

            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#242422]" aria-hidden="true">
              <div
                className="h-full rounded-full bg-[var(--l-habit)] transition-[width] duration-200 ease-out"
                style={{ width: `${habitPercent}%` }}
              />
            </div>

            <div
              role="group"
              aria-label="Hábitos da prévia"
              className="mt-4 flex flex-wrap items-center gap-2.5"
            >
              {habits.map((habit) => {
                const Icon = habit.id === "habit-water" ? Droplets : BookOpen;
                return (
                  <button
                    key={habit.id}
                    type="button"
                    aria-pressed={habit.completed}
                    onClick={() => handleToggleHabit(habit.id)}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                      habit.completed
                        ? "border-[var(--l-habit)]/60 bg-[var(--l-habit-bg)] text-[var(--l-habit)]"
                        : "border-[var(--l-dark-line)] bg-[var(--l-dark-surface)] text-[#D6D6D2] hover:border-[#4A4A46] hover:text-[#F5F5F3]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{habit.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Coluna direita: Pauta do dia (Agenda) */}
        <div className="flex flex-col bg-[var(--l-dark-surface)] p-4 sm:p-8 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--l-dark-line)] pb-4">
            <div>
              <p className="text-sm font-medium text-[#F5F5F3]">Pauta do dia</p>
              <p className={`${styles.mono} mt-0.5 text-xs text-[#A6A6A2]`}>
                {completedCount} de {visibleAgenda.length} concluídos
              </p>
            </div>

            <div
              role="group"
              aria-label="Filtrar compromissos da prévia"
              className="flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-[var(--l-dark-bg)] p-1"
            >
              {(
                [
                  { id: "tudo", label: "Tudo", dot: null },
                  { id: "trabalho", label: "Trabalho", dot: "#5B8DEF" },
                  { id: "pessoal", label: "Pessoal", dot: "#9B7EDE" },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(tab.id)}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
                      active
                        ? "bg-[#F5F5F3] text-[#111111]"
                        : "text-[#A6A6A2] hover:text-[#F5F5F3]"
                    }`}
                  >
                    {tab.dot && (
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: tab.dot }}
                      />
                    )}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <ul className="divide-y divide-[var(--l-dark-line)]">
            {visibleAgenda.map((item) => {
              const isWork = item.category === "trabalho";
              const roleColor = item.completed
                ? "var(--l-done)"
                : isWork
                  ? "var(--l-work)"
                  : "var(--l-personal)";

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleToggleAgenda(item.id)}
                    aria-pressed={item.completed}
                    className="group flex w-full cursor-pointer items-center gap-4 py-4 text-left transition-colors hover:bg-white/[0.025] sm:px-2"
                  >
                    <span
                      className={`${styles.mono} w-12 shrink-0 text-sm font-medium`}
                      style={{ color: roleColor }}
                    >
                      {item.time}
                    </span>

                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
                        item.completed
                          ? "bg-[#F5F5F3] text-[#111111]"
                          : "border border-[#4C4C48] bg-transparent group-hover:border-[#F5F5F3]"
                      }`}
                    >
                      {item.completed ? (
                        <Check className="h-3 w-3 stroke-[2.75]" />
                      ) : (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: roleColor }}
                        />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          item.completed
                            ? "text-[var(--l-done)] line-through"
                            : "text-[#F5F5F3]"
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs" style={{ color: roleColor }}>
                        {item.completed
                          ? `Concluída · ${isWork ? "Trabalho" : "Pessoal"}`
                          : item.subtitle}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="mt-auto border-t border-[var(--l-dark-line)] pt-4 text-xs text-[#A6A6A2]">
            Clique em um compromisso para concluir ou filtre por Trabalho e Pessoal.
          </p>
        </div>
      </div>
    </div>
  );
}
