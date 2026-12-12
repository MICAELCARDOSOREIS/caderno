"use client";

import React, { useState } from "react";
import { Button, Modal, SpaceLinkSelect } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { GoalItem } from "@/shared/types/domain";
import { GOAL_CATEGORY_OPTIONS } from "../constants";

interface NewGoalModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: Omit<GoalItem, "id">) => void;
}

export function NewGoalModal({ open, onClose, onCreate }: NewGoalModalProps) {
  const { state } = useCaderno();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [target, setTarget] = useState("4");
  const [unitLabel, setUnitLabel] = useState("etapas");
  const [spaceId, setSpaceId] = useState("");
  const [error, setError] = useState("");

  const selectedCategory = GOAL_CATEGORY_OPTIONS[categoryIndex] ?? GOAL_CATEGORY_OPTIONS[0];

  const handleCategoryChange = (index: number) => {
    setCategoryIndex(index);
    const nextOption = GOAL_CATEGORY_OPTIONS[index];
    if (nextOption) {
      setUnitLabel(nextOption.defaultUnit);
    }
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setCategoryIndex(0);
    setTarget("4");
    setUnitLabel("etapas");
    setSpaceId("");
    setError("");
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Informe um título para a meta.");
      return;
    }

    const parsedTarget = Math.max(1, Math.min(50, Number.parseInt(target, 10) || 1));

    onCreate({
      title: trimmedTitle,
      description: description.trim(),
      badgeLabel: selectedCategory.badgeLabel,
      role: selectedCategory.role,
      current: 0,
      target: parsedTarget,
      unitLabel: unitLabel.trim() || selectedCategory.defaultUnit,
      ...(spaceId ? { spaceId } : {}),
    });

    resetForm();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Nova meta"
      subtitle="Defina um objetivo e acompanhe o avanço por etapas."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="goal-title"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Título da meta
          </label>
          <input
            id="goal-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError("");
            }}
            placeholder="Ex.: Finalizar módulo de relatórios"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
          {error ? (
            <p role="alert" className="mt-1.5 text-xs text-[var(--role-urgent)]">
              {error}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="goal-description"
            className="block text-xs font-medium text-[var(--text-dark-secondary)]"
          >
            Descrição
          </label>
          <input
            id="goal-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Dividir em entregas semanais"
            className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-[var(--text-dark-secondary)]">
            Categoria
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {GOAL_CATEGORY_OPTIONS.map((option, index) => {
              const active = index === categoryIndex;
              return (
                <button
                  key={option.badgeLabel}
                  type="button"
                  onClick={() => handleCategoryChange(index)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-white bg-[var(--surface-dark-elevated)] text-white"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  {option.badgeLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="goal-target"
              className="block text-xs font-medium text-[var(--text-dark-secondary)]"
            >
              Total de etapas
            </label>
            <input
              id="goal-target"
              type="number"
              min={1}
              max={50}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--text-dark-primary)] focus:border-white/40 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="goal-unit"
              className="block text-xs font-medium text-[var(--text-dark-secondary)]"
            >
              Unidade
            </label>
            <input
              id="goal-unit"
              type="text"
              value={unitLabel}
              onChange={(e) => setUnitLabel(e.target.value)}
              placeholder="etapas"
              className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/40 focus:outline-none"
            />
          </div>
        </div>

        <SpaceLinkSelect
          id="goal-space"
          spaces={state.spaces}
          value={spaceId}
          onChange={setSpaceId}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={handleClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary">
            Criar meta
          </Button>
        </div>
      </form>
    </Modal>
  );
}
