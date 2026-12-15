"use client";

import React, { useState } from "react";
import { AppShell } from "@/features/shell";
import { Badge, Button, Card } from "@/shared/ui";
import { GUIDANCE_CARDS } from "../model/focusConstants";
import { useFocoViewModel } from "../viewmodel/useFocoViewModel";
import { ChangePriorityModal } from "./ChangePriorityModal";
import { FocusTimerCard } from "./FocusTimerCard";

export function FocoView() {
  const [
    {
      priorityTitle,
      priorityDescription,
      todaySummary,
      focusTargets,
      selectedTargetKey,
      completeTaskOnFinish,
    },
    { applyFocusTarget, setCompleteTaskOnFinish },
  ] = useFocoViewModel();
  const [priorityModalOpen, setPriorityModalOpen] = useState(false);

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
                {priorityTitle || "Escolha uma prioridade para esta sessão"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-dark-secondary)]">
                {priorityDescription}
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
                  {todaySummary.formattedSummary}
                </span>
              </div>
              {focusTargets.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-[var(--surface-dark-border)] pt-3">
                  <label className="block text-xs text-[var(--text-dark-secondary)]">
                    Conectar tarefa da Agenda ou cartão do Quadro
                    <select
                      aria-label="Focar em tarefa ou cartão"
                      value={selectedTargetKey}
                      onChange={(e) => applyFocusTarget(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-xs text-[var(--text-dark-primary)]"
                    >
                      <option value="">Selecionar item conectado…</option>
                      {focusTargets.map((target) => (
                        <option key={target.key} value={target.key}>
                          {target.kind === "task" ? "[Agenda] " : "[Quadro] "}
                          {target.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedTargetKey.startsWith("task:") && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-dark-secondary)]">
                      <input
                        type="checkbox"
                        checked={completeTaskOnFinish}
                        onChange={(e) => setCompleteTaskOnFinish(e.target.checked)}
                      />
                      Concluir tarefa automaticamente ao finalizar ciclo
                    </label>
                  )}
                </div>
              )}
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
