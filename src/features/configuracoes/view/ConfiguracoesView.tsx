"use client";

import React, { useEffect } from "react";
import {
  Archive,
  Bell,
  BellOff,
  Bot,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  Plug,
  Plus,
  RefreshCw,
  Trash2,
  UserRound,
} from "lucide-react";
import { AppShell, BackupModal, Preferences, RecoveryModal } from "@/features/shell";
import { Button, Card } from "@/shared/ui";
import { useConfiguracoesViewModel } from "@/features/configuracoes/viewmodel/useConfiguracoesViewModel";
import { ApiConnections } from "./ApiConnections";
import { History } from "./History";
import { McpAccess } from "./McpAccess";
import { Offline } from "./Offline";
import { Push } from "./Push";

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
  const [viewState, actions] = useConfiguracoesViewModel();
  const {
    activeSection: active,
    remindersOn,
    backupOpen,
    recoveryOpen,
    config,
    models,
    available,
    chosen,
    filter,
    preferred,
    newLabel,
    newModelId,
    failed,
    savedEndpoint,
    hasProvider,
    aiStatus,
    aiError,
    aiBusy,
    userName,
    userEmail,
    userInitial,
    accountStats,
    syncStatus,
    syncLabel,
  } = viewState;

  useEffect(() => {
    const focusSectionHeading = () => {
      const section = NAV_SECTIONS.find(
        (item) => window.location.hash === `#config-${item.id}-heading`,
      );
      if (section) {
        requestAnimationFrame(() =>
          document
            .getElementById(`config-${section.id}-heading`)
            ?.focus({ preventScroll: true }),
        );
      }
    };
    focusSectionHeading();
    window.addEventListener("hashchange", focusSectionHeading);
    return () => window.removeEventListener("hashchange", focusSectionHeading);
  }, []);

  const choices = models;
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
          <nav
            aria-label="Seções das configurações"
            className="grid grid-cols-2 gap-1 md:grid-cols-1"
          >
            {NAV_SECTIONS.map(({ id, label, icon: Icon }) => (
              <a
                key={id}
                href={`#config-${id}-heading`}
                aria-current={active === id ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-2 py-2 text-xs font-medium sm:gap-3 sm:px-3 sm:text-sm ${
                  active === id
                    ? "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)]"
                    : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-card)]"
                }`}
              >
                <Icon size={17} aria-hidden className="shrink-0" />
                {label}
              </a>
            ))}
          </nav>

          <div className="min-w-0">
            <section
              hidden={active !== "conta"}
              aria-labelledby="config-conta-heading"
              className="scroll-mt-20 space-y-3"
            >
              <h2
                tabIndex={-1}
                id="config-conta-heading"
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
                          {userName}
                          {userEmail ? ` · ${userEmail}` : ""}
                        </p>
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {accountStats.map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-2.5"
                        >
                          <dt className="text-[11px] text-[var(--text-dark-secondary)]">
                            {stat.label}
                          </dt>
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
                      onClick={() => actions.setRecoveryOpen(true)}
                      className="gap-1.5"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Recuperação da conta</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={actions.logout}
                      className="gap-1.5 text-[var(--role-urgent)]"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sair</span>
                    </Button>
                  </div>
                </Card>
              </div>
            </section>

            <section
              hidden={active !== "avisos"}
              aria-labelledby="config-avisos-heading"
              className="space-y-3"
            >
              <h2
                tabIndex={-1}
                id="config-avisos-heading"
                className="scroll-mt-20 text-lg font-semibold"
              >
                Notificações
              </h2>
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
                        onClick={() => void actions.toggleReminders()}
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

            <section
              hidden={active !== "offline"}
              aria-labelledby="config-offline-heading"
              className="scroll-mt-20 space-y-3"
            >
              <h2
                tabIndex={-1}
                id="config-offline-heading"
                className="scroll-mt-20 text-lg font-semibold"
              >
                Aparência e dispositivo
              </h2>
              <div className="space-y-4">
                <Preferences />
                <Offline />
              </div>
            </section>

            {(active === "api" || active === "ia") &&
              !config &&
              (failed ? (
                <div role="alert">
                  Falha ao carregar as configurações de IA.{" "}
                  <Button onClick={actions.retryLoad}>Tentar novamente</Button>
                </div>
              ) : (
                <p role="status">Carregando conexões…</p>
              ))}

            <section
              hidden={active !== "api" || !config}
              aria-labelledby="config-api-heading"
              className="space-y-4"
            >
              <h2
                tabIndex={-1}
                id="config-api-heading"
                className="scroll-mt-20 text-lg font-semibold"
              >
                API e chaves
              </h2>
              <a href="#config-ia-heading" className="text-sm underline">
                Cadastrar ou importar meus modelos
              </a>
              {active === "api" && config && (
                <ApiConnections
                  config={config}
                  save={actions.persistAiConfig}
                  busy={aiBusy}
                  error={aiError}
                  status={aiStatus}
                  clear={actions.clearFeedback}
                />
              )}
            </section>

            <section
              hidden={active !== "ia" || !config}
              aria-labelledby="config-ia-heading"
              className="scroll-mt-20 space-y-3"
            >
              <h2
                tabIndex={-1}
                id="config-ia-heading"
                className="scroll-mt-20 text-lg font-semibold"
              >
                Modelos de IA
              </h2>
              <Card className="p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <a
                    href="#config-api-heading"
                    className="break-all text-sm underline underline-offset-4"
                  >
                    {savedEndpoint || "Configurar conexão do provedor"}
                  </a>
                  <Button
                    onClick={() => void actions.handleDiscoverModels()}
                    disabled={aiBusy}
                  >
                    <RefreshCw size={15} aria-hidden />
                    Buscar modelos da API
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

                      {choices.length > 0 && hasProvider && (
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                          <label className="min-w-0 flex-1 text-xs">
                            Modelo preferido neste navegador
                            <select
                              className={inputClassName}
                              value={preferred}
                              onChange={(e) =>
                                actions.selectPreferredModel(e.target.value)
                              }
                            >
                              {!choices.some(
                                (m) => "custom:" + m.id === preferred,
                              ) && (
                                <option value={preferred}>Escolher modelo</option>
                              )}
                              {choices.map((m) => (
                                <option key={m.id} value={"custom:" + m.id}>
                                  {m.modelId}
                                </option>
                              ))}
                            </select>
                          </label>
                          <Button
                            size="sm"
                            disabled={
                              aiBusy ||
                              !choices.some(
                                (m) => "custom:" + m.id === preferred,
                              )
                            }
                            onClick={() =>
                              void actions.handleTestModel(preferred.slice(7))
                            }
                          >
                            Testar modelo salvo
                          </Button>
                        </div>
                      )}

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
                                onClick={() =>
                                  void actions.handleDeleteModel(item.id)
                                }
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
                          Nenhum modelo cadastrado. Adicione manualmente abaixo ou busque direto da sua API.
                        </p>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void actions.handleAddModel();
                      }}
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
                            onChange={(e) => actions.setNewLabel(e.target.value)}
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
                            onChange={(e) =>
                              actions.setNewModelId(e.target.value)
                            }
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

                {available.length > 0 && (
                  <div className="mt-4 space-y-3 rounded-xl border border-[var(--surface-dark-border)] p-4 text-sm">
                    <h4>
                      Selecionados {chosen.length}/12 · A lista atual só muda ao salvar.
                    </h4>
                    <Button size="sm" onClick={actions.clearChosenModels}>
                      Limpar seleção
                    </Button>
                    <input
                      type="search"
                      className={inputClassName}
                      placeholder="Buscar por ID ou provedor"
                      aria-label="Filtrar modelos encontrados"
                      value={filter}
                      onChange={(e) => actions.setFilter(e.target.value)}
                    />
                    <div className="max-h-64 overflow-auto">
                      {[
                        ...models,
                        ...available.filter(
                          (m) => !models.some((old) => old.modelId === m.modelId),
                        ),
                      ]
                        .filter((m) =>
                          m.modelId
                            .toLowerCase()
                            .includes(filter.trim().toLowerCase()),
                        )
                        .map((m) => {
                          const checked = chosen.some(
                            (entry) => entry.modelId === m.modelId,
                          );
                          return (
                            <label
                              key={m.modelId}
                              className="flex min-h-10 items-center gap-3 break-all"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={
                                  aiBusy || (!checked && chosen.length >= 12)
                                }
                                onChange={() => actions.toggleModelChoice(m)}
                              />
                              {m.modelId}
                              {!available.some(
                                (entry) => entry.modelId === m.modelId,
                              ) && " (salvo, fora da lista)"}
                            </label>
                          );
                        })}
                    </div>
                    <Button
                      variant="primary"
                      disabled={!chosen.length || aiBusy}
                      onClick={() => void actions.saveChosenModels()}
                    >
                      Salvar seleção
                    </Button>
                    <Button
                      disabled={aiBusy}
                      onClick={actions.cancelDiscovery}
                    >
                      Cancelar
                    </Button>
                  </div>
                )}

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

            <section
              hidden={active !== "mcp"}
              aria-labelledby="config-mcp-heading"
              className="scroll-mt-20 space-y-3"
            >
              <h2
                tabIndex={-1}
                id="config-mcp-heading"
                className="scroll-mt-20 text-lg font-semibold"
              >
                MCP
              </h2>
              {active === "mcp" && <McpAccess />}
            </section>

            <section
              hidden={active !== "dados"}
              aria-labelledby="config-dados-heading"
              className="scroll-mt-20 space-y-3"
            >
              <h2
                tabIndex={-1}
                id="config-dados-heading"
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
                      onClick={() => actions.setBackupOpen(true)}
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

      {backupOpen && (
        <BackupModal onClose={() => actions.setBackupOpen(false)} />
      )}
      {recoveryOpen && (
        <RecoveryModal onClose={() => actions.setRecoveryOpen(false)} />
      )}
    </AppShell>
  );
}
