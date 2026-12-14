"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2, Upload } from "lucide-react";
import { AppShell } from "@/features/shell";
import { Badge, Button, Card } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { IdeaItem } from "@/shared/types/domain";
import type { IdeaFilter } from "../types";
import { NewIdeaModal } from "./NewIdeaModal";
import { IdeaDetailModal } from "./IdeaDetailModal";

const FILTER_OPTIONS: { value: IdeaFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pinned", label: "Fixadas" },
  { value: "drafts", label: "Rascunhos" },
];

export function IdeiasView() {
  const { state, addIdea, deleteIdea } = useCaderno();
  const importRef = useRef<HTMLInputElement>(null);

  const handleImportMarkdown = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const raw = await file.text();
    const lines = raw.split(/\r?\n/);
    const headingIdx = lines.findIndex((l) => /^#\s+/.test(l.trim()));
    const title = headingIdx >= 0
      ? lines[headingIdx].trim().replace(/^#+\s*/, "").slice(0, 120)
      : file.name.replace(/\.(md|txt)$/i, "");
    const content = lines
      .filter((_, idx) => idx !== headingIdx)
      .join("\n")
      .trim()
      .slice(0, 2000);
    if (title) {
      addIdea({ title, content, category: "personal", pinned: false, draft: false });
    }
    if (importRef.current) importRef.current.value = "";
  };
  const [list, setList] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<IdeaFilter>("all");
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  useEffect(() => {
    const key = "caderno-find-idea";
    function locate() {
      const id = sessionStorage.getItem(key);
      if (!id) return;
      sessionStorage.removeItem(key);
      setSelectedIdeaId(id);
    }
    locate();
    window.addEventListener(key, locate);
    return () => window.removeEventListener(key, locate);
  }, []);

  const selectedIdea = useMemo(
    () => state.ideas.find((idea) => idea.id === selectedIdeaId) ?? null,
    [state.ideas, selectedIdeaId]
  );

  const filteredIdeas = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return state.ideas.filter((idea) => {
      if (filter === "pinned" && !idea.pinned) return false;
      if (filter === "drafts" && !idea.draft) return false;

      if (!normalized) return true;
      return (
        idea.title.toLowerCase().includes(normalized) ||
        idea.content.toLowerCase().includes(normalized)
      );
    });
  }, [state.ideas, query, filter]);

  const pinnedIdeas = useMemo(() => {
    if (filter === "drafts") return [];
    return filteredIdeas.filter((idea) => idea.pinned);
  }, [filteredIdeas, filter]);

  const recentIdeas = useMemo(() => {
    if (filter === "pinned") return [];
    if (filter === "drafts") return filteredIdeas;
    return filteredIdeas.filter((idea) => !idea.pinned);
  }, [filteredIdeas, filter]);

  const hasResults = pinnedIdeas.length > 0 || recentIdeas.length > 0;

  return (
    <AppShell
      breadcrumb="Ideias"
      primaryAction={
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => importRef.current?.click()} className="gap-1.5">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Importar .md</span>
          </Button>
          <Button variant="primary" onClick={() => setNewModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Nova ideia
          </Button>
          <input
            ref={importRef}
            type="file"
            accept=".md,.txt,text/markdown,text/plain"
            onChange={(e) => handleImportMarkdown(e.target.files)}
            className="sr-only"
            aria-label="Importar arquivo Markdown para Ideias"
          />
        </div>
      }
    >
      <div className="space-y-6">
        <header>
          <h1 className="text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)] md:text-4xl">
            Ideias
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)]">
            Anote agora. Organize quando estiver pronto.
          </p>
        </header>

        {/* Barra de busca + filtros */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dark-secondary)]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ideias"
              aria-label="Buscar ideias por título ou conteúdo"
              className="h-11 w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] pl-10 pr-4 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:border-white/30 focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar ideias"
            className="flex flex-wrap items-center gap-2"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(option.value)}
                  className={`rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#f5f5f5] text-[#111111]"
                      : "border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {hasResults && <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-[var(--text-dark-secondary)]">{filteredIdeas.length} {filteredIdeas.length === 1 ? "ideia" : "ideias"}</span>
          <div className="flex rounded-full border border-white/15 p-1" role="group" aria-label="Visualização">
            {["Grade", "Lista"].map((label, i) => <button key={label} aria-pressed={list === Boolean(i)}
              className="rounded-full px-4 py-1.5 aria-pressed:bg-white aria-pressed:text-black"
              onClick={() => setList(Boolean(i))}>{label}</button>)}
          </div>
        </div>}
        {!hasResults ? (
          <Card className="p-8 text-center">
            <p className="text-sm font-medium text-[var(--text-dark-primary)]">
              {state.ideas.length ? "Nenhuma ideia encontrada." : "Seu espaço para ideias"}
            </p>
            <p className="mt-1 text-xs text-[var(--text-dark-secondary)]">
              {state.ideas.length ? "Experimente outro termo ou filtro." : "Guarde uma frase, uma referência ou o começo de um projeto."}
            </p>
            {state.ideas.length === 0 && <Button className="mt-5" onClick={() => setNewModalOpen(true)}>Escrever primeira ideia</Button>}
          </Card>
        ) : (
          <div className="space-y-6">
            {pinnedIdeas.length > 0 ? (
              <section aria-labelledby="section-fixada" className="space-y-3">
                <h2
                  id="section-fixada"
                  className="text-sm font-medium text-[var(--text-dark-primary)]"
                >
                  Fixada
                </h2>
                <div className="space-y-3">
                  {pinnedIdeas.map((idea) => (
                    <PinnedIdeaCard
                      key={idea.id}
                      idea={idea}
                      onOpen={() => setSelectedIdeaId(idea.id)}
                      onDelete={() => deleteIdea(idea.id)}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {recentIdeas.length > 0 ? (
              <section aria-labelledby="section-recentes" className="space-y-3">
                <h2
                  id="section-recentes"
                  className="text-sm font-medium text-[var(--text-dark-primary)]"
                >
                  Recentes
                </h2>
                <div className={list ? "space-y-3" : "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"}>
                  {recentIdeas.map((idea) => (
                    <RecentIdeaCard
                      key={idea.id}
                      idea={idea}
                      onOpen={() => setSelectedIdeaId(idea.id)}
                      onDelete={() => deleteIdea(idea.id)}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>

      <NewIdeaModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
      />
      <IdeaDetailModal
        idea={selectedIdea}
        onClose={() => setSelectedIdeaId(null)}
      />
    </AppShell>
  );
}

function PinnedIdeaCard({
  idea,
  onOpen,
  onDelete,
}: {
  idea: IdeaItem;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="border-[var(--role-work)]/25 bg-[var(--role-work-bg)]/80 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge role={idea.category === "work" ? "work" : "personal"}>
              {idea.category === "work" ? "Trabalho" : "Pessoal"}
            </Badge>
            {idea.draft ? <Badge>Rascunho</Badge> : null}
          </div>
          <h3 className="text-xl font-semibold tracking-[-0.01em] text-[var(--text-dark-primary)] md:text-2xl">
            {idea.title}
          </h3>
          <p className="text-sm text-[var(--text-dark-secondary)]">
            {idea.content}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpen}
          >
            Abrir ideia →
          </Button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Excluir ideia ${idea.title}`}
            title="Excluir ideia"
            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Card>
  );
}

function RecentIdeaCard({
  idea,
  onOpen,
  onDelete,
}: {
  idea: IdeaItem;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="flex min-h-[188px] flex-col justify-between p-5">
      <div>
        <h3 className="text-lg font-semibold text-[var(--text-dark-primary)]">
          {idea.title}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--text-dark-secondary)]">
          {idea.content}
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between gap-2">
        <Badge role={idea.category === "work" ? "work" : "personal"}>
          {idea.category === "work" ? "Trabalho" : "Pessoal"}
        </Badge>
        <span className="text-xs text-[var(--text-dark-secondary)]">
          {idea.dateLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={onOpen}>
            Abrir →
          </Button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Excluir ideia ${idea.title}`}
            title="Excluir ideia"
            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Card>
  );
}
