"use client";

import { useState } from "react";
import type { AgendaTask } from "@/shared/types/domain";
import type { BoardColumnIndex, BoardSummary } from "../model/AgendaTypes";

interface BoardProps {
  board: BoardSummary;
  onMoveTask: (task: AgendaTask, targetColumn: BoardColumnIndex) => void;
}

export function Board({ board, onMoveTask }: BoardProps) {
  const [open, setOpen] = useState(false);

  return (
    <details
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="rounded-xl border border-[var(--surface-dark-border)] p-4"
    >
      <summary className="cursor-pointer text-sm font-medium">
        Kanban da semana · {board.totalCompleted}/{board.tasks.length} concluídas
      </summary>
      <p className="my-3 text-xs">
        Semana de {board.startFormatted} · {board.completionPercentage}% concluído
      </p>
      {open && (
        <div className="grid gap-4 md:grid-cols-3">
          {board.columns.map((column) => (
            <section key={column.label} className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold">
                {column.label} · {column.tasks.length}
              </h3>
              {column.tasks.map((task) => (
                <div
                  key={task.id}
                  className="grid gap-2 rounded-lg bg-[var(--surface-dark-card)] p-3 text-sm"
                >
                  <span className="text-xs text-[var(--text-dark-secondary)]">
                    {task.date.slice(8)}/{task.date.slice(5, 7)} · {task.time}
                    {task.urgent && " · Urgente"}
                  </span>
                  <span className="break-words">{task.title}</span>
                  <select
                    aria-label={"Etapa de " + task.title}
                    value={column.index}
                    className="min-h-11 w-full rounded-lg bg-[var(--surface-dark-elevated)] px-2"
                    onChange={(e) =>
                      onMoveTask(
                        task,
                        Number(e.target.value) as BoardColumnIndex,
                      )
                    }
                  >
                    {board.columns.map((opt) => (
                      <option key={opt.label} value={opt.index}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </details>
  );
}
