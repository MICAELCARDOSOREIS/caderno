"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AppShell } from "@/features/shell";
import { Button } from "@/shared/ui";
import { useHojeViewModel } from "../viewmodel/useHojeViewModel";
import { AgendaSummaryCard } from "./AgendaSummaryCard";
import { DailyWrapUpCard } from "./DailyWrapUpCard";
import { FocusQuickCard } from "./FocusQuickCard";
import { HabitsQuickCard } from "./HabitsQuickCard";
import { Monthly } from "./Monthly";
import { NewTaskModal } from "./NewTaskModal";
import { Panel } from "./Panel";
import { Plan } from "./Plan";
import { QuickAccessSection } from "./QuickAccessSection";
import { WeeklyReviewCard } from "./WeeklyReviewCard";

export function HojeView() {
  const [
    {
      userName,
      userEmail,
      greeting,
      overlineDate,
      todayTasks,
      pendingTodayCount,
      focus,
      focusStatus,
      habits,
      readingQueue,
    },
    { toggleTask, toggleHabit },
  ] = useHojeViewModel();
  const [taskModalOpen, setTaskModalOpen] = useState(false);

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
            {greeting}, {userName}.
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            {todayTasks.length
              ? `${pendingTodayCount} de ${todayTasks.length} tarefas pendentes hoje.`
              : "Sua agenda está livre. Escolha uma prioridade para começar."}
          </p>
        </header>
        <Panel
          key={userEmail}
          sections={[
            <Plan key="plan" />,

            <div key="routine" className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <AgendaSummaryCard tasks={todayTasks} onToggleTask={toggleTask} />
              </div>

              <div
                className={`flex min-w-0 flex-col gap-4 sm:gap-6 lg:col-span-5 ${
                  focusStatus === "running" || focusStatus === "paused"
                    ? "max-lg:order-first"
                    : ""
                }`}
              >
                <FocusQuickCard focus={focus} />
                {readingQueue.map((item) => (
                  <Link
                    key={item.id}
                    className="rounded-xl border border-[var(--surface-dark-border)] p-4 text-sm"
                    href={`/biblioteca?item=${encodeURIComponent(item.id)}`}
                  >
                    {item.reading === "Lendo" ? "Continuar lendo" : "Começar leitura"} ·{" "}
                    {item.title}
                  </Link>
                ))}
                <HabitsQuickCard
                  habits={habits}
                  onToggleHabit={toggleHabit}
                />
              </div>
            </div>,
            <QuickAccessSection key="quick" />,
            <DailyWrapUpCard key="wrap" />,
            <details key="review">
              <summary className="cursor-pointer py-3 text-sm font-medium">
                Revisão dos últimos 7 dias
              </summary>
              <WeeklyReviewCard />
            </details>,
            <Monthly key="monthly" />,
          ]}
        />
      </div>

      <NewTaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
      />
    </AppShell>
  );
}
