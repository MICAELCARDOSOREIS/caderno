"use client";

import React, { useState } from "react";
import { Button, GoalLinkSelect, Modal } from "@/shared/ui";
import type { GoalItem } from "@/shared/types/domain";
import type { CreateHabitInput, HabitFrequency } from "../model/HabitTypes";

interface NewHabitModalProps {
  open: boolean;
  onClose: () => void;
  goals: GoalItem[];
  formError: string | null;
  onCreate: (input: CreateHabitInput) => boolean;
  onClearFormError: () => void;
}

const FREQUENCY_OPTIONS: HabitFrequency[] = ["Diário", "Semanal"];

export function NewHabitModal({
  open,
  onClose,
  goals,
  formError,
  onCreate,
  onClearFormError,
}: NewHabitModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<HabitFrequency>("Diário");
  const [goalId, setGoalId] = useState("");

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setFrequency("Diário");
    setGoalId("");
    onClearFormError();
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = onCreate({
      title,
      description,
      frequency,
      ...(goalId ? { goalId } : {}),
    });
    if (!created) return;

    handleClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Novo hábito"
      subtitle="Crie uma pequena meta para acompanhar na sua rotina."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="habit-title"
            className="block text-sm font-medium text-[var(--text-dark-primary)]"
          >
            Título do hábito
          </label>
          <input
            id="habit-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (formError) onClearFormError();
            }}
            placeholder="Ex.: Meditar 10 min"
            required
            className="mt-2 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white focus:outline-none"
          />
          {formError ? (
            <p role="alert" className="mt-1.5 text-xs text-[var(--role-urgent)]">
              {formError}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="habit-description"
            className="block text-sm font-medium text-[var(--text-dark-primary)]"
          >
            Descrição
          </label>
          <input
            id="habit-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Reservar 10 minutos em silêncio."
            className="mt-2 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white focus:outline-none"
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-[var(--text-dark-primary)]">
            Frequência
          </span>
          <div
            role="radiogroup"
            aria-label="Frequência do hábito"
            className="mt-2 grid grid-cols-2 gap-2"
          >
            {FREQUENCY_OPTIONS.map((option) => {
              const selected = frequency === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setFrequency(option)}
                  className={`rounded-xl border py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    selected
                      ? "border-[var(--role-habit)] bg-[var(--role-habit-bg)] text-[var(--role-habit)]"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        <GoalLinkSelect
          id="habit-goal"
          goals={goals}
          value={goalId}
          onChange={setGoalId}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={handleClose}>
            Cancelar
          </Button>
          <Button variant="habit" type="submit">
            Criar hábito
          </Button>
        </div>
      </form>
    </Modal>
  );
}
