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
import type { MindMapBranch } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { SemanticRole, SpaceIconName, SpaceNoteItem } from "@/shared/types/domain";
import { SpaceItemsSection } from "./SpaceItemsSection";

interface EspacoViewProps {
  slug: string;
}

const SPACE_META: Record<
  SpaceIconName,
  {
    label: string;
    role: SemanticRole;
    Icon: React.ComponentType<{ className?: string }>;
    description: string;
  }
> = {
  projetos: {
    label: "Projetos",
    role: "work",
    Icon: Calendar,
    description: "Reúna anotações, próximos passos e entregas deste projeto.",
  },
  ideias: {
    label: "Ideias",
    role: "focus",
    Icon: Lightbulb,
    description: "Capture rascunhos, referências e insights em um só lugar.",
  },
  metas: {
    label: "Metas",
    role: "habit",
    Icon: Target,
    description: "Acompanhe marcos e pequenas ações ligadas a este objetivo.",
  },
  leitura: {
    label: "Leitura",
    role: "personal",
    Icon: BookOpen,
    description: "Registre trechos, livros e materiais para consultar depois.",
  },
};

export function EspacoView({ slug }: EspacoViewProps) {
  const router = useRouter();
  const { state, updateNotes, changeSpaceIcon, deleteSpace } = useCaderno();
  const space = state.spaces.find((item) => item.slug === slug);
  const notes = space?.notes ?? [];
  const setNotes = (update: (notes: SpaceNoteItem[]) => SpaceNoteItem[]) => updateNotes(slug, update);
  const [draftNote, setDraftNote] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [noteFilter, setNoteFilter] = useState<"all" | "pending" | "done">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  const handleImportMarkdown = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const raw = await file.text();
    const imported: SpaceNoteItem[] = [];
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const checkedMatch = trimmed.match(/^-\s*\[([xX ])\]\s+(.*)$/);
      if (checkedMatch) {
        imported.push({
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: checkedMatch[2].trim(),
          completed: checkedMatch[1].toLowerCase() === "x",
        });
      } else {
        const clean = trimmed.replace(/^[-*]\s+/, "");
        if (clean) {
          imported.push({
            id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: clean,
            completed: false,
          });
        }
      }
    }
    if (imported.length) {
      setNotes((prev) => [...imported, ...prev]);
    }
    if (importRef.current) importRef.current.value = "";
  };

  if (!space) {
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

  const meta = SPACE_META[space.icon] ?? SPACE_META.projetos;
  const SpaceIcon = meta.Icon;

  const pendingTasks = state.tasks.filter((task) => !task.completed).length;
  const spaceTasksCount = state.tasks.filter((task) => task.spaceId === space.id).length;
  const totalIdeas = state.ideas.length;
  const spaceIdeasCount = state.ideas.filter((idea) => idea.spaceId === space.id).length;
  const activeGoals = state.goals.filter(
    (goal) => goal.current < goal.target
  ).length;
  const spaceGoalsCount = state.goals.filter((goal) => goal.spaceId === space.id).length;
  const totalLibrary = state.library.filter(l => !l.trashed && !l.archived).length;
  const spaceLibraryCount = state.library.filter(l => !l.trashed && !l.archived).filter((item) => item.spaceId === space.id).length;

  const relatedShortcuts = [
    {
      href: "/agenda",
      title: "Agenda",
      countLabel: spaceTasksCount ? `${spaceTasksCount} neste espaço` : `${pendingTasks} pendentes`,
      description: "Ver compromissos e tarefas programadas.",
      highlighted: space.icon === "projetos",
    },
    {
      href: "/ideias",
      title: "Ideias",
      countLabel: spaceIdeasCount ? `${spaceIdeasCount} neste espaço` : `${totalIdeas} salvas`,
      description: "Explorar notas rápidas e rascunhos.",
      highlighted: space.icon === "ideias",
    },
    {
      href: "/metas",
      title: "Metas",
      countLabel: spaceGoalsCount ? `${spaceGoalsCount} neste espaço` : `${activeGoals} em andamento`,
      description: "Acompanhar etapas e metas ativas.",
      highlighted: space.icon === "metas",
    },
    {
      href: "/biblioteca",
      title: "Biblioteca",
      countLabel: spaceLibraryCount ? `${spaceLibraryCount} neste espaço` : `${totalLibrary} materiais`,
      description: "Consultar documentos, livros e links.",
      highlighted: space.icon === "leitura",
    },
  ];

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftNote.trim();
    if (!trimmed) return;
    setNotes((prev) => [
      { id: `note-${Date.now()}`, text: trimmed, completed: false },
      ...prev,
    ]);
    setDraftNote("");
  };

  const handleToggleNote = (noteId: string) => {
    setNotes((prev) =>
      prev.map((note) =>
        note.id === noteId ? { ...note, completed: !note.completed } : note
      )
    );
  };

  const handleRemoveNote = (noteId: string) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId));
  };

  const handleSaveEdit = (noteId: string) => {
    const trimmed = editingText.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setNotes((prev) =>
      prev.map((note) => (note.id === noteId ? { ...note, text: trimmed } : note))
    );
    setEditingId(null);
  };

  const handleClearCompleted = () => {
    setNotes((prev) => prev.filter((note) => !note.completed));
  };

  const completedCount = notes.filter((note) => note.completed).length;
  const visibleNotes = notes.filter((note) => {
    if (noteFilter === "pending") return !note.completed;
    if (noteFilter === "done") return note.completed;
    return true;
  });

  const spaceTasks = state.tasks.filter((task) => task.spaceId === space.id);
  const spaceIdeas = state.ideas.filter((idea) => idea.spaceId === space.id);
  const spaceGoals = state.goals.filter((goal) => goal.spaceId === space.id);
  const spaceLibrary = state.library.filter(
    (item) => !item.trashed && !item.archived && item.spaceId === space.id
  );

  const spaceMapBranches: MindMapBranch[] = [
    {
      title: "Anotações",
      items: notes.slice(0, 6).map((n) => (n.completed ? `✓ ${n.text}` : n.text)),
    },
    ...(spaceTasks.length
      ? [
          {
            title: "Agenda",
            items: spaceTasks.slice(0, 6).map((t) => `${t.time} · ${t.title}`),
          },
        ]
      : []),
    ...(spaceIdeas.length
      ? [
          {
            title: "Ideias",
            items: spaceIdeas.slice(0, 6).map((i) => i.title),
          },
        ]
      : []),
    ...(spaceGoals.length
      ? [
          {
            title: "Metas",
            items: spaceGoals.slice(0, 6).map((g) => `${g.title} (${g.current}/${g.target})`),
          },
        ]
      : []),
    ...(spaceLibrary.length
      ? [
          {
            title: "Biblioteca",
            items: spaceLibrary.slice(0, 6).map((l) => l.title),
          },
        ]
      : []),
  ];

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
              <select value={space.icon} className="rounded-xl border border-white/15 bg-[var(--surface-dark-card)] p-2 text-white"
                onChange={event => changeSpaceIcon(slug, event.target.value as SpaceIconName)}>
                {Object.entries(SPACE_META).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
              </select>
            </label>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const md = [
                  `# ${space.name}`,
                  "",
                  meta.description,
                  "",
                  "## Anotações",
                  ...(notes.length
                    ? notes.map((n) => `- [${n.completed ? "x" : " "}] ${n.text}`)
                    : ["- Nenhuma anotação ainda."]),
                ].join("\n") + "\n";
                const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `${space.slug}.md`;
                link.click();
                URL.revokeObjectURL(url);
              }}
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
                deleteSpace(slug);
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

        <SpaceItemsSection spaceId={space.id} spaceName={space.name} />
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

            <form onSubmit={handleAddNote} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="space-quick-note" className="sr-only">
                Nova anotação ou item rápido
              </label>
              <input
                id="space-quick-note"
                type="text"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Adicionar anotação ou próximo passo..."
                className="min-w-0 flex-1 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3.5 py-2.5 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white focus:outline-none"
              />
              <Button variant="primary" type="submit">
                <Plus className="h-4 w-4" />
                Adicionar
              </Button>
            </form>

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
                      onClick={handleClearCompleted}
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
                                onChange={() => handleToggleNote(note.id)}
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
                                className="rounded-lg p-1.5 text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveNote(note.id)}
                                aria-label={`Remover "${note.text}"`}
                                className="rounded-lg p-1.5 text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
