"use client";

import { Button } from "@/shared/ui";
import { usePushViewModel } from "@/features/configuracoes/viewmodel/usePushViewModel";

export function Push() {
  const [viewState, actions] = usePushViewModel();
  const { active, status, busy } = viewState;

  return (
    <div className="space-y-2.5 border-t border-[var(--surface-dark-border)] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium text-[var(--text-dark-primary)]">
              Notificações push (app fechado)
            </p>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                active
                  ? "border-[var(--role-habit)]/40 bg-[var(--role-habit)]/10 text-[var(--role-habit)]"
                  : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)]"
              }`}
            >
              {active ? "Ativo" : "Desativado"}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-dark-secondary)]">
            Avisos de tarefas no horário, hábitos diários às 19h e metas às segundas às 9h (São Paulo).
          </p>
        </div>
        <Button
          size="sm"
          variant={active ? "focus" : "secondary"}
          aria-pressed={active}
          disabled={busy}
          onClick={() => void actions.toggle()}
          className="shrink-0"
        >
          {active ? "Desativar push" : "Ativar push"}
        </Button>
      </div>
      <p
        role="status"
        className={`text-xs text-[var(--text-dark-secondary)] ${status ? "" : "sr-only"}`}
      >
        {status}
      </p>
    </div>
  );
}
