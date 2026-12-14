"use client";

import { Monthly } from "./Monthly";
import Link from "next/link";
import React, { useMemo, useState } from "react";
import { AppShell } from "@/features/shell";
import { Button } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { AgendaSummaryCard } from "./AgendaSummaryCard";
import { FocusQuickCard } from "./FocusQuickCard";
import { HabitsQuickCard } from "./HabitsQuickCard";
import { NewTaskModal } from "./NewTaskModal";
import { QuickAccessSection } from "./QuickAccessSection";
import { DailyWrapUpCard } from "./DailyWrapUpCard";
import { WeeklyReviewCard } from "./WeeklyReviewCard";
import { useFocusTimer } from "@/shared/lib/focus-clock";
import { Panel } from "./Panel";
import { Plan } from "./Plan";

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
  const { status } = useFocusTimer();
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const hour = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const today = getTodayISO();
  const todayTasks = useMemo(
    () => state.tasks.filter((task) => task.date === today),
    [state.tasks, today]
  );

  const overlineDate = useMemo(
    () => formatOverlineDate(today),
    [today]
  );

  return (
    <AppShell
      breadcrumb="Hoje"
      primaryAction={
        <Button
          variant="primary"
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
          <h1 className="mt-2 wrap-anywhere text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)] md:text-4xl">
            {greeting}, {state.user.name}.
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            {todayTasks.length ? `${todayTasks.filter(task => !task.completed).length} de ${todayTasks.length} tarefas pendentes hoje.` : "Sua agenda está livre. Escolha uma prioridade para começar."}
          </p>
        </header>
        <Panel key={state.user.email} sections={[
        <Plan key="plan" />,

        <div key="routine" className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <AgendaSummaryCard tasks={todayTasks} onToggleTask={toggleTask} />
          </div>

          <div className={`flex min-w-0 flex-col gap-4 sm:gap-6 lg:col-span-5 ${status === "running" || status === "paused" ? "max-lg:order-first" : ""}`}>
            <FocusQuickCard focus={state.focus} />
            {state.library.filter(item => !item.archived && !item.trashed && (item.reading === "Lendo" || item.reading === "Quero ler")).slice(0, 3).map(item => (
              <Link key={item.id} className="rounded-xl border border-[var(--surface-dark-border)] p-4 text-sm" href={`/biblioteca?item=${encodeURIComponent(item.id)}`}>
                {item.reading === "Lendo" ? "Continuar lendo" : "Começar leitura"} · {item.title}
              </Link>
            ))}
            <HabitsQuickCard
              habits={state.habits}
              onToggleHabit={toggleHabit}
            />
          </div>
        </div>,
        <QuickAccessSection key="quick" />,
        <DailyWrapUpCard key="wrap" />,
        <details key="review">
          <summary className="cursor-pointer py-3 text-sm font-medium">Revisão dos últimos 7 dias</summary>
          <WeeklyReviewCard />
        </details>,
        <Monthly key="monthly" />
        ]} />
      </div>

      <NewTaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
      />
    </AppShell>
  );
}
