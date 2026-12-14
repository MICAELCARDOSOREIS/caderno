"use client";

import React, { useEffect, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { TaskCategory, TaskRecurrence } from "@/shared/types/domain";
import { Button, GoalLinkSelect, Modal, SpaceLinkSelect } from "@/shared/ui";

interface NewTaskModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
}

export function NewTaskModal({
  open,
  onClose,
  defaultDate,
}: NewTaskModalProps) {
  const { state, addTask } = useCaderno();
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("work");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("10:00");
  const [recurrence, setRecurrence] = useState<TaskRecurrence>("none");
  const [urgent, setUrgent] = useState(false);
  const [goalId, setGoalId] = useState("");
  const [spaceId, setSpaceId] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle("");
      setSubtitle("");
      setCategory("work");
      setDate(defaultDate);
      setTime("10:00");
      setRecurrence("none");
      setUrgent(false);
      setGoalId("");
      setSpaceId("");
      setError(null);
    }
  }, [open, defaultDate]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Informe o título do compromisso.");
      return;
    }
    if (!date) {
      setError("Informe a data do compromisso.");
      return;
    }
    if (!time) {
      setError("Informe o horário do compromisso.");
      return;
    }

    addTask({
      title: trimmedTitle,
      subtitle: subtitle.trim() || (category === "work" ? "Trabalho" : "Pessoal"),
      category,
      date,
      time,
      recurrence,
      urgent,
      ...(goalId ? { goalId } : {}),
      ...(spaceId ? { spaceId } : {}),
    });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova tarefa"
      subtitle="Adicione um compromisso de trabalho ou pessoal à sua agenda."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="agenda-task-title"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Título
          </label>
          <input
            id="agenda-task-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Ex.: Revisar apresentação"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-[var(--text-dark-secondary)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="agenda-task-subtitle"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Subtítulo
          </label>
          <input
            id="agenda-task-subtitle"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Ex.: Sala 3 ou detalhe rápido"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-[var(--text-dark-secondary)] focus:outline-none"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[var(--text-dark-secondary)]">
            Categoria
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCategory("work")}
              aria-pressed={category === "work"}
              className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                category === "work"
                  ? "border-[var(--role-work)]/50 bg-[var(--role-work-bg)] text-[var(--role-work)]"
                  : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
              }`}
            >
              Trabalho
            </button>
            <button
              type="button"
              onClick={() => setCategory("personal")}
              aria-pressed={category === "personal"}
              className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                category === "personal"
                  ? "border-[var(--role-personal)]/50 bg-[var(--role-personal-bg)] text-[var(--role-personal)]"
                  : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
              }`}
            >
              Pessoal
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="agenda-task-date"
              className="block text-xs font-medium text-[var(--text-dark-secondary)]"
            >
              Data
            </label>
            <input
              id="agenda-task-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] tabular-nums focus:border-[var(--text-dark-secondary)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="agenda-task-time"
              className="block text-xs font-medium text-[var(--text-dark-secondary)]"
            >
              Horário
            </label>
            <input
              id="agenda-task-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] tabular-nums focus:border-[var(--text-dark-secondary)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="agenda-task-recurrence"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Repetição
          </label>
          <select
            id="agenda-task-recurrence"
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] focus:border-[var(--text-dark-secondary)] focus:outline-none"
          >
            <option value="none">Não repetir</option>
            <option value="daily">Diária</option>
            <option value="weekly">Semanal</option>
            <option value="monthly">Mensal</option>
          </select>
        </div>

        <GoalLinkSelect
          id="agenda-task-goal"
          goals={state.goals}
          value={goalId}
          onChange={setGoalId}
        />

        <SpaceLinkSelect
          id="agenda-task-space"
          spaces={state.spaces}
          value={spaceId}
          onChange={setSpaceId}
        />

        <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-dark-primary)]">
          <input
            type="checkbox"
            checked={urgent}
            onChange={(e) => setUrgent(e.target.checked)}
            className="size-4 accent-[var(--role-urgent)]"
          />
          <span>Marcar como urgente</span>
        </label>

        {error ? (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Adicionar tarefa
          </Button>
        </div>
      </form>
    </Modal>
  );
}
