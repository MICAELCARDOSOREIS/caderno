"use client";

import React, { useMemo, useState } from "react";
import { AppShell } from "@/features/shell";
import { Button } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DEFAULT_TODAY_ISO } from "@/shared/lib/seed";
import { AgendaSummaryCard } from "./AgendaSummaryCard";
import { FocusQuickCard } from "./FocusQuickCard";
import { HabitsQuickCard } from "./HabitsQuickCard";
import { NewTaskModal } from "./NewTaskModal";
import { QuickAccessSection } from "./QuickAccessSection";

function formatOverlineDate(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00`);
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return formatted.toUpperCase();
}

export function HojeView() {
  const { state, toggleTask, toggleHabit } = useCaderno();
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const todayTasks = useMemo(
    () => state.tasks.filter((task) => task.date === DEFAULT_TODAY_ISO),
    [state.tasks]
  );

  const overlineDate = useMemo(
    () => formatOverlineDate(DEFAULT_TODAY_ISO),
    []
  );

  return (
    <AppShell
      breadcrumb="Hoje"
      primaryAction={
        <Button
          variant="secondary"
          onClick={() => setTaskModalOpen(true)}
        >
          + Nova tarefa
        </Button>
      }
    >
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
            {overlineDate}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)] md:text-4xl">
            Bom dia, {state.user.name}.
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            Seu foco, sua agenda e seus hábitos de hoje.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <AgendaSummaryCard tasks={todayTasks} onToggleTask={toggleTask} />
          </div>

          <div className="flex flex-col gap-6 lg:col-span-5">
            <FocusQuickCard focus={state.focus} />
            <HabitsQuickCard
              habits={state.habits}
              onToggleHabit={toggleHabit}
            />
          </div>
        </div>

        <QuickAccessSection />
      </div>

      <NewTaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
      />
    </AppShell>
  );
}
