"use client";

import React, { useState } from "react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { Badge, Button, Card } from "@/shared/ui";
import { ChangePriorityModal } from "./ChangePriorityModal";
import { FocusTimerCard } from "./FocusTimerCard";

const GUIDANCE_CARDS = [
  {
    title: "Antes de começar",
    description:
      "Deixe só o que é necessário à mão e escolha uma tarefa para este bloco.",
  },
  {
    title: "Uma tarefa por sessão",
    description:
      "Use os 25 minutos para avançar nessa prioridade. Ao terminar, faça uma pausa antes de decidir o próximo passo.",
  },
];

export function FocoView() {
  const { state } = useCaderno();
  const [priorityModalOpen, setPriorityModalOpen] = useState(false);
  const today = getTodayISO();
  const todaySessions = (state.focus.sessions ?? []).filter((s) => s.date === today);
  const todayMinutes = todaySessions.reduce((acc, s) => acc + s.minutes, 0);

  return (
    <AppShell breadcrumb="Foco do Dia">
      <div className="mx-auto max-w-6xl">
        <header>
          <h1 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)] md:text-4xl">
            Foco do Dia
          </h1>
          <p className="mt-2 text-sm text-[var(--text-dark-secondary)] md:text-base">
            Uma prioridade de cada vez. Reserve alguns minutos para o que importa.
          </p>
        </header>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.95fr]">
          <FocusTimerCard />

          <div className="flex flex-col gap-4">
            <Card className="p-6">
              <Badge role="focus">Prioridade de hoje</Badge>
              <h2 className="mt-4 text-xl font-semibold leading-snug text-[var(--text-dark-primary)]">
                {state.focus.priorityTitle || "Escolha uma prioridade para esta sessão"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-dark-secondary)]">
                {state.focus.priorityDescription}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPriorityModalOpen(true)}
                >
                  Trocar prioridade
                </Button>
                <span className="tabular-nums text-xs text-[var(--text-dark-secondary)]">
                  Hoje: {todaySessions.length} {todaySessions.length === 1 ? "bloco" : "blocos"} · {todayMinutes} min
                </span>
              </div>
            </Card>

            {GUIDANCE_CARDS.map((card) => (
              <Card key={card.title} className="p-6">
                <h2 className="text-base font-semibold text-[var(--text-dark-primary)]">
                  {card.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-dark-secondary)]">
                  {card.description}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </div>

      <ChangePriorityModal
        open={priorityModalOpen}
        onClose={() => setPriorityModalOpen(false)}
      />
    </AppShell>
  );
}
