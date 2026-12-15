"use client";

import { Smartphone } from "lucide-react";
import { Button } from "@/shared/ui";
import {
  useInstallPromptListener,
  useInstallViewModel,
} from "@/features/shell/viewmodel/useInstallViewModel";

export function InstallListener() {
  useInstallPromptListener();
  return null;
}

export function Install() {
  const [{ ready, status }, { promptInstall }] = useInstallViewModel();

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium text-[var(--text-dark-primary)]">
          Instalar o Caderno
        </p>
        <p
          role="status"
          className="text-xs leading-relaxed text-[var(--text-dark-secondary)]"
        >
          {status ||
            "No menu do navegador, escolha Instalar aplicativo ou Adicionar à Tela de Início. No iPhone, abra Compartilhar no Safari."}
        </p>
      </div>
      {ready && (
        <Button
          size="sm"
          className="shrink-0 self-start gap-1.5 sm:self-center"
          onClick={promptInstall}
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Instalar neste dispositivo</span>
        </Button>
      )}
    </div>
  );
}
