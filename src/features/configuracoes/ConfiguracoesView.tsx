"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, Download, KeyRound, LogOut, User } from "lucide-react";
import { AppShell } from "@/features/shell";
import { BackupModal } from "@/features/shell/BackupModal";
import { RecoveryModal } from "@/features/shell/RecoveryModal";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button, Card } from "@/shared/ui";

export function ConfiguracoesView() {
  const { state, logout } = useCaderno();
  const [remindersOn, setRemindersOn] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  useEffect(() => {
    try {
      setRemindersOn(localStorage.getItem("caderno-reminders") === "on");
    } catch { /* Preferência opcional */ }
  }, []);

  const toggleReminders = async () => {
    const next = !remindersOn;
    if (next && typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission().catch(() => {});
    }
    setRemindersOn(next);
    try {
      localStorage.setItem("caderno-reminders", next ? "on" : "off");
      window.dispatchEvent(new Event("caderno-reminders-changed"));
    } catch { /* Preferência opcional */ }
  };

  return (
    <AppShell breadcrumb="Configurações">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)] md:text-4xl">
            Configurações
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            Gerencie sua conta, notificações, backup e exportação do Caderno.
          </p>
        </header>

        <Card className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]">
                <User className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text-dark-primary)]">
                  Conta e segurança
                </h2>
                <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
                  {state.user.name || "Usuário"} {state.user.email ? `· ${state.user.email}` : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRecoveryOpen(true)}
                className="gap-1.5"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Recuperação da conta</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={logout}
                className="gap-1.5 text-[var(--role-urgent)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sair</span>
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-focus)]">
                {remindersOn ? <Bell className="h-4 w-4" aria-hidden="true" /> : <BellOff className="h-4 w-4" aria-hidden="true" />}
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text-dark-primary)]">
                  Lembretes no navegador
                </h2>
                <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
                  Receba avisos quando uma tarefa de hoje chegar no horário ou ao concluir um bloco de foco.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant={remindersOn ? "focus" : "secondary"}
              size="sm"
              aria-pressed={remindersOn}
              onClick={toggleReminders}
              className="shrink-0 self-start sm:self-center"
            >
              {remindersOn ? "Lembretes ativos" : "Ativar lembretes"}
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-work)]">
                <Download className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text-dark-primary)]">
                  Backup e exportação
                </h2>
                <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
                  Exporte seus dados em JSON ou resumo Markdown, ou restaure um backup anterior.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setBackupOpen(true)}
              className="shrink-0 self-start gap-1.5 sm:self-center"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Backup do Caderno</span>
            </Button>
          </div>
        </Card>
      </div>

      {backupOpen && <BackupModal onClose={() => setBackupOpen(false)} />}
      {recoveryOpen && <RecoveryModal onClose={() => setRecoveryOpen(false)} />}
    </AppShell>
  );
}
