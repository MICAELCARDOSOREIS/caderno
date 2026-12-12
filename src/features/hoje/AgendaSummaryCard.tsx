"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Card, Checkbox } from "@/shared/ui";
import type { AgendaTask, TaskCategory } from "@/shared/types/domain";

type AgendaFilter = "all" | TaskCategory;

interface AgendaSummaryCardProps {
  tasks: AgendaTask[];
  onToggleTask: (taskId: string) => void;
}

const FILTER_OPTIONS: {
  id: AgendaFilter;
  label: string;
  activeClass: string;
  idleClass: string;
}[] = [
  {
    id: "all",
    label: "Tudo",
    activeClass: "bg-[#f5f5f5] text-[#111111] font-medium",
    idleClass:
      "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] hover:text-white",
  },
  {
    id: "work",
    label: "Trabalho",
    activeClass:
      "bg-[var(--role-work-bg)] text-[var(--role-work)] border border-[var(--role-work)]/40 font-medium",
    idleClass:
      "bg-[var(--role-work-bg)]/70 text-[var(--role-work)] hover:bg-[var(--role-work-bg)]",
  },
  {
    id: "personal",
    label: "Pessoal",
    activeClass:
      "bg-[var(--role-personal-bg)] text-[var(--role-personal)] border border-[var(--role-personal)]/40 font-medium",
    idleClass:
      "bg-[var(--role-personal-bg)]/70 text-[var(--role-personal)] hover:bg-[var(--role-personal-bg)]",
  },
];

export function AgendaSummaryCard({
  tasks,
  onToggleTask,
}: AgendaSummaryCardProps) {
  const [filter, setFilter] = useState<AgendaFilter>("all");

  const filteredTasks = useMemo(() => {
    if (filter === "all") return tasks;
    return tasks.filter((task) => task.category === filter);
  }, [tasks, filter]);

  const completedCount = useMemo(
    () => tasks.filter((task) => task.completed).length,
    [tasks]
  );

  const totalCount = tasks.length;

  return (
    <Card className="flex flex-col justify-between p-6">
      <div>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-[-0.01em] text-[var(--text-dark-primary)]">
            Agenda
          </h2>
          <span className="text-xs text-[var(--text-dark-secondary)] tabular-nums">
            {filteredTasks.length}{" "}
            {filteredTasks.length === 1 ? "item" : "itens"}
          </span>
        </div>

        <div
          className="mt-4 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filtrar agenda por categoria"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(option.id)}
                className={`rounded-full px-3.5 py-1 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  active ? option.activeClass : option.idleClass
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between border-b border-[var(--surface-dark-border)] pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-dark-muted)]">
            <span>Compromisso</span>
            <span>Horário</span>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-dark-secondary)]">
              Nenhum compromisso nesta categoria hoje.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--surface-dark-border)]">
              {filteredTasks.map((task) => {
                const isWork = task.category === "work";
                const categoryLabel = isWork ? "Trabalho" : "Pessoal";
                const accentTextClass = task.completed
                  ? "text-[var(--role-done)]"
                  : isWork
                    ? "text-[var(--role-work)]"
                    : "text-[var(--role-personal)]";

                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <Checkbox
                        checked={task.completed}
                        onChange={() => onToggleTask(task.id)}
                        label={`Marcar ${task.title}`}
                      />
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            task.completed
                              ? "line-through text-[var(--role-done)]"
                              : "text-[var(--text-dark-primary)]"
                          }`}
                        >
                          {task.title}
                        </p>
                        <p
                          className={`mt-0.5 truncate text-xs ${
                            task.completed
                              ? "text-[var(--text-dark-muted)]"
                              : accentTextClass
                          }`}
                        >
                          {task.completed
                            ? `Concluída • ${task.subtitle}`
                            : `${categoryLabel} • ${task.subtitle}`}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 text-sm tabular-nums ${accentTextClass}`}
                    >
                      {task.time}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--surface-dark-border)] pt-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-[var(--text-dark-secondary)] tabular-nums">
            {completedCount} de {totalCount}{" "}
            {totalCount === 1 ? "item concluído" : "itens concluídos"}
          </span>
          <div
            className="flex items-center gap-1.5"
            aria-hidden="true"
          >
            {Array.from({ length: Math.max(totalCount, 1) }).map((_, idx) => (
              <span
                key={idx}
                className={`h-1 w-9 rounded-full transition-colors ${
                  idx < completedCount
                    ? "bg-[var(--role-done)]"
                    : "bg-[var(--surface-dark-elevated)]"
                }`}
              />
            ))}
          </div>
        </div>

        <Link
          href="/agenda"
          className="text-xs font-medium text-[var(--text-dark-primary)] transition-colors hover:text-white hover:underline"
        >
          Ver agenda completa →
        </Link>
      </div>
    </Card>
  );
}
