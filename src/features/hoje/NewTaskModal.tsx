"use client";

import React, { useState } from "react";
import { Button, GoalLinkSelect, Modal, SpaceLinkSelect } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import type { TaskCategory, TaskRecurrence } from "@/shared/types/domain";

interface NewTaskModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
}

export function NewTaskModal({
  open,
  onClose,
  defaultDate = getTodayISO(),
}: NewTaskModalProps) {
  const { state, addTask } = useCaderno();
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [category, setCategory] = useState<TaskCategory>("work");
  const [time, setTime] = useState("16:00");
  const [recurrence, setRecurrence] = useState<TaskRecurrence>("none");
  const [urgent, setUrgent] = useState(false);
  const [goalId, setGoalId] = useState("");
  const [spaceId, setSpaceId] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Informe um título para a tarefa.");
      return;
    }

    addTask({
      title: trimmed,
      subtitle: subtitle.trim() || (category === "work" ? "Trabalho" : "Pessoal"),
      category,
      date: defaultDate,
      time: time || "09:00",
      recurrence,
      urgent,
      ...(goalId ? { goalId } : {}),
      ...(spaceId ? { spaceId } : {}),
    });

    setTitle("");
    setSubtitle("");
    setCategory("work");
    setTime("16:00");
    setRecurrence("none");
    setUrgent(false);
    setGoalId("");
    setSpaceId("");
    setError("");
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova tarefa"
      subtitle="Adicione um compromisso à sua agenda de hoje."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label
            htmlFor="new-task-title"
            className="mb-1.5 block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Título
          </label>
          <input
            id="new-task-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError("");
            }}
            placeholder="Ex.: Revisar proposta de arquitetura"
            className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white focus:outline-none"
          />
          {error ? (
            <p className="mt-1.5 text-xs text-[var(--role-urgent)]" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="new-task-subtitle"
            className="mb-1.5 block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Descrição ou local
          </label>
          <input
            id="new-task-subtitle"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Ex.: Sala 2 ou Planilha Q4"
            className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-dark-secondary)]">
              Categoria
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCategory("work")}
                aria-pressed={category === "work"}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  category === "work"
                    ? "border-[var(--role-work)] bg-[var(--role-work-bg)] text-[var(--role-work)]"
                    : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
                }`}
              >
                Trabalho
              </button>
              <button
                type="button"
                onClick={() => setCategory("personal")}
                aria-pressed={category === "personal"}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  category === "personal"
                    ? "border-[var(--role-personal)] bg-[var(--role-personal-bg)] text-[var(--role-personal)]"
                    : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
                }`}
              >
                Pessoal
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-task-time"
              className="mb-1.5 block text-xs font-medium text-[var(--text-dark-secondary)]"
            >
              Horário
            </label>
            <input
              id="new-task-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2 text-sm text-[var(--text-dark-primary)] tabular-nums focus:border-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="new-task-recurrence"
            className="mb-1.5 block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Repetição
          </label>
          <select
            id="new-task-recurrence"
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
            className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2 text-sm text-[var(--text-dark-primary)] focus:border-white focus:outline-none"
          >
            <option value="none">Não repetir</option>
            <option value="daily">Diária</option>
            <option value="weekly">Semanal</option>
          </select>
        </div>

        <GoalLinkSelect
          id="new-task-goal"
          goals={state.goals}
          value={goalId}
          onChange={setGoalId}
        />

        <SpaceLinkSelect
          id="new-task-space"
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

        <div className="mt-2 flex items-center justify-end gap-2">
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
