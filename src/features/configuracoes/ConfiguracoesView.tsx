"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, Bot, Download, KeyRound, LogOut, Plus, Trash2, User } from "lucide-react";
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

  const [models, setModels] = useState<{ id: string; label: string; modelId: string }[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [newModelId, setNewModelId] = useState("");
  const [apiBaseUrl, setApiBaseUrl] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [apiKeyPreview, setApiKeyPreview] = useState("");
  const [aiStatus, setAiStatus] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    fetch("/api/ai-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setModels(Array.isArray(data.models) ? data.models : []);
        setApiBaseUrl(data.apiBaseUrl || "");
        setHasApiKey(Boolean(data.hasApiKey));
        setApiKeyPreview(data.apiKeyPreview || "");
      })
      .catch(() => {});
  }, []);

  const persistAiConfig = async (payload: {
    models?: { id: string; label: string; modelId: string }[];
    apiBaseUrl?: string;
    apiKey?: string;
  }, successText: string) => {
    setAiBusy(true);
    setAiError("");
    setAiStatus("");
    try {
      const res = await fetch("/api/ai-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAiError(data?.error || "Não foi possível salvar a configuração de IA.");
        return;
      }
      setModels(Array.isArray(data.models) ? data.models : []);
      setApiBaseUrl(data.apiBaseUrl || "");
      setHasApiKey(Boolean(data.hasApiKey));
      setApiKeyPreview(data.apiKeyPreview || "");
      setApiKeyInput("");
      setAiStatus(successText);
    } catch {
      setAiError("Erro de conexão ao salvar configuração de IA.");
    } finally {
      setAiBusy(false);
    }
  };

  const handleAddModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    const modelId = newModelId.trim();
    if (!label || !modelId) {
      setAiError("Informe o nome e o identificador do modelo.");
      return;
    }
    const nextModels = [...models, { id: `m-${Date.now()}`, label, modelId }];
    setNewLabel("");
    setNewModelId("");
    await persistAiConfig({ models: nextModels }, "Modelo adicionado.");
  };

  const handleDeleteModel = async (id: string) => {
    const nextModels = models.filter((m) => m.id !== id);
    await persistAiConfig({ models: nextModels }, "Modelo removido.");
  };

  const handleSaveApi = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistAiConfig(
      {
        apiBaseUrl: apiBaseUrl.trim(),
        ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
      },
      "API e chave secreta salvas."
    );
  };

  const handleDiscoverModels = async () => {
    setAiBusy(true);
    setAiError("");
    setAiStatus("");
    try {
      const res = await fetch("/api/ai-config/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiBaseUrl: apiBaseUrl.trim(),
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAiError(data?.error || "Não foi possível buscar modelos da API.");
        return;
      }
      setModels(Array.isArray(data.models) ? data.models : []);
      setApiBaseUrl(data.apiBaseUrl || "");
      setHasApiKey(Boolean(data.hasApiKey));
      setApiKeyPreview(data.apiKeyPreview || "");
      setApiKeyInput("");
      setAiStatus(`${data.discoveredCount ?? 0} modelos importados da API.`);
    } catch {
      setAiError("Erro de conexão ao buscar modelos da API.");
    } finally {
      setAiBusy(false);
    }
  };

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
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-personal)]">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-[var(--text-dark-primary)]">
                Modelos de IA e API própria
              </h2>
              <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
                Adicione modelos extras para o seletor do Chat e, se quiser, informe seu próprio endpoint (HTTPS público ou local como <code className="text-[var(--text-dark-primary)]">http://localhost:11434/v1/chat/completions</code>) e chave secreta.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                    Modelos personalizados
                  </h3>
                  {models.length > 0 && (
                    <ul className="mt-2 space-y-2">
                      {models.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--text-dark-primary)]">{item.label}</p>
                            <p className="truncate text-[var(--text-dark-secondary)]">{item.modelId}</p>
                          </div>
                          <button
                            type="button"
                            disabled={aiBusy}
                            onClick={() => handleDeleteModel(item.id)}
                            aria-label={`Remover modelo ${item.label}`}
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--text-dark-muted)] hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={handleAddModel} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.3fr_auto]">
                    <input
                      type="text"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="Nome (ex.: Llama 3.1)"
                      aria-label="Nome do modelo"
                      className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)]"
                    />
                    <input
                      type="text"
                      value={newModelId}
                      onChange={(e) => setNewModelId(e.target.value)}
                      placeholder="ID (ex.: meta/llama-3.1-70b-instruct)"
                      aria-label="ID do modelo"
                      className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)]"
                    />
                    <Button type="submit" variant="secondary" size="sm" disabled={aiBusy} className="gap-1">
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Adicionar modelo</span>
                    </Button>
                  </form>
                </div>

                <form onSubmit={handleSaveApi} className="space-y-3 border-t border-[var(--surface-dark-border)] pt-4">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--text-dark-secondary)]">
                    Endpoint e chave secreta (opcional)
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1 block text-[var(--text-dark-secondary)]">Endpoint da API (HTTPS ou localhost)</span>
                      <input
                        type="url"
                        value={apiBaseUrl}
                        onChange={(e) => setApiBaseUrl(e.target.value)}
                        placeholder="https://integrate.api.nvidia.com/v1/chat/completions ou http://localhost:11434/v1/chat/completions"
                        className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)]"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block text-[var(--text-dark-secondary)]">
                        Chave secreta {hasApiKey ? `(salva: ${apiKeyPreview})` : ""}
                      </span>
                      <input
                        type="password"
                        value={apiKeyInput}
                        onChange={(e) => setApiKeyInput(e.target.value)}
                        autoComplete="off"
                        placeholder={hasApiKey ? "Digite para substituir a chave" : "Cole sua chave secreta"}
                        className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)]"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" variant="primary" size="sm" disabled={aiBusy}>
                      Salvar API e chave
                    </Button>
                    <Button type="button" variant="secondary" size="sm" disabled={aiBusy} onClick={handleDiscoverModels}>
                      Buscar modelos da API
                    </Button>
                    {hasApiKey && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={aiBusy}
                        onClick={() => persistAiConfig({ apiKey: "" }, "Chave secreta removida.")}
                      >
                        Remover chave
                      </Button>
                    )}
                  </div>
                </form>

                {aiStatus && <p role="status" className="text-xs text-[var(--role-habit)]">{aiStatus}</p>}
                {aiError && <p role="alert" className="text-xs text-[var(--role-urgent)]">{aiError}</p>}
              </div>
            </div>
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
