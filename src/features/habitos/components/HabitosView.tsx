"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button, Card, Modal } from "@/shared/ui";
import type { HabitItem } from "@/shared/types/domain";
import { calculateHabitsProgress } from "../utils/progress";
import { HabitProgressCard } from "./HabitProgressCard";
import { HabitCard } from "./HabitCard";
import { NewHabitModal } from "./NewHabitModal";

export function HabitosView() {
  const { state, toggleHabit, updateHabit, deleteHabit } = useCaderno();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editFreq, setEditFreq] = useState<HabitItem["frequency"]>("Diário");

  const startEdit = (habit: HabitItem) => {
    setEditingHabit(habit);
    setEditTitle(habit.title);
    setEditDesc(habit.description);
    setEditFreq(habit.frequency);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHabit || !editTitle.trim()) return;
    updateHabit(editingHabit.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      frequency: editFreq,
    });
    setEditingHabit(null);
  };

  const progress = useMemo(
    () => calculateHabitsProgress(state.habits),
    [state.habits]
  );

  return (
    <AppShell
      breadcrumb="Hábitos"
      primaryAction={
        <Button variant="primary" onClick={() => setModalOpen(true)}>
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

        {state.habits.length > 0 && <HabitProgressCard progress={progress} />}

        {state.habits.length === 0 ? (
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
              onClick={() => setModalOpen(true)}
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
            {state.habits.map((habit) => (
              <HabitCard key={habit.id} habit={habit} onToggle={toggleHabit} onEdit={startEdit} onDelete={deleteHabit} />
            ))}
          </section>
        )}
      </div>

      <NewHabitModal open={modalOpen} onClose={() => setModalOpen(false)} />

      <Modal open={editingHabit !== null} onClose={() => setEditingHabit(null)} title="Editar hábito">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Nome do hábito</span>
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">Descrição</span>
            <input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]" />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
              Frequência
            </span>
            <select
              value={editFreq}
              onChange={(e) => setEditFreq(e.target.value as HabitItem["frequency"])}
              className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5 text-sm text-[var(--text-dark-primary)]"
            >
              <option value="Diário">Diário</option>
              <option value="Semanal">Semanal</option>
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setEditingHabit(null)}>Cancelar</Button>
            <Button type="submit" variant="primary">Salvar alterações</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
