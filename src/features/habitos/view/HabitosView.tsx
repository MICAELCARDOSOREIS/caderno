"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { AppShell } from "@/features/shell";
import { Button, Card, Modal } from "@/shared/ui";
import type { HabitItem } from "@/shared/types/domain";
import type { HabitFrequency } from "../model/HabitTypes";
import { useHabitosViewModel } from "../viewmodel/useHabitosViewModel";
import { HabitProgressCard } from "./HabitProgressCard";
import { HabitCard } from "./HabitCard";
import { NewHabitModal } from "./NewHabitModal";

export function HabitosView() {
  const [
    {
      habits,
      progress,
      historyByHabitId,
      linkedGoalTitlesByHabitId,
      goals,
      error,
      formError,
    },
    {
      createHabit,
      updateHabit,
      toggleHabit,
      deleteHabit,
      clearFormError,
    },
  ] = useHabitosViewModel();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editFreq, setEditFreq] = useState<HabitFrequency>("Diário");

  const openCreateModal = () => {
    clearFormError();
    setModalOpen(true);
  };

  const startEdit = (habit: HabitItem) => {
    clearFormError();
    setEditingHabit(habit);
    setEditTitle(habit.title);
    setEditDesc(habit.description);
    setEditFreq(habit.frequency);
  };

  const closeEditModal = () => {
    clearFormError();
    setEditingHabit(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHabit) return;

    const updated = updateHabit(editingHabit.id, {
      title: editTitle,
      description: editDesc,
      frequency: editFreq,
    });
    if (updated) {
      setEditingHabit(null);
    }
  };

  return (
    <AppShell
      breadcrumb="Hábitos"
      primaryAction={
        <Button variant="primary" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Novo hábito
        </Button>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-dark-primary)] md:text-4xl">
            Hábitos
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            Acompanhe pequenas metas que fazem parte da sua rotina.
          </p>
        </header>

        {error ? (
          <p role="alert" className="text-sm text-[var(--role-urgent)]">
            {error}
          </p>
        ) : null}

        {habits.length > 0 && <HabitProgressCard progress={progress} />}

        {habits.length === 0 ? (
          <Card className="flex flex-col items-center justify-center p-10 text-center">
            <p className="text-base font-medium text-[var(--text-dark-primary)]">
              Nenhum hábito por aqui ainda
            </p>
            <p className="mt-1 text-sm text-[var(--text-dark-secondary)]">
              Adicione sua primeira meta diária ou semanal para acompanhar sua
              constância.
            </p>
            <Button
              variant="habit"
              className="mt-5"
              onClick={openCreateModal}
            >
              <Plus className="h-4 w-4" />
              Novo hábito
            </Button>
          </Card>
        ) : (
          <section
            aria-label="Lista de hábitos"
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            {habits.map((habit) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                history={historyByHabitId[habit.id]}
                linkedGoalTitle={linkedGoalTitlesByHabitId[habit.id]}
                onToggle={toggleHabit}
                onEdit={startEdit}
                onDelete={deleteHabit}
              />
            ))}
          </section>
        )}
      </div>

      <NewHabitModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        goals={goals}
        formError={modalOpen ? formError : null}
        onCreate={createHabit}
        onClearFormError={clearFormError}
      />

      <Modal
        open={editingHabit !== null}
        onClose={closeEditModal}
        title="Editar hábito"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Nome do hábito
            </span>
            <input
              value={editTitle}
              onChange={(e) => {
                setEditTitle(e.target.value);
                if (formError) clearFormError();
              }}
              required
              className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
            />
          </label>
          {editingHabit !== null && formError ? (
            <p role="alert" className="text-xs text-[var(--role-urgent)]">
              {formError}
            </p>
          ) : null}
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Descrição
            </span>
            <input
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Frequência
            </span>
            <select
              value={editFreq}
              onChange={(e) => setEditFreq(e.target.value as HabitFrequency)}
              className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
            >
              <option value="Diário">Diário</option>
              <option value="Semanal">Semanal</option>
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={closeEditModal}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Salvar alterações
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
