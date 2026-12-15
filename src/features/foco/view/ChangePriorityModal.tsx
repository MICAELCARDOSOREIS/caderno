"use client";

import React, { useEffect, useState } from "react";
import { Button, GoalLinkSelect, Modal } from "@/shared/ui";
import { useFocoViewModel } from "../viewmodel/useFocoViewModel";

interface ChangePriorityModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePriorityModal({
  open,
  onClose,
}: ChangePriorityModalProps) {
  const [
    { priorityTitle, priorityDescription, goalId: currentGoalId, tasks, goals, priorityError },
    { savePriority, clearPriorityError },
  ] = useFocoViewModel();

  const [title, setTitle] = useState(priorityTitle);
  const [description, setDescription] = useState(priorityDescription);
  const [goalId, setGoalId] = useState(currentGoalId ?? "");

  useEffect(() => {
    if (open) {
      setTitle(priorityTitle);
      setDescription(priorityDescription);
      setGoalId(currentGoalId ?? "");
      clearPriorityError();
    }
  }, [
    open,
    priorityTitle,
    priorityDescription,
    currentGoalId,
    clearPriorityError,
  ]);

  const handleSelectTask = (
    taskTitle: string,
    taskSubtitle: string,
    taskGoalId?: string,
  ) => {
    setTitle(taskTitle);
    setDescription(taskSubtitle);
    if (taskGoalId) setGoalId(taskGoalId);
    clearPriorityError();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = savePriority({
      title,
      description,
      goalId: goalId || undefined,
    });
    if (saved) {
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Trocar prioridade"
      subtitle="Escolha uma tarefa da agenda ou defina manualmente a prioridade única de hoje."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {tasks.length > 0 ? (
          <div>
            <span className="block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Sugestões da agenda
            </span>
            <div className="mt-2 flex max-h-36 flex-col gap-1.5 overflow-y-auto">
              {tasks.map((task) => {
                const selected = title.trim() === task.title;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() =>
                      handleSelectTask(task.title, task.subtitle, task.goalId)
                    }
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? "border-[var(--role-focus)] bg-[var(--role-focus-bg)] text-[var(--text-dark-primary)]"
                        : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:border-[var(--text-dark-muted)] hover:text-[var(--text-dark-primary)]"
                    }`}
                  >
                    <span className="truncate font-medium">{task.title}</span>
                    <span className="ml-2 shrink-0 tabular-nums text-[var(--text-dark-muted)]">
                      {task.time}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="focus-priority-title"
            className="block text-sm font-medium text-[var(--text-dark-primary)]"
          >
            Título da prioridade
          </label>
          <input
            id="focus-priority-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (priorityError) clearPriorityError();
            }}
            placeholder="Ex.: Revisar proposta de arquitetura"
            className="mt-2 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-[var(--role-focus)] focus:outline-none"
          />
          {priorityError ? (
            <p role="alert" className="mt-1.5 text-xs text-[var(--role-urgent)]">
              {priorityError}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="focus-priority-description"
            className="block text-sm font-medium text-[var(--text-dark-primary)]"
          >
            Descrição
          </label>
          <textarea
            id="focus-priority-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descreva o que precisa ficar pronto neste bloco."
            className="mt-2 w-full resize-none rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-[var(--role-focus)] focus:outline-none"
          />
        </div>

        <GoalLinkSelect
          id="focus-goal"
          goals={goals}
          value={goalId}
          onChange={setGoalId}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="focus" type="submit">
            Salvar prioridade
          </Button>
        </div>
      </form>
    </Modal>
  );
}
