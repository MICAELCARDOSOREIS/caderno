"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button, Card } from "@/shared/ui";
import { calculateHabitsProgress } from "../utils/progress";
import { HabitProgressCard } from "./HabitProgressCard";
import { HabitCard } from "./HabitCard";
import { NewHabitModal } from "./NewHabitModal";

export function HabitosView() {
  const { state, toggleHabit, deleteHabit } = useCaderno();
  const [modalOpen, setModalOpen] = useState(false);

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

        <HabitProgressCard progress={progress} />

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
              <HabitCard key={habit.id} habit={habit} onToggle={toggleHabit} onDelete={deleteHabit} />
            ))}
          </section>
        )}
      </div>

      <NewHabitModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </AppShell>
  );
}
