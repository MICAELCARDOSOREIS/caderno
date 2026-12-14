"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  Bot,
  Download,
  UserRound,
  Monitor,
  Plug,
  Archive,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,

  Trash2,
} from "lucide-react";
import { AppShell, BackupModal, Preferences, RecoveryModal } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button, Card } from "@/shared/ui";
import { History } from "./History";
import { Offline } from "./Offline";
import { McpAccess } from "./McpAccess";
import { effectiveModel, getSavedChatModel, providerModels, saveChatModel } from "@/shared/lib/chat-models";
import { Push } from "./Push";

import { ApiConnections } from "./ApiConnections";
import type { PublicAiConfig, PrivateAiConfig } from "@/shared/server/ai-config";

const NAV_SECTIONS = [
  { id: "conta", label: "Conta", icon: UserRound },
  { id: "avisos", label: "Notificações", icon: Bell },
  { id: "offline", label: "Aparência e offline", icon: Monitor },
  { id: "api", label: "API e chaves", icon: KeyRound },
  { id: "ia", label: "Modelos de IA", icon: Bot },
  { id: "mcp", label: "MCP", icon: Plug },
  { id: "dados", label: "Lixeira e backup", icon: Archive },
] as const;

export function ConfiguracoesView() {
  const { state, syncStatus, logout } = useCaderno();
  const [remindersOn, setRemindersOn] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);

  const [models, setModels] = useState<{ id: string; label: string; modelId: string }[]>([]);
  const [available, setAvailable] = useState<typeof models>([]);
  const [chosen, setChosen] = useState<typeof models>([]);
  const [filter, setFilter] = useState("");
  const [preferred, prefer] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newModelId, setNewModelId] = useState("");
  const [active, setActive] = useState("conta");
  const [config, setConfig] = useState<PublicAiConfig>();
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  const savedEndpoint = config?.apiBaseUrl || "";
  const [aiStatus, setAiStatus] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  function clearFeedback() {
    setAiError("");
    setAiStatus("");
  }

  useEffect(() => {
    const sync = () => {
      const section = NAV_SECTIONS.find(item => location.hash === "#config-" + item.id + "-heading");
      setActive(section?.id || "conta");
      clearFeedback();
      if (section) requestAnimationFrame(() => document.getElementById("config-" + section.id + "-heading")?.focus({ preventScroll: true }));
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/ai-config", { cache: "no-store", signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        setModels(data.models);
        prefer(effectiveModel(getSavedChatModel(), data));
        setConfig(data);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const persistAiConfig = async (
    payload: Partial<PrivateAiConfig>,
    successText: string,
  ) => {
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
      setConfig(data);
      setAvailable([]);
      if (Array.isArray(data.models)) {
        const key = effectiveModel(getSavedChatModel(), data);
        if (getSavedChatModel().startsWith("custom:") && key !== getSavedChatModel()) saveChatModel(key);
        prefer(key);
      }
      setAiStatus(successText);
      return true;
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
    if (models.length >= 12 && !models.some(m => m.modelId === modelId)) {
      setAvailable([{ id: "m-" + Date.now(), label, modelId }]);
      setChosen(models);
      setFilter("");
      setAiError("");
      setAiStatus("A lista está cheia. Desmarque um modelo e marque o novo ID para substituir.");
      return;
    }
    if (models.some(m => m.modelId === modelId)) {
      setAiError("Esse ID já está cadastrado.");
      return;
    }
    const nextModels = [...models, { id: `m-${Date.now()}`, label, modelId }];
    if (await persistAiConfig({ models: nextModels }, "Modelo adicionado.")) {
      setNewLabel("");
      setNewModelId("");
    }
  };

  const handleDeleteModel = async (id: string) => {
    const nextModels = models.filter((m) => m.id !== id);
    await persistAiConfig({ models: nextModels }, "Modelo removido.");
  };

  const handleDiscoverModels = async () => {
    setAiBusy(true);
    setAiError("");
    setAiStatus("");
    try {
      const res = await fetch("/api/ai-config/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: true }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAiError(data?.error || "Não foi possível buscar modelos da API.");
        return;
      }
      if (!Array.isArray(data?.available)) throw Error();
      setAvailable(data.available);
      setChosen(models);
      setFilter("");
      setAiStatus(`${data.available.length} modelos encontrados. Escolha até 12 e salve a seleção.`);
    } catch {
      setAiError("Erro de conexão ao buscar modelos da API.");
    } finally {
      setAiBusy(false);
    }
  };

  useEffect(() => {
    try {
      setRemindersOn(localStorage.getItem("caderno-reminders") === "on");
    } catch {
      /* Preferência opcional */
    }
  }, []);

  async function testModel(id: string) {
    setAiBusy(true);
    setAiError("");
    setAiStatus("Testando com a mensagem “Responda apenas OK.”");
    try {
      const res = await fetch("/api/ai-config/test", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({id}),
      });
      const result = await res.json();
      if (res.ok && result.ok) setAiStatus("O modelo respondeu com texto.");
      else { setAiStatus(""); setAiError(result.error || "O teste falhou."); }
    } catch {
      setAiStatus("");
      setAiError("Não foi possível testar a conexão.");
    } finally { setAiBusy(false); }
  }

  const toggleReminders = async () => {
    const next = !remindersOn;
    if (next && typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission().catch(() => {});
    }
    setRemindersOn(next);
    try {
      localStorage.setItem("caderno-reminders", next ? "on" : "off");
      window.dispatchEvent(new Event("caderno-reminders-changed"));
    } catch {
      /* Preferência opcional */
    }
  };

  const userInitial = (state.user.name || state.user.email || "U").trim().charAt(0).toUpperCase();
  const choices = providerModels({apiBaseUrl:savedEndpoint,models});
  const hasCustomEndpoint = savedEndpoint.trim().length > 0;
  const activeLibraryCount = state.library.filter((item) => !item.trashed && !item.archived).length;
  const accountStats = [
    { label: "Tarefas", value: state.tasks.length },
    { label: "Hábitos", value: state.habits.length },
    { label: "Metas", value: state.goals.length },
    { label: "Biblioteca", value: activeLibraryCount },
  ];

  const syncLabel =
    syncStatus === "saving"
      ? "Salvando alterações…"
      : syncStatus === "error"
        ? "Falha na sincronização"
        : "Conta sincronizada";

  const inputClassName =
    "min-h-11 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3 py-2 text-base text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] transition-colors hover:border-[var(--text-dark-muted)] sm:text-sm";

  return (
    <AppShell breadcrumb="Configurações">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="space-y-4 border-b border-[var(--surface-dark-border)] pb-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)] md:text-4xl">
                Configurações
              </h1>
            </div>
            <span
              className={`inline-flex w-fit shrink-0 items-center rounded-full border px-3 py-1 text-xs font-medium ${
                syncStatus === "error"
                  ? "border-[var(--role-urgent)]/40 bg-[var(--role-urgent)]/10 text-[var(--role-urgent)]"
                  : syncStatus === "saving"
                    ? "border-[var(--role-focus)]/40 bg-[var(--role-focus)]/10 text-[var(--role-focus)]"
                    : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] text-[var(--text-dark-secondary)]"
              }`}
            >
              {syncLabel}
            </span>
          </div>

        </header>
        <div className="grid items-start gap-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
          <nav aria-label="Seções das configurações" className="grid grid-cols-2 gap-1 md:grid-cols-1">
            {NAV_SECTIONS.map(({ id, label, icon: Icon }) => (
              <a key={id} href={`#config-${id}-heading`}
                aria-current={active === id ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-2 py-2 text-xs font-medium sm:gap-3 sm:px-3 sm:text-sm ${active === id
                  ? "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)]"
                  : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)]"}`}>
                <Icon size={17} aria-hidden className="shrink-0" />{label}
              </a>
            ))}
          </nav>
          <div className="min-w-0">
        <section hidden={active !== "conta"} aria-labelledby="config-conta-heading" className="scroll-mt-20 space-y-3">
          <h2
            tabIndex={-1} id="config-conta-heading"
            className="scroll-mt-20 text-lg font-semibold"
          >
            Minha conta
          </h2>
          <div>
            <Card className="flex flex-col justify-between gap-5 p-4 sm:p-6">
              <div className="space-y-4">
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
                    <p className="mt-0.5 break-all text-sm text-[var(--text-dark-secondary)]">
                      {state.user.name || "Usuário"}
                      {state.user.email ? ` · ${state.user.email}` : ""}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {accountStats.map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5"
                    >
                      <dt className="text-[11px] text-[var(--text-dark-secondary)]">{stat.label}</dt>
                      <dd className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text-dark-primary)]">
                        {stat.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="text-xs leading-relaxed text-[var(--text-dark-secondary)]">
                  Gere e guarde seu código de recuperação antes de sair para poder redefinir a senha sem perder os dados.
                </p>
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

          </div>
        </section>
        <section hidden={active !== "avisos"} aria-labelledby="config-avisos-heading" className="space-y-3">
          <h2 tabIndex={-1} id="config-avisos-heading" className="scroll-mt-20 text-lg font-semibold">Notificações</h2>
          <div>
            <Card className="flex flex-col justify-between gap-4 p-4 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-focus)]"
                >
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

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] pt-4">
                  <span className="text-xs text-[var(--text-dark-secondary)]">
                    Notificações locais com a aba aberta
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
              </div>
            </Card>
          </div>
        </section>

        <section hidden={active !== "offline"} aria-labelledby="config-offline-heading" className="scroll-mt-20 space-y-3">
          <h2
            tabIndex={-1} id="config-offline-heading"
            className="scroll-mt-20 text-lg font-semibold"
          >
            Aparência e dispositivo
          </h2>
          <div className="space-y-4">
            <Preferences />
            <Offline />
          </div>
        </section>

        {(active === "api" || active === "ia") && !config && (
          failed ? <div role="alert">Falha ao carregar as configurações de IA. <Button onClick={() => { setFailed(false); retry(attempt + 1); }}>Tentar novamente</Button></div>
            : <p role="status">Carregando conexões…</p>
        )}
        <section hidden={active !== "api" || !config} aria-labelledby="config-api-heading" className="space-y-4">
          <h2 tabIndex={-1} id="config-api-heading" className="scroll-mt-20 text-lg font-semibold">API e chaves</h2>
          {active === "api" && config && <ApiConnections config={config} save={persistAiConfig} busy={aiBusy}
            error={aiError} status={aiStatus} clear={clearFeedback} />}
        </section>
        <section hidden={active !== "ia" || !config} aria-labelledby="config-ia-heading" className="scroll-mt-20 space-y-3">
          <h2
            tabIndex={-1} id="config-ia-heading"
            className="scroll-mt-20 text-lg font-semibold"
          >
            Modelos de IA
          </h2>
          <Card className="p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <a href="#config-api-heading" className="break-all text-sm underline underline-offset-4">
                {savedEndpoint || "Padrão do servidor · NVIDIA"}
              </a>
              <Button onClick={handleDiscoverModels} disabled={aiBusy}>
                <RefreshCw size={15} aria-hidden />Buscar modelos da API
              </Button>
            </div>
            <div className="mt-5">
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

                  {choices.length > 0 && hasCustomEndpoint && <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                    <label className="min-w-0 flex-1 text-xs">Modelo preferido neste navegador
                      <select className={inputClassName} value={preferred} onChange={e=>{
                        prefer(e.target.value);
                        saveChatModel(e.target.value);
                      }}>
                        {!choices.some(m=>"custom:"+m.id===preferred) && <option value={preferred}>Escolher modelo</option>}
                        {choices.map(m=><option key={m.id} value={"custom:"+m.id}>{m.modelId}</option>)}
                      </select>
                    </label>
                    <Button size="sm" disabled={aiBusy || !choices.some(m=>"custom:"+m.id===preferred)}
                      onClick={()=>testModel(preferred.slice(7))}>Testar modelo salvo</Button>
                  </div>}
                  {choices.length > models.length && <p className="mt-2 text-xs text-[var(--text-dark-secondary)]">
                    Hydrogen Medium é uma opção direta do OmniRoute. Não ocupa uma das 12 vagas. O teste envia apenas “Responda apenas OK”.
                  </p>}
                  {models.length > 0 ? (
                    <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto overscroll-contain pr-1">
                      {models.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p
                              title={item.label}
                              className="truncate font-medium text-[var(--text-dark-primary)]"
                            >
                              {item.label}
                            </p>
                            <p
                              title={item.modelId}
                              className="truncate font-mono text-[11px] text-[var(--text-dark-secondary)]"
                            >
                              {item.modelId}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={aiBusy}
                            onClick={() => handleDeleteModel(item.id)}
                            aria-label={`Remover modelo ${item.label}`}
                            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 rounded-lg border border-dashed border-[var(--surface-dark-border)] px-3.5 py-5 text-center text-xs leading-relaxed text-[var(--text-dark-secondary)]">
                      Nenhum modelo extra cadastrado. Adicione manualmente abaixo ou busque direto da sua API.
                    </p>
                  )}
                </div>

                <form
                  onSubmit={handleAddModel}
                  className="mt-4 space-y-3 border-t border-[var(--surface-dark-border)] pt-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1.5 block font-medium text-[var(--text-dark-secondary)]">
                        Nome do modelo
                      </span>
                      <input
                        type="text"
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        placeholder="Ex.: Llama 3.1"
                        className={inputClassName}
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1.5 block font-medium text-[var(--text-dark-secondary)]">
                        ID do modelo
                      </span>
                      <input
                        type="text"
                        value={newModelId}
                        onChange={(e) => setNewModelId(e.target.value)}
                        placeholder="Ex.: meta/llama-3.1-70b-instruct"
                        className={inputClassName}
                      />
                    </label>
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={aiBusy}
                    className="w-full gap-1.5 sm:w-auto"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Adicionar modelo</span>
                  </Button>
                </form>
              </div>

            </div>

            {available.length > 0 && <div className="mt-4 space-y-3 rounded-xl border border-[var(--surface-dark-border)] p-4 text-sm">
              <h4>Selecionados {chosen.length}/12 · A lista atual só muda ao salvar.</h4>
              <Button size="sm" onClick={()=>setChosen([])}>Limpar seleção</Button>
              <input type="search" className={inputClassName} placeholder="Buscar por ID ou provedor" aria-label="Filtrar modelos encontrados" value={filter} onChange={e=>setFilter(e.target.value)} />
              <div className="max-h-64 overflow-auto">
                {[...models, ...available.filter(m=>!models.some(old=>old.modelId===m.modelId))]
                  .filter(m=>m.modelId.toLowerCase().includes(filter.trim().toLowerCase())).map(m=>{
                    const checked = chosen.some(entry=>entry.modelId===m.modelId);
                    return <label key={m.modelId} className="flex min-h-10 items-center gap-3 break-all">
                      <input type="checkbox" checked={checked} disabled={aiBusy || (!checked && chosen.length>=12)}
                        onChange={()=>setChosen(checked ? chosen.filter(entry=>entry.modelId!==m.modelId) : [...chosen,m])} />
                      {m.modelId}{!available.some(entry=>entry.modelId===m.modelId) && " (salvo, fora da lista)"}
                    </label>;
                  })}
              </div>
              <Button variant="primary" disabled={!chosen.length || aiBusy} onClick={async ()=>{
                if (await persistAiConfig({models:chosen}, "Seleção salva.")) {
                  setNewLabel(""); setNewModelId("");
                  const key = chosen.some(m=>"custom:"+m.id===preferred) ? preferred : "custom:"+chosen[0].id;
                  prefer(key);
                  saveChatModel(key);
                }
              }}>Salvar seleção</Button>
              <Button disabled={aiBusy} onClick={()=>{setAvailable([]);setAiStatus("");}}>Cancelar</Button>
            </div>}
            <div className={aiStatus || aiError ? "mt-4 space-y-1" : "sr-only"}>
              <p role="status" className="text-xs text-[var(--role-habit)]">
                {active === "ia" && aiStatus}
              </p>
              {active === "ia" && aiError && (
                <p role="alert" className="text-xs text-[var(--role-urgent)]">
                  {aiError}
                </p>
              )}
            </div>
          </Card>
        </section>

        <section hidden={active !== "mcp"} aria-labelledby="config-mcp-heading" className="scroll-mt-20 space-y-3">
          <h2 tabIndex={-1} id="config-mcp-heading" className="scroll-mt-20 text-lg font-semibold">MCP</h2>
          {active === "mcp" && <McpAccess />}
        </section>
        <section hidden={active !== "dados"} aria-labelledby="config-dados-heading" className="scroll-mt-20 space-y-3">
          <h2
            tabIndex={-1} id="config-dados-heading"
            className="scroll-mt-20 text-lg font-semibold"
          >
            Dados e portabilidade
          </h2>
          <div className="space-y-4">
            <History />
            <Card className="p-4 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--role-work)]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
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
          </div>
        </section>
          </div>
        </div>
      </div>

      {backupOpen && <BackupModal onClose={() => setBackupOpen(false)} />}
      {recoveryOpen && <RecoveryModal onClose={() => setRecoveryOpen(false)} />}
    </AppShell>
  );
}
