"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  FileText,
  Lightbulb,
  Network,
  Pencil,
  Plus,
  Target,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/features/shell";
import { Badge, Button, Card, Checkbox, MindMapDiagram } from "@/shared/ui";
import type { SpaceIconName } from "@/shared/types/domain";
import {
  SPACE_ICON_METADATA,
  type SpaceViewMode,
} from "../model/SpaceTypes";
import { useEspacoViewModel } from "../viewmodel/useEspacoViewModel";
import { SpaceItemsSection } from "./SpaceItemsSection";

interface EspacoViewProps {
  slug: string;
}

const SPACE_ICON_COMPONENTS: Record<
  SpaceIconName,
  React.ComponentType<{ className?: string }>
> = {
  projetos: Calendar,
  ideias: Lightbulb,
  metas: Target,
  leitura: BookOpen,
};

export function EspacoView({ slug }: EspacoViewProps) {
  const router = useRouter();
  const [
    {
      space,
      meta,
      notes,
      visibleNotes,
      noteFilter,
      completedCount,
      linkedItems,
      totalLinked,
      linkEntityType,
      availableLinkOptions,
      relatedShortcuts,
      spaceMapBranches,
      error,
      noteError,
    },
    {
      setNoteFilter,
      setLinkEntityType,
      addNote,
      toggleNote,
      editNote,
      removeNote,
      clearCompletedNotes,
      importMarkdown,
      buildMarkdownExport,
      changeSpaceIcon,
      deleteSpace,
      linkItem,
      unlinkItem,
      toggleLinkedTask,
      incrementLinkedGoal,
      clearNoteError,
    },
  ] = useEspacoViewModel(slug);

  const [draftNote, setDraftNote] = useState("");
  const [viewMode, setViewMode] = useState<SpaceViewMode>("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  const handleImportMarkdown = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const raw = await file.text();
    importMarkdown(raw);
    if (importRef.current) importRef.current.value = "";
  };

  const handleExportMarkdown = () => {
    const exported = buildMarkdownExport();
    if (!exported) return;
    const blob = new Blob([exported.content], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = exported.filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (addNote(draftNote)) {
      setDraftNote("");
    }
  };

  const handleSaveEdit = (noteId: string) => {
    if (!editingText.trim()) {
      clearNoteError();
      setEditingId(null);
      return;
    }
    if (editNote(noteId, editingText)) {
      setEditingId(null);
    }
  };

  if (!space || !meta) {
    return (
      <AppShell breadcrumb="Espaço não encontrado">
        <div className="mx-auto max-w-2xl py-12">
          <Card className="p-8 text-center">
            <p className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
              Espaço customizado
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)]">
              Espaço não encontrado
            </h1>
            <p className="mt-2 text-sm text-[var(--text-dark-secondary)]">
              Este espaço ainda não foi criado ou não está disponível no momento.
            </p>
            <div className="mt-6 flex justify-center">
              <Link
                href="/hoje"
                className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f5] px-5 py-2.5 text-sm font-medium text-[#111111] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Voltar para Hoje
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Card>
        </div>
      </AppShell>
    );
  }

  const SpaceIcon = SPACE_ICON_COMPONENTS[space.icon] ?? Calendar;

  return (
    <AppShell breadcrumb={space.name}>
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] text-[var(--text-dark-primary)]"
            >
              <SpaceIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge role={meta.role}>{meta.label}</Badge>
                <span className="text-xs uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                  Espaço customizado
                </span>
              </div>
              <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.02em] text-[var(--text-dark-primary)]">
                {space.name}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-dark-secondary)]">
                {meta.description}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-[var(--text-dark-secondary)]">
              Tipo
              <select
                value={space.icon}
                className="rounded-xl border border-white/15 bg-[var(--surface-dark-card)] p-2 text-white"
                onChange={(event) =>
                  changeSpaceIcon(event.target.value as SpaceIconName)
                }
              >
                {Object.entries(SPACE_ICON_METADATA).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleExportMarkdown}
              aria-label={`Exportar ${space.name} em Markdown`}
              className="gap-1.5"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exportar .md</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => importRef.current?.click()}
              aria-label={`Importar Markdown em ${space.name}`}
              className="gap-1.5"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Importar .md</span>
            </Button>
            <input
              ref={importRef}
              type="file"
              accept=".md,.txt,text/markdown,text/plain"
              onChange={(e) => handleImportMarkdown(e.target.files)}
              className="sr-only"
              aria-label="Importar arquivo Markdown para o espaço"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                deleteSpace();
                router.push("/hoje");
              }}
              aria-label={`Excluir espaço ${space.name}`}
              className="gap-1.5 text-[var(--role-urgent)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Excluir espaço</span>
            </Button>
          </div>
        </header>

        {error && !noteError && (
          <p role="alert" className="text-xs text-[var(--role-urgent)]">
            {error}
          </p>
        )}

        <SpaceItemsSection
          spaceName={space.name}
          linkedItems={linkedItems}
          totalLinked={totalLinked}
          entityType={linkEntityType}
          availableOptions={availableLinkOptions}
          onEntityTypeChange={setLinkEntityType}
          onLinkItem={linkItem}
          onUnlinkItem={unlinkItem}
          onToggleTask={toggleLinkedTask}
          onIncrementGoal={incrementLinkedGoal}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
                  Anotações e itens rápidos
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
                  Registre lembretes, edite itens ou veja o espaço como mapa mental.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums text-xs text-[var(--text-dark-secondary)]">
                  {completedCount} de {notes.length} concluídos
                </span>
                <div
                  role="group"
                  aria-label="Modo de visualização do espaço"
                  className="inline-flex rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    aria-pressed={viewMode === "list"}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      viewMode === "list"
                        ? "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)]"
                        : "text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
                    }`}
                  >
                    Lista
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("map")}
                    aria-pressed={viewMode === "map"}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      viewMode === "map"
                        ? "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)]"
                        : "text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
                    }`}
                  >
                    <Network className="h-3.5 w-3.5" aria-hidden="true" />
                    Mapa mental
                  </button>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleAddNote}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="space-quick-note" className="sr-only">
                Nova anotação ou item rápido
              </label>
              <input
                id="space-quick-note"
                type="text"
                value={draftNote}
                onChange={(e) => {
                  setDraftNote(e.target.value);
                  if (noteError) clearNoteError();
                }}
                placeholder="Adicionar anotação ou próximo passo..."
                className="min-w-0 flex-1 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white focus:outline-none"
              />
              <Button variant="primary" type="submit">
                <Plus className="h-4 w-4" />
                Adicionar
              </Button>
            </form>

            {noteError && (
              <p role="alert" className="mt-2 text-xs text-[var(--role-urgent)]">
                {noteError}
              </p>
            )}

            {viewMode === "map" ? (
              <div className="mt-4">
                <MindMapDiagram
                  title={space.name}
                  branches={spaceMapBranches}
                  ariaLabel={`Mapa mental de ${space.name}`}
                />
              </div>
            ) : notes.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-4 py-8 text-center">
                <p className="text-sm font-medium text-[var(--text-dark-primary)]">
                  Nenhuma anotação neste espaço ainda
                </p>
                <p className="mt-1 text-xs text-[var(--text-dark-secondary)]">
                  Use o campo acima para registrar itens rápidos sem sair de{" "}
                  {space.name}.
                </p>
              </div>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "all", label: "Todas" },
                        { id: "pending", label: "Pendentes" },
                        { id: "done", label: "Concluídas" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setNoteFilter(item.id)}
                        aria-pressed={noteFilter === item.id}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          noteFilter === item.id
                            ? "bg-[#f5f5f5] text-[#111111]"
                            : "border border-[var(--surface-dark-border)] text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  {completedCount > 0 && (
                    <button
                      type="button"
                      onClick={clearCompletedNotes}
                      className="text-xs text-[var(--text-dark-secondary)] underline-offset-2 hover:text-[var(--text-dark-primary)] hover:underline"
                    >
                      Limpar concluídas
                    </button>
                  )}
                </div>

                {visibleNotes.length === 0 ? (
                  <p className="mt-6 text-center text-xs text-[var(--text-dark-secondary)]">
                    Nenhuma anotação neste filtro.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[var(--surface-dark-border)]">
                    {visibleNotes.map((note) => (
                      <li
                        key={note.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        {editingId === note.id ? (
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <input
                              type="text"
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleSaveEdit(note.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              aria-label={`Editar texto de "${note.text}"`}
                              autoFocus
                              className="min-w-0 flex-1 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-2.5 py-1.5 text-sm text-[var(--text-dark-primary)] focus:border-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(note.id)}
                              aria-label="Salvar edição"
                              className="rounded-lg p-1.5 text-[var(--role-habit)] hover:bg-[var(--surface-dark-elevated)]"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancelar edição"
                              className="rounded-lg p-1.5 text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)]"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex min-w-0 items-center gap-3">
                              <Checkbox
                                checked={note.completed}
                                onChange={() => toggleNote(note.id)}
                                label={`Marcar "${note.text}" como concluído`}
                              />
                              <span
                                className={`break-words text-sm ${
                                  note.completed
                                    ? "text-[var(--role-done)] line-through"
                                    : "text-[var(--text-dark-primary)]"
                                }`}
                              >
                                {note.text}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(note.id);
                                  setEditingText(note.text);
                                }}
                                aria-label={`Editar "${note.text}"`}
                                className="cursor-pointer rounded-lg p-1.5 text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeNote(note.id)}
                                aria-label={`Remover "${note.text}"`}
                                className="cursor-pointer rounded-lg p-1.5 text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
              Atalhos relacionados
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
              Acesse os módulos conectados ao seu fluxo.
            </p>

            <div className="mt-4 space-y-2.5">
              {relatedShortcuts.map((shortcut) => (
                <Link
                  key={shortcut.href}
                  href={shortcut.href}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    shortcut.highlighted
                      ? "border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] hover:border-white/30"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] hover:bg-[var(--surface-dark-elevated)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-dark-primary)]">
                        {shortcut.title}
                      </span>
                      <span className="tabular-nums text-xs text-[var(--text-dark-secondary)]">
                        {shortcut.countLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--text-dark-secondary)]">
                      {shortcut.description}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-dark-secondary)]" />
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
