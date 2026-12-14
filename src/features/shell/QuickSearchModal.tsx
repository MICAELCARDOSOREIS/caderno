"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Modal } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();

interface SearchResult {
  body?: string;
  id: string;
  title: string;
  subtitle: string;
  section: string;
  href: string;
}

const SCREEN_RESULTS: SearchResult[] = [
  { id: "nav-hoje", title: "Hoje", subtitle: "Visão geral do dia", section: "Telas", href: "/hoje" },
  { id: "nav-chat", title: "Chat IA", subtitle: "Assistente de planejamento", section: "Telas", href: "/chat" },
  { id: "nav-agenda", title: "Agenda", subtitle: "Semana e compromissos", section: "Telas", href: "/agenda" },
  { id: "nav-foco", title: "Foco do Dia", subtitle: "Cronômetro Pomodoro", section: "Telas", href: "/foco" },
  { id: "nav-habitos", title: "Hábitos", subtitle: "Rotina e constância", section: "Telas", href: "/habitos" },
  { id: "nav-ideias", title: "Ideias", subtitle: "Notas e rascunhos", section: "Telas", href: "/ideias" },
  { id: "nav-diario", title: "Diário", subtitle: "Caderno pessoal e registros por data", section: "Telas", href: "/diario" },
  { id: "nav-metas", title: "Metas", subtitle: "Objetivos e progresso", section: "Telas", href: "/metas" },
  { id: "nav-biblioteca", title: "Biblioteca", subtitle: "Livros, documentos e links", section: "Telas", href: "/biblioteca" },
];

export function QuickSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { state } = useCaderno();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const allItems = useMemo<SearchResult[]>(() => {
    if (!open) return [];
    return [
      ...SCREEN_RESULTS,
      { id: "settings", title: "Configurações", section: "Telas", subtitle: "Backup e personalização", href: "/configuracoes" },
      ...state.conversations.map(c => ({
        id: "chat-" + c.id, title: c.title, section: "Conversas", subtitle: c.dateLabel,
        body: c.messages.map(m => m.content).join(" "), href: "/chat?conversa=" + encodeURIComponent(c.id),
      })),
      ...state.tasks.map((t) => ({
        id: `t-${t.id}`,
        title: t.title, body: [t.subtitle, ...(t.subtasks?.map(s => s.title) ?? [])].join(" "),
        subtitle: `${t.date} às ${t.time}`,
        section: "Tarefas",
        href: "/agenda",
      })),
      ...state.habits.map((h) => ({
        id: `h-${h.id}`,
        title: h.title, body: h.description,
        subtitle: h.frequency,
        section: "Hábitos",
        href: "/habitos",
      })),
      ...state.ideas.map((i) => ({
        id: `i-${i.id}`,
        title: i.title, body: i.content,
        subtitle: i.content.slice(0, 60) || i.dateLabel,
        section: "Ideias",
        href: "/ideias",
      })),
      ...state.goals.map((g) => ({
        id: `g-${g.id}`,
        title: g.title, body: g.description,
        subtitle: `${g.current}/${g.target} ${g.unitLabel}`,
        section: "Metas",
        href: "/metas",
      })),
      ...state.library.filter(l => !l.trashed && !l.archived).map((l) => ({
        id: `l-${l.id}`,
        title: l.title, body: [l.content, l.subtitle, l.notes, l.author, l.tags, l.reviews?.map(c => c.question + " " + c.answer), l.highlights, l.stickyNotes?.map(n => n.text)].join(" "),
        subtitle: l.type,
        section: "Biblioteca",
        href: `/biblioteca?item=${encodeURIComponent(l.id)}`,
      })),
      ...state.spaces.map((s) => ({
        id: `s-${s.id}`,
        title: s.name, body: s.notes?.map(n => n.text).join(" "),
        subtitle: `${s.notes?.length ?? 0} anotações`,
        section: "Espaços",
        href: `/espacos/${s.slug}`,
      })),
    ];
  }, [open, state.conversations, state.tasks, state.habits, state.ideas, state.goals, state.library, state.spaces]);

  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return allItems.slice(0, 10);
    return allItems.flatMap(item => {
      if (fold(item.title).includes(q)) return [{ ...item, rank: 0 }];
      const index = fold(item.body ?? "").indexOf(q);
      if (index >= 0) return [{ ...item, rank: 1, subtitle: item.body!.slice(Math.max(0, index - 22), index + 70) }];
      return fold(item.subtitle + " " + item.section).includes(q) ? [{ ...item, rank: 2 }] : [];
    }).sort((a,b) => a.rank - b.rank).slice(0, 40);
  }, [allItems, query]);

  useEffect(() => {
    if (open) document.getElementById("search-option-" + activeIndex)?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, open]);

  const selectItem = (item: SearchResult) => {
    onClose();
    if (item.id.startsWith("t-") || item.id.startsWith("chat-") || item.id.startsWith("i-")) {
      const key = item.id.startsWith("t-") ? "task" : item.id.startsWith("i-") ? "idea" : "chat";
      sessionStorage.setItem("caderno-find-" + key, item.id.slice(item.id.indexOf("-") + 1));
      window.dispatchEvent(new Event("caderno-find-" + key));
    }
    router.push(item.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      selectItem(results[activeIndex]);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Busca rápida">
      <div className="space-y-3" onKeyDown={handleKeyDown}>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dark-secondary)]"
          />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-controls="caderno-results"
            aria-expanded={open}
            aria-activedescendant={results[activeIndex] ? "search-option-" + activeIndex : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Buscar tarefas, ideias, conversas e documentos…"
            aria-label="Buscar em todo o Caderno"
            className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:border-[var(--text-dark-secondary)] focus:outline-none"
          />
        </div>

        <ul id="caderno-results" role="listbox" aria-label="Resultados da busca" className="max-h-72 space-y-1 overflow-y-auto">
          {results.length === 0 ? (
            <li className="py-6 text-center text-xs text-[var(--text-dark-secondary)]">
              Nenhum item encontrado.
            </li>
          ) : (
            results.map((item, idx) => (
              <li key={item.id}>
                <button
                  type="button"
                  id={"search-option-" + idx}
                  role="option"
                  aria-selected={idx === activeIndex}
                  onClick={() => selectItem(item)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    idx === activeIndex
                      ? "bg-[var(--surface-dark-elevated)] text-white"
                      : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)]/60 hover:text-[var(--text-dark-primary)]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text-dark-primary)]">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-[var(--text-dark-secondary)]">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[var(--surface-dark-border)] px-2.5 py-0.5 text-[11px] text-[var(--text-dark-secondary)]">
                    {item.section}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </Modal>
  );
}
