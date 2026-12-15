"use client";

import { SlidersHorizontal } from "lucide-react";
import { Card } from "@/shared/ui";
import { SHELL_FIRST_MODULE_OPTIONS } from "@/features/shell/model/ShellTypes";
import { usePreferencesViewModel } from "@/features/shell/viewmodel/usePreferencesViewModel";

export function Preferences() {
  const [{ preferences }, { savePreferences }] = usePreferencesViewModel();
  const selectClass =
    "mt-1.5 block min-h-11 w-full min-w-0 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-base text-[var(--text-dark-primary)] transition-colors hover:border-[var(--text-dark-muted)] sm:text-sm";

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-start gap-3.5 border-b border-[var(--surface-dark-border)] pb-4">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-personal)]"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[var(--text-dark-primary)]">
            Personalização neste navegador
          </h3>
          <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
            Escolha o tema visual, a tela inicial do menu e o atalho da busca
            rápida para esta conta.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="block text-xs font-medium text-[var(--text-dark-secondary)]">
          Tema do painel
          <select
            className={selectClass}
            value={preferences.theme}
            onChange={(e) => savePreferences({ theme: e.target.value })}
          >
            <option value="claro">Claro</option>
            <option value="grafite">Grafite</option>
            <option value="preto">Preto intenso</option>
            <option value="contraste">Alto contraste</option>
          </select>
        </label>
        <label className="block text-xs font-medium text-[var(--text-dark-secondary)]">
          Primeiro módulo do menu
          <select
            className={selectClass}
            value={preferences.first}
            onChange={(e) => savePreferences({ first: e.target.value })}
          >
            {SHELL_FIRST_MODULE_OPTIONS.map(({ label, href }) => (
              <option key={href} value={href}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-[var(--text-dark-secondary)]">
          Atalho de busca
          <select
            className={selectClass}
            value={preferences.shortcut}
            onChange={(e) => savePreferences({ shortcut: e.target.value })}
          >
            <option value="k">Ctrl / ⌘ + K</option>
            <option value="j">Ctrl / ⌘ + J</option>
            <option value="off">Desativado</option>
          </select>
        </label>
      </div>
    </Card>
  );
}
