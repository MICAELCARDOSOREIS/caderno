"use client";
import { History } from "./History";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, Bot, Download, KeyRound, LogOut, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Install, AppShell, Preferences, BackupModal, RecoveryModal } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button, Card } from "@/shared/ui";
import { Offline } from "./Offline";
import { Push } from "./Push";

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

  const userInitial = (state.user.name || state.user.email || "U").trim().charAt(0).toUpperCase();
  const hasCustomEndpoint = apiBaseUrl.trim().length > 0;
  const inputClassName =
    "w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2 text-xs text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] transition-colors focus:border-[var(--text-dark-secondary)] focus:outline-none";

  return (
    <AppShell breadcrumb="Configurações">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="border-b border-[var(--surface-dark-border)] pb-5">
          <h1 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)] md:text-4xl">
            Configurações
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            Gerencie sua conta, notificações, modelos de IA e portabilidade dos dados.
          </p>
        </header>
        <nav aria-label="Seções das configurações" className="flex flex-wrap gap-x-5 text-sm">
          {[["conta", "Conta e recuperação"], ["ia", "Modelos de IA"], ["dados", "Lixeira e backup"], ["offline", "Uso offline"]].map(([id, label]) =>
            <a key={id} className="py-3 underline underline-offset-4" href={`#config-${id}-heading`}>{label}</a>)}
        </nav>
        <Preferences />
        <Install />
        <div id="config-offline-heading" className="scroll-mt-20"><Offline /></div>

        <section aria-labelledby="config-conta-heading" className="space-y-3">
          <h2 style={{ scrollMarginTop: "5rem" }}
            id="config-conta-heading"
            className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]"
          >
            Conta e preferências
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="flex flex-col justify-between gap-5 p-4 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-sm font-semibold text-[var(--text-dark-primary)]"
                >
                  {userInitial}
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[var(--text-dark-primary)]">
                    Conta e segurança
                  </h3>
                  <p className="mt-0.5 truncate text-sm text-[var(--text-dark-secondary)]">
                    {state.user.name || "Usuário"}
                    {state.user.email ? ` · ${state.user.email}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--surface-dark-border)] pt-4">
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
            </Card>

            <Card className="flex flex-col justify-between gap-5 p-4 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-focus)]">
                  {remindersOn ? (
                    <Bell className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <BellOff className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-[var(--text-dark-primary)]">
                      Lembretes no navegador
                    </h3>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        remindersOn
                          ? "border-[var(--role-habit)]/40 bg-[var(--role-habit)]/10 text-[var(--role-habit)]"
                          : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)]"
                      }`}
                    >
                      {remindersOn ? "Ativo" : "Desativado"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--text-dark-secondary)]">
                    Receba avisos quando uma tarefa de hoje chegar no horário ou ao concluir um bloco de foco.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] pt-4">
                <span className="text-xs text-[var(--text-dark-muted)]">
                  Notificações locais do navegador
                </span>
                <Button
                  type="button"
                  variant={remindersOn ? "focus" : "secondary"}
                  size="sm"
                  aria-pressed={remindersOn}
                  onClick={toggleReminders}
                  className="shrink-0"
                >
                  {remindersOn ? "Lembretes ativos" : "Ativar lembretes"}
                </Button>
              </div>
              <Push />
            </Card>
          </div>
        </section>

        <section aria-labelledby="config-ia-heading" className="space-y-3">
          <h2 style={{ scrollMarginTop: "5rem" }}
            id="config-ia-heading"
            className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]"
          >
            Inteligência Artificial
          </h2>
          <Card className="p-4 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-[var(--surface-dark-border)] pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-personal)]">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[var(--text-dark-primary)]">
                    Modelos de IA e API própria
                  </h3>
                  <p className="mt-0.5 text-sm text-[var(--text-dark-secondary)]">
                    Configure modelos extras para o Chat e conecte um endpoint compatível com OpenAI (nuvem ou local).
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <span className="inline-flex items-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-dark-secondary)]">
                  {hasCustomEndpoint ? "Endpoint próprio" : "Padrão do servidor"}
                </span>
                {hasApiKey && (
                  <span className="inline-flex items-center rounded-full border border-[var(--role-habit)]/40 bg-[var(--role-habit)]/10 px-2.5 py-1 text-[11px] font-medium text-[var(--role-habit)]">
                    Chave ativa ({apiKeyPreview})
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="flex flex-col justify-between rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4 sm:p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                      Modelos personalizados
                    </h4>
                    <span className="rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-dark-secondary)]">
                      {models.length}
                    </span>
                  </div>

                  {models.length > 0 ? (
                    <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
                      {models.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--text-dark-primary)]">
                              {item.label}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[var(--text-dark-secondary)]">
                              {item.modelId}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={aiBusy}
                            onClick={() => handleDeleteModel(item.id)}
                            aria-label={`Remover modelo ${item.label}`}
                            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 rounded-xl border border-dashed border-[var(--surface-dark-border)] px-3.5 py-4 text-center text-xs text-[var(--text-dark-muted)]">
                      Nenhum modelo extra cadastrado. Adicione manualmente abaixo ou busque direto da sua API.
                    </p>
                  )}
                </div>

                <form onSubmit={handleAddModel} className="mt-4 space-y-2.5 border-t border-[var(--surface-dark-border)] pt-4">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="Nome (ex.: Llama 3.1)"
                      aria-label="Nome do modelo"
                      className={inputClassName}
                    />
                    <input
                      type="text"
                      value={newModelId}
                      onChange={(e) => setNewModelId(e.target.value)}
                      placeholder="ID (ex.: meta/llama-3.1-70b-instruct)"
                      aria-label="ID do modelo"
                      className={inputClassName}
                    />
                  </div>
                  <Button type="submit" variant="secondary" size="sm" disabled={aiBusy} className="w-full gap-1.5 sm:w-auto">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Adicionar modelo</span>
                  </Button>
                </form>
              </div>

              <form
                onSubmit={handleSaveApi}
                className="flex flex-col justify-between rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-4 sm:p-5"
              >
                <div className="space-y-3.5">
                  <h4 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                    Endpoint e chave secreta (opcional)
                  </h4>
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-medium text-[var(--text-dark-secondary)]">
                      Endpoint da API (HTTPS ou localhost)
                    </span>
                    <input
                      type="url"
                      value={apiBaseUrl}
                      onChange={(e) => setApiBaseUrl(e.target.value)}
                      placeholder="https://integrate.api.nvidia.com/v1/chat/completions"
                      className={inputClassName}
                    />
                    <span className="mt-1 block text-[11px] text-[var(--text-dark-muted)]">
                      Aceita endpoints locais como <code className="[overflow-wrap:anywhere] text-[var(--text-dark-secondary)]">http://localhost:11434/v1/chat/completions</code>.
                    </span>
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1.5 block font-medium text-[var(--text-dark-secondary)]">
                      Chave secreta {hasApiKey ? `(salva: ${apiKeyPreview})` : ""}
                    </span>
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      autoComplete="off"
                      placeholder={hasApiKey ? "Digite para substituir a chave atual" : "Cole sua chave secreta"}
                      className={inputClassName}
                    />
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--surface-dark-border)] pt-4">
                  <Button type="submit" variant="primary" size="sm" disabled={aiBusy}>
                    Salvar API e chave
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={aiBusy}
                    onClick={handleDiscoverModels}
                    className="gap-1.5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buscar modelos da API</span>
                  </Button>
                  {hasApiKey && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={aiBusy}
                      onClick={() => persistAiConfig({ apiKey: "" }, "Chave secreta removida.")}
                      className="text-[var(--role-urgent)]"
                    >
                      Remover chave
                    </Button>
                  )}
                </div>
              </form>
            </div>

            {(aiStatus || aiError) && (
              <div className="mt-4 space-y-1">
                {aiStatus && (
                  <p role="status" className="text-xs text-[var(--role-habit)]">
                    {aiStatus}
                  </p>
                )}
                {aiError && (
                  <p role="alert" className="text-xs text-[var(--role-urgent)]">
                    {aiError}
                  </p>
                )}
              </div>
            )}
          </Card>
        </section>

        <section aria-labelledby="config-dados-heading" className="space-y-3">
          <h2 style={{ scrollMarginTop: "5rem" }}
            id="config-dados-heading"
            className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]"
          >
            Dados e portabilidade
          </h2>
          <History />
          <Card className="p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-work)]">
                  <Download className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-dark-primary)]">
                    Backup e exportação
                  </h3>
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
        </section>
      </div>

      {backupOpen && <BackupModal onClose={() => setBackupOpen(false)} />}
      {recoveryOpen && <RecoveryModal onClose={() => setRecoveryOpen(false)} />}
    </AppShell>
  );
}
