"use client";

import {
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Droplets,
  FolderKanban,
  Home,
  Sparkles,
  Target,
} from "lucide-react";
import type { PreviewFilter, PreviewViewId } from "../model/landingTypes";
import { useInteractivePreviewViewModel } from "../viewmodel/useInteractivePreviewViewModel";
import { PreviewProvider, useOptionalPreview, usePreview } from "./PreviewState";
import { FocusTimer, useOptionalFocusTimer } from "./FocusTimer";
import { Today } from "./Today";
import styles from "./landingStyles";

const PREVIEW_VIEWS: {
  id: PreviewViewId;
  label: string;
  breadcrumb: string;
  icon: typeof Home;
}[] = [
  { id: "hoje", label: "Hoje", breadcrumb: "Hoje", icon: Home },
  { id: "diario", label: "Diário", breadcrumb: "Diário", icon: BookMarked },
  { id: "estudio", label: "Estúdio", breadcrumb: "Biblioteca / Estúdio", icon: FolderKanban },
  { id: "chat", label: "Chat IA", breadcrumb: "Chat IA", icon: Sparkles },
];

const SIDEBAR_ITEMS = [
  { id: "hoje", label: "Hoje", icon: Home },
  { id: "diario", label: "Diário", icon: BookMarked },
  { id: "agenda", label: "Agenda", icon: Calendar },
  { id: "foco", label: "Foco", icon: Clock },
  { id: "habitos", label: "Hábitos", icon: Target },
  { id: "estudio", label: "Biblioteca", icon: FolderKanban },
  { id: "chat", label: "Chat IA", icon: Sparkles },
] as const;

const FILTER_TABS: readonly {
  id: PreviewFilter;
  label: string;
  dot: string | null;
}[] = [
  { id: "tudo", label: "Tudo", dot: null },
  { id: "trabalho", label: "Trabalho", dot: "#5B8DEF" },
  { id: "pessoal", label: "Pessoal", dot: "#9B7EDE" },
];

export function InteractivePreview() {
  const items = useOptionalPreview();
  return items ? (
    <PreviewContent />
  ) : (
    <PreviewProvider>
      <PreviewContent />
    </PreviewProvider>
  );
}

function PreviewContent() {
  const { habits, agenda, handleToggleHabit, handleToggleAgenda } = usePreview();
  const focusTimer = useOptionalFocusTimer();
  const {
    view,
    filter,
    visibleAgenda,
    completedHabits,
    habitPercent,
    completedCount,
    pendingAgendaCount,
    focusRunning,
    setView,
    setFilter,
  } = useInteractivePreviewViewModel({
    habits,
    agenda,
    isFocusRunning: Boolean(focusTimer?.isRunning),
  });

  const currentView = PREVIEW_VIEWS.find((item) => item.id === view) ?? PREVIEW_VIEWS[0];

  return (
    <div className={`app-frame ${styles.appFrame}`}>
      {/* Barra superior arquitetural da janela */}
      <div className={styles.appChrome}>
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold tracking-tight text-[#F5F5F3]">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: "var(--l-focus)" }}
            />
            Caderno.
          </span>
          <span aria-hidden="true" className="text-[#4A4A46]">
            /
          </span>
          <span className="text-[#A6A6A2]">{currentView.breadcrumb}</span>
          <span
            className={`${styles.mono} hidden items-center gap-1.5 rounded-full border border-[var(--l-dark-line)] bg-[#1C1C1B] px-2.5 py-0.5 text-[11px] md:inline-flex ${
              focusRunning ? "text-[var(--l-focus)]" : "text-[#A6A6A2]"
            }`}
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full"
              style={{
                backgroundColor: focusRunning ? "var(--l-focus)" : "var(--l-habit)",
              }}
            />
            {focusRunning ? "Em foco" : "Ao vivo"}
          </span>
        </div>

        {/* Seletor de módulos reais dentro da prévia */}
        <div
          role="group"
          aria-label="Alternar tela da prévia"
          className={styles.previewTabs}
        >
          {PREVIEW_VIEWS.map((tab) => {
            const active = view === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setView(tab.id)}
                className={`${styles.previewTab} ${active ? styles.previewTabActive : ""}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className={`${styles.mono} hidden items-center gap-3 text-xs text-[#A6A6A2] xl:flex`}>
          <Today />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Sidebar espelhando o aplicativo real */}
        <aside className="hidden border-r border-[var(--l-dark-line)] bg-[#141414] p-4 lg:col-span-2 lg:flex lg:flex-col lg:justify-between">
          <nav aria-label="Módulos da prévia">
            <ul className="space-y-1 text-sm">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const targetView: PreviewViewId =
                  item.id === "agenda" || item.id === "foco" || item.id === "habitos"
                    ? "hoje"
                    : item.id;
                const isSelected = item.id === view;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-label={`Ir para ${item.label}`}
                      aria-current={isSelected ? "page" : undefined}
                      onClick={() => setView(targetView)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? "bg-[#222220] font-medium text-[#F5F5F3]"
                          : "text-[#9A9A96] hover:bg-[#1E1E1C] hover:text-[#F5F5F3]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === "agenda" && pendingAgendaCount > 0 && (
                        <span className={`${styles.mono} text-[11px] text-[#A6A6A2]`}>
                          {pendingAgendaCount}
                        </span>
                      )}
                      {item.id === "foco" && focusRunning && (
                        <span className="size-1.5 shrink-0 rounded-full bg-[var(--l-focus)]" />
                      )}
                      {item.id === "habitos" && (
                        <span className={`${styles.mono} text-[11px] text-[var(--l-habit)]`}>
                          {completedHabits}/{habits.length}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="border-t border-[var(--l-dark-line)] pt-3 text-xs text-[#8E8E8A]">
            <p className={styles.mono}>Exportação</p>
            <p className="mt-0.5 text-[#B5B5B0]">JSON · Markdown</p>
          </div>
        </aside>

        {/* VISÃO 1: HOJE (totalmente interativa) */}
        {view === "hoje" && (
          <>
            <div className="flex flex-col justify-between bg-[var(--l-dark-bg)] p-4 sm:p-8 lg:col-span-5 lg:border-r lg:border-[var(--l-dark-line)]">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-[var(--l-focus)]">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--l-focus)]" />
                    Foco do Dia
                  </span>
                  <span className={`${styles.mono} text-[#A6A6A2]`}>Bloco de 25 min</span>
                </div>

                <h3 className="mt-4 text-xl font-medium tracking-[-0.02em] text-[#F5F5F3]">
                  Revisar proposta de arquitetura
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A6A6A2]">
                  Finalizar escopo e cronograma antes da reunião das 11:00.
                </p>

                <FocusTimer />
              </div>

              <div className="mt-8 border-t border-[var(--l-dark-line)] pt-6">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#A6A6A2]">Hábitos de hoje</span>
                  <span className={`${styles.mono} text-xs text-[var(--l-habit)]`}>
                    {completedHabits}/{habits.length} · {habitPercent}%
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#242422]" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-[var(--l-habit)] transition-[width] duration-200 ease-out"
                    style={{ width: `${habitPercent}%` }}
                  />
                </div>

                <div
                  role="group"
                  aria-label="Hábitos da prévia"
                  className="mt-4 flex flex-wrap items-center gap-2.5"
                >
                  {habits.map((habit) => {
                    const Icon = habit.id === "habit-water" ? Droplets : BookOpen;
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        aria-pressed={habit.completed}
                        onClick={() => handleToggleHabit(habit.id)}
                        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                          habit.completed
                            ? "border-[var(--l-habit)]/60 bg-[var(--l-habit-bg)] text-[var(--l-habit)]"
                            : "border-[var(--l-dark-line)] bg-[var(--l-dark-surface)] text-[#D6D6D2] hover:border-[#4A4A46] hover:text-[#F5F5F3]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{habit.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col bg-[var(--l-dark-surface)] p-4 sm:p-8 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--l-dark-line)] pb-4">
                <div>
                  <p className="text-sm font-medium text-[#F5F5F3]">Pauta do dia</p>
                  <p className={`${styles.mono} mt-0.5 text-xs text-[#A6A6A2]`}>
                    {completedCount} de {visibleAgenda.length} concluídos
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Filtrar compromissos da prévia"
                  className="flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-[var(--l-dark-bg)] p-1"
                >
                  {FILTER_TABS.map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilter(tab.id)}
                        className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
                          active
                            ? "bg-[#F5F5F3] text-[#111111]"
                            : "text-[#A6A6A2] hover:text-[#F5F5F3]"
                        }`}
                      >
                        {tab.dot && (
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full"
                            style={{ backgroundColor: tab.dot }}
                          />
                        )}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <ul className="divide-y divide-[var(--l-dark-line)]">
                {visibleAgenda.map((item) => {
                  const isWork = item.category === "trabalho";
                  const roleColor = item.completed
                    ? "var(--l-done)"
                    : isWork
                      ? "var(--l-work)"
                      : "var(--l-personal)";

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleToggleAgenda(item.id)}
                        aria-pressed={item.completed}
                        className="group flex w-full cursor-pointer items-center gap-4 py-4 text-left transition-colors hover:bg-white/[0.025] sm:px-2"
                      >
                        <span
                          className={`${styles.mono} w-12 shrink-0 text-sm font-medium`}
                          style={{ color: roleColor }}
                        >
                          {item.time}
                        </span>

                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
                            item.completed
                              ? "bg-[#F5F5F3] text-[#111111]"
                              : "border border-[#4C4C48] bg-transparent group-hover:border-[#F5F5F3]"
                          }`}
                        >
                          {item.completed ? (
                            <Check className="h-3 w-3 stroke-[2.75]" />
                          ) : (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: roleColor }}
                            />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium ${
                              item.completed
                                ? "text-[var(--l-done)] line-through"
                                : "text-[#F5F5F3]"
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs" style={{ color: roleColor }}>
                            {item.completed
                              ? `Concluída · ${isWork ? "Trabalho" : "Pessoal"}`
                              : item.subtitle}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <p className="mt-auto border-t border-[var(--l-dark-line)] pt-4 text-xs text-[#A6A6A2]">
                Clique em um compromisso para concluir ou filtre por Trabalho e Pessoal.
              </p>
            </div>
          </>
        )}

        {/* VISÃO 2: DIÁRIO EM CADERNO */}
        {view === "diario" && (
          <div className="bg-[#121212] p-4 sm:p-8 lg:col-span-10">
            <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[#DFD6C5] bg-white text-[#1F1D19] shadow-[0_24px_60px_-24px_rgb(0_0_0/0.65)]">
              <div className="grid grid-cols-1 sm:grid-cols-12">
                <div className="flex flex-col justify-between border-b border-[#E6DEC9] bg-[#FCF9F1] p-6 sm:col-span-5 sm:border-b-0 sm:border-r sm:p-8">
                  <div>
                    <p className={`${styles.mono} text-[11px] tracking-[0.06em] text-[#766D5E]`}>
                      DIÁRIO · VOLUME 01
                    </p>
                    <p className="mt-4 text-6xl font-semibold leading-none tracking-[-0.04em] text-[#111111] sm:text-7xl">
                      14
                    </p>
                    <p className="mt-2 text-base text-[#52524E]">dezembro de 2026</p>
                    <p className="text-sm text-[#766D5E]">Segunda-feira</p>
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-[#E6DEC9] pt-4 text-xs text-[#6B6356]">
                    <span className={styles.mono}>Folha 1 de 2</span>
                    <span className={styles.mono}>218 palavras</span>
                  </div>
                </div>

                <div className="relative bg-white p-6 sm:col-span-7 sm:p-8">
                  <p
                    className="text-xl text-[#1F1D19]"
                    style={{ fontFamily: "var(--l-hand)" }}
                  >
                    Fechar o plano da semana com calma
                  </p>
                  <p className="mt-4 text-sm leading-7 text-[#45423B]">
                    Comecei pelo bloco de 25 minutos antes de abrir mensagens. O escopo ficou claro e sobrou tempo para revisar as notas de arquitetura no fim da tarde.
                  </p>
                  <div className="mt-5 space-y-4" aria-hidden="true">
                    {[0, 1, 2].map((line) => (
                      <span key={line} className="block h-px w-full bg-[#ECE8DE]" />
                    ))}
                  </div>
                  <div className="mt-6 flex items-end justify-between gap-4">
                    <span className={`${styles.mono} text-[11px] text-[#766D5E]`}>
                      Privado · fora do contexto da IA
                    </span>
                    <span
                      aria-hidden="true"
                      className="block size-20 shrink-0 rotate-[4deg] rounded-lg shadow-[0_10px_20px_-8px_rgb(0_0_0/0.25)]"
                      style={{
                        backgroundImage: "url(/diario/figuras.webp)",
                        backgroundSize: "200% 200%",
                        backgroundPosition: "0% 100%",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VISÃO 3: ESTÚDIO E MAPA MENTAL */}
        {view === "estudio" && (
          <div className="grid grid-cols-1 bg-[#121212] lg:col-span-10 lg:grid-cols-10">
            <div className="p-4 sm:p-8 lg:col-span-6 lg:border-r lg:border-[var(--l-dark-line)]">
              <div className={`${styles.featurePanelPaper} rounded-2xl border p-5`}>
                <div className="flex items-center justify-between text-xs text-[#6B6356]">
                  <span className={styles.mono}>ESTÚDIO · MAPA MENTAL</span>
                  <span className={styles.mono}>Quadro aberto</span>
                </div>
                <svg viewBox="0 0 360 210" className="mt-3 h-auto w-full" aria-hidden="true">
                  <path d="M 164 98 C 194 78, 218 68, 244 62" fill="none" stroke="#8C5327" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M 164 114 C 194 128, 218 136, 244 142" fill="none" stroke="#2E5EA8" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M 110 128 C 98 150, 90 164, 82 174" fill="none" stroke="#B23A3A" strokeWidth="1.6" strokeDasharray="4 4" strokeLinecap="round" />
                  <rect x="44" y="84" width="120" height="44" rx="9" fill="#FFFFFF" stroke="#1F1D19" strokeWidth="1.5" />
                  <text x="104" y="112" textAnchor="middle" fontSize="16" fill="#1F1D19" fontFamily="var(--l-hand)">
                    Arquitetura v2
                  </text>
                  <rect x="246" y="42" width="90" height="36" rx="7" fill="#FFF6EB" stroke="#8C5327" strokeWidth="1.3" />
                  <text x="291" y="65" textAnchor="middle" fontSize="13" fill="#5B3416" fontFamily="var(--l-hand)">
                    Escopo
                  </text>
                  <rect x="246" y="124" width="90" height="36" rx="7" fill="#F1F6FF" stroke="#2E5EA8" strokeWidth="1.3" />
                  <text x="291" y="147" textAnchor="middle" fontSize="13" fill="#1E4179" fontFamily="var(--l-hand)">
                    API local
                  </text>
                  <rect x="36" y="168" width="104" height="32" rx="7" fill="#FDF2F2" stroke="#B23A3A" strokeWidth="1.2" />
                  <text x="88" y="189" textAnchor="middle" fontSize="12.5" fill="#7A2424" fontFamily="var(--l-hand)">
                    Revisar 11h
                  </text>
                </svg>
              </div>
            </div>

            <div className="flex flex-col justify-between bg-[var(--l-dark-surface)] p-4 sm:p-8 lg:col-span-4">
              <div>
                <p className={`${styles.mono} text-xs text-[#A6A6A2]`}>MATERIAIS VINCULADOS</p>
                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-[var(--l-dark-line)] bg-[#141414] p-4">
                    <span className="text-xs font-medium text-[var(--l-work)]">PDF · Referência</span>
                    <p className="mt-1 text-sm font-medium text-[#F5F5F3]">Notas de arquitetura.pdf</p>
                    <p className={`${styles.mono} mt-1.5 text-xs text-[#A6A6A2]`}>Página 42 · 4 marcações</p>
                  </div>
                  <div className="rounded-xl border border-[var(--l-dark-line)] bg-[#141414] p-4">
                    <span className="text-xs font-medium text-[var(--l-personal)]">Blocos · Estudo</span>
                    <p className="mt-1 text-sm font-medium text-[#F5F5F3]">Síntese do trimestre</p>
                    <p className={`${styles.mono} mt-1.5 text-xs text-[#A6A6A2]`}>3 vínculos no grafo</p>
                  </div>
                </div>
              </div>
              <p className="mt-6 border-t border-[var(--l-dark-line)] pt-4 text-xs text-[#A6A6A2]">
                Exporte mapas em PNG, SVG ou PDF e mantenha seus documentos em Markdown.
              </p>
            </div>
          </div>
        )}

        {/* VISÃO 4: CHAT IA E FIGURINHAS */}
        {view === "chat" && (
          <div className="grid grid-cols-1 bg-[#121212] lg:col-span-10 lg:grid-cols-10">
            <div className="flex flex-col justify-between p-4 sm:p-8 lg:col-span-6 lg:border-r lg:border-[var(--l-dark-line)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--l-dark-line)] pb-4 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#F5F5F3]">
                  <span className="size-1.5 rounded-full bg-[var(--l-habit)]" />
                  Chat IA · Contexto sob aprovação
                </span>
                <span className={`${styles.mono} rounded-full border border-[var(--l-dark-line)] px-2.5 py-0.5 text-[11px] text-[var(--l-habit)]`}>
                  Usar meu dia
                </span>
              </div>

              <div className="my-6 space-y-4 text-sm">
                <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#222220] px-4 py-3 text-[#F5F5F3]">
                  <span className={`${styles.mono} text-[var(--l-habit)]`}>/figura</span>{" "}
                  um farol ao entardecer para colar na página de hoje
                </p>

                <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-[var(--l-dark-line)] bg-[var(--l-dark-surface)] p-4 text-[#D6D6D2]">
                  <p>
                    Figurinha gerada. Confira a prévia ao lado e escolha a folha do diário antes de aplicar.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-lg bg-[#F5F5F3] px-3 py-1.5 text-xs font-medium text-[#111111]">
                      Colar no diário
                    </span>
                    <span className="rounded-lg border border-[var(--l-dark-line)] px-3 py-1.5 text-xs text-[#A6A6A2]">
                      Guardar na galeria
                    </span>
                  </div>
                </div>
              </div>

              <p className="border-t border-[var(--l-dark-line)] pt-4 text-xs text-[#A6A6A2]">
                Nenhuma tarefa ou folha é alterada sem sua confirmação explícita.
              </p>
            </div>

            <div className="flex flex-col items-center justify-center bg-[var(--l-dark-surface)] p-6 text-center sm:p-8 lg:col-span-4">
              <div className="rounded-2xl border border-[var(--l-dark-line)] bg-[#141414] p-5">
                <span
                  aria-hidden="true"
                  className="mx-auto block size-32 rounded-xl border border-white/10 shadow-[0_16px_32px_-12px_rgb(0_0_0/0.6)]"
                  style={{
                    backgroundImage: "url(/diario/figuras.webp)",
                    backgroundSize: "200% 200%",
                    backgroundPosition: "0% 0%",
                  }}
                />
                <p className="mt-4 text-sm font-medium text-[#F5F5F3]">Prévia /figura</p>
                <p className={`${styles.mono} mt-1 text-xs text-[#A6A6A2]`}>
                  Maré Alta · Pronta para o diário
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
