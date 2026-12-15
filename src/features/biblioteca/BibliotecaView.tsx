"use client";
import { isBoardDocument } from "./BoardDocument";
import { LibraryBoard } from "./LibraryBoard";
import { LibraryReader } from "./LibraryReader";
import { Knowledge } from "./Knowledge";
import { CreateStudio } from "@/shared/ui/studio/Studio";
import { newDiagram, studioText } from "@/shared/lib/studio";
import { Vault } from "./Vault";

import React, { useEffect, useState } from "react";
import { readerLabel, useReaderLinks } from "./readerLinks";
import { matches, percent } from "./library";
import { readingStates } from "@/shared/types/domain";
import { Reviews } from "./Reviews";
import { Study } from "./Study";
import { Transfer } from "./Transfer";
import styles from "./library.module.css";
import {
  PanelsTopLeft,
  Ellipsis,
  SlidersHorizontal,
  Plus,
  Search,
  Trash2,
  Star,
  Pin,
  Archive,
  LayoutGrid,
  List,
} from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem, SemanticRole } from "@/shared/types/domain";
import { Badge, Button, Card, Modal } from "@/shared/ui";
import { AddLibraryItemModal } from "./AddLibraryItemModal";
import { LibraryItemDetailModal } from "./LibraryItemDetailModal";

type LibraryFilter = "Todos" | "Documentos" | "Livros" | "Links";

const FILTER_OPTIONS: {
  key: LibraryFilter;
  label: string;
  matchType?: LibraryItem["type"];
}[] = [
  { key: "Todos", label: "Todos" },
  { key: "Documentos", label: "Documentos", matchType: "Documento" },
  { key: "Livros", label: "Livros", matchType: "Livro" },
  { key: "Links", label: "Links", matchType: "Link" },
];

const TYPE_ROLE_MAP: Record<LibraryItem["type"], SemanticRole> = {
  Documento: "work",
  Livro: "personal",
  Link: "habit",
};

export function BibliotecaView() {
  const { state, addLibraryItem, updateLibraryItem, deleteLibraryItem } =
    useCaderno();
  const [activeFilter, setActiveFilter] = useState<LibraryFilter>("Todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const [section, setSection] = useState("Ativos");
  const [collection, setCollection] = useState("");
  const [tag, setTag] = useState("");
  const [order, setOrder] = useState("Adicionados");
  const [boardId, setBoardId] = useState("");
  const [readingId, setReadingId] = useState<string | null>("");
  const [grid, setGrid] = useState(false);
  const [checked, check] = useState<string[]>([]);
  const [optionsId, setOptionsId] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [study, setStudy] = useState(false);
  const [undo, setUndo] = useState("");
  const all = state.library;
  const readerUrl = useReaderLinks();
  const options = all.find(item => item.id === optionsId);
  const active = all.filter((i) => !i.archived && !i.trashed);
  const roots = new Map(active.filter(item => !item.boardId).map(item => [item.id, item]));
  const board = roots.get(boardId);
  const readingItem = board && active.find(item => item.id === readingId &&
    (item.id === board.id || item.boardId === board.id) && !isBoardDocument(item) && !item.sticky && !item.studio && readerLabel(item));
  const children = new Map<string, LibraryItem[]>();
  for (const item of active) {
    if (!item.boardId || !roots.has(item.boardId)) continue;
    const group = children.get(item.boardId) ?? [];
    group.push(item);
    children.set(item.boardId, group);
  }
  const selectedItem = all.find((i) => i.id === selected && !i.trashed) ?? null;
  const trash = section === "Lixeira";
  const library = all
    .filter((i) => {
      if (trash) return i.trashed;
      if (i.trashed) return false;
      if (section === "Arquivados") return i.archived;
      if (i.archived) return false;
      if (section === "Ativos" && !searchQuery.trim() && !collection && !tag && i.boardId && roots.has(i.boardId)) return false;
      if (section === "Favoritos") return i.favorite;
      if (section === "Recentes") return i.accessed;
      return section === "Ativos" || section === i.reading;
    })
    .filter(
      (i) =>
        (!collection || i.collection === collection || i.collection?.startsWith(collection + "/")) &&
        (!tag || i.tags?.includes(tag)) &&
        matches(i, searchQuery),
    );
  const counts = {
    Todos: library.length,
    Documentos: library.filter((i) => i.type === "Documento").length,
    Livros: library.filter((i) => i.type === "Livro").length,
    Links: library.filter((i) => i.type === "Link").length,
  };
  const type = FILTER_OPTIONS.find((o) => o.key === activeFilter)?.matchType;
  const filteredItems = library
    .filter((i) => !type || type === i.type)
    .sort((a, b) => {
      if (section === "Recentes" || order === "Último acesso")
        return (b.accessed || 0) - (a.accessed || 0);
      return (
        Number(!!b.pinned) - Number(!!a.pinned) ||
        (order === "Título" ? a.title.localeCompare(b.title, "pt-BR") : 0)
      );
    });
  const collections = [
    ...new Set(all.flatMap(i => i.collection?.split("/").map((_,n,parts) => parts.slice(0,n+1).join("/")) ?? []).filter(Boolean)),
  ];
  const tags = [...new Set(all.flatMap((i) => i.tags ?? []))];
  const reading = active
    .filter((i) => i.reading === "Lendo")
    .sort((a, b) => (b.accessed || 0) - (a.accessed || 0));
  function open(id: string) {
    setSelected(id);
    updateLibraryItem(id, { accessed: Date.now() });
  }
  function navigate(id: string, reading = "", replace = false) {
    const params = new URLSearchParams();
    if (id) params.set("quadro", id);
    if (reading) params.set("ler", reading);
    const url = id ? "/biblioteca?" + params : "/biblioteca";
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(reading && boardId === id ? { fromLibraryBoard: true } : null, "", url);
    setBoardId(id);
    setReadingId(reading);
    if (reading || (id && !replace)) updateLibraryItem(reading || id, { accessed: Date.now() });
    document.querySelector("main")?.scrollIntoView?.();
  }
  useEffect(() => {
    function syncLocation() {
      const params = new URLSearchParams(location.search);
      setBoardId(params.get("quadro") || "");
      setReadingId(params.get("ler") || "");
      setSelected(params.get("item") || "");
      setOptionsId("");
      setAddModalOpen(false);
    }
    syncLocation();
    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, []);
  function reset() {
    setSection("Ativos");
    setCollection("");
    setTag("");
    setActiveFilter("Todos");
    setSearchQuery("");
    check([]);
    setSelecting(false);
    setOrder("Adicionados");
  }
  const sources = filteredItems.filter((i) => checked.includes(i.id));
  const filterLabels = [section !== "Ativos" && section, collection, tag && "#" + tag].filter(Boolean);
  const clear =
    section === "Ativos" &&
    !collection &&
    !tag &&
    !searchQuery &&
    activeFilter === "Todos";
  const itemsCountLabel =
    filteredItems.length === 1 ? "1 item" : `${filteredItems.length} itens`;

  return (
    <AppShell
      breadcrumb={board ? "Biblioteca / " + board.title : "Biblioteca"}
      primaryAction={
        <Button variant="primary" onClick={() => setAddModalOpen(true)}>
          <Plus className="h-4 w-4" />
          {board ? "Adicionar ao quadro" : "Adicionar item"}
        </Button>
      }
    >
      {board ? (
        readingItem ? <LibraryReader id={readingItem.id} onBack={() => {
          if (window.history.state?.fromLibraryBoard) window.history.back();
          else navigate(board.id, "", true);
        }} /> :
        <LibraryBoard
          key={board.id}
          documentItem={board}
          items={[board, ...(children.get(board.id) ?? [])]}
          read={id => navigate(board.id, id)}
          open={open}
          pageId={readingId === null ? "" : readingId || board.id}
          closePage={() => {
            if (readingId) navigate(board.id, "", true);
            setReadingId(null);
          }}
          options={setOptionsId}
          add={() => setAddModalOpen(true)}
          catalog={() => navigate("")}
        />
      ) : (
      <div className={styles.catalog}>
        <header className={styles.heading}>
          <div>
            <h1>Biblioteca</h1>
            <p>Abra um documento para organizar notas, mapas e arquivos no quadro dele.</p>
          </div>
          <div className="flex flex-wrap gap-2"><Knowledge /><Vault /><Reviews /></div>
        </header>
        <CreateStudio
          attach={() => setAddModalOpen(true)}
          onCreatePage={(title, studio) => {
            const id = addLibraryItem({ title, studio, content: studioText(studio), type: "Documento", subtitle: "Página em blocos" });
            navigate(id);
          }}
          onCreateMap={() => {
            const data = newDiagram();
            const id = addLibraryItem({
              title: "Novo mapa",
              studio: data,
              content: studioText(data),
              type: "Documento",
              subtitle: "Mapa mental",
            });
            navigate(id);
          }}
        />

        {clear && reading.length > 0 && (
          <section>
            <h2 className="mb-3 font-semibold">Continuar lendo</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {reading.slice(0, 3).map((i) => {
                const root = roots.get(i.boardId || i.id);
                const inline = root && !i.sticky && readerLabel(i);
                return (
                <a
                  key={i.id}
                  className="min-w-0 cursor-pointer rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 text-left hover:border-[var(--text-dark-muted)]"
                  href={inline ? "/biblioteca?" + new URLSearchParams({ quadro: root.id, ler: i.id }) :
                    readerUrl(i) || `/biblioteca?item=${encodeURIComponent(i.id)}`}
                  target={!inline && readerLabel(i) ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  onClick={(event) => {
                    if (inline && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                      event.preventDefault();
                      navigate(root.id, i.id);
                    } else if (!readerLabel(i)) {
                      event.preventDefault();
                      open(i.id);
                    }
                  }}
                >
                  <span className="block truncate">{i.title}</span>
                  <span className="text-xs">
                    {i.pages
                      ? "Página " + (i.page || 1) + " de " + i.pages + " · "
                      : ""}
                    {percent(i)}%
                  </span>
                  <progress
                    aria-label={i.title}
                    className="block mt-2 h-1 w-full accent-current"
                    max={100}
                    value={percent(i)}
                  />
                </a>
                );
              })}
            </div>
          </section>
        )}
        <div className="space-y-4">
          <div hidden={!all.length}>
            <nav aria-label="Tipos de material" className={styles.types}>
              {FILTER_OPTIONS.map((option) => {
                const isActive = activeFilter === option.key;
                const count = counts[option.key];

                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => { setActiveFilter(option.key); check([]); }}
                  >
                    {option.label} <span>{count}</span>
                  </button>
                );
              })}
            </nav>
            <datalist id="existing-collections">
              {collections.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          {/* Área principal: Busca + Materiais salvos */}
          <div className="min-w-0 space-y-4">
            {all.length > 0 && <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dark-secondary)]"
              />
              <input
                type="search"
                aria-label="Buscar na Biblioteca"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); check([]); }}
                placeholder="Buscar por título, autor, conteúdo ou etiqueta…"
                className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] py-2.5 pl-11 pr-4 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/30 focus:outline-none"
              />
            </div>

              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="library-filters"
                onClick={() => setFiltersOpen(!filtersOpen)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--surface-dark-border)] px-3 text-sm hover:bg-[var(--surface-dark-card)] aria-expanded:bg-[var(--surface-dark-elevated)]"
              >
                <SlidersHorizontal size={16} aria-hidden="true" /> Filtros
              </button>
            </div>}
            <div id="library-filters" hidden={!filtersOpen || !all.length}>
              <div className={styles.fields}>
              <label>
                Exibir
                <select
                  value={section}
                  onChange={(e) => {
                    check([]);
                    setSelecting(false);
                    setSection(e.target.value);
                  }}
                >
                  {[
                    "Ativos",
                    "Favoritos",
                    "Recentes",
                    ...readingStates,
                    "Arquivados",
                    "Lixeira",
                  ].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <label>
                Pasta ou coleção
                <select
                  value={collection}
                  onChange={(e) => setCollection(e.target.value)}
                >
                  <option value="">Todas</option>
                  {collections.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Etiqueta
                <select value={tag} onChange={(e) => setTag(e.target.value)}>
                  <option value="">Todas</option>
                  {tags.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
                <label>
                  Ordenar por
              <select
                aria-label="Ordenar"
                value={section === "Recentes" ? "Último acesso" : order}
                disabled={section === "Recentes"}
                onChange={(e) => setOrder(e.target.value)}
              >
                {["Adicionados", "Título", "Último acesso"].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
                </label>
              </div>
            </div>
            {(!clear || order !== "Adicionados") && (
              <div className="flex flex-wrap gap-3 text-sm text-[var(--text-dark-secondary)]">
                <span className="break-all empty:hidden">{filterLabels.join(" · ")}</span>
                <button className="cursor-pointer underline underline-offset-4" onClick={reset}>Limpar filtros</button>
              </div>
            )}
            {selecting && !trash && (
              <div className={styles.tools}>
                <p className="flex-1 text-sm">Marque os materiais que quer estudar.</p>
                <button disabled={!sources.length} onClick={() => setStudy(true)}>
                  Estudar seleção ({sources.length})
                </button>
                <button onClick={() => { setSelecting(false); check([]); }}>Cancelar</button>
              </div>
            )}
            {undo && (
              <p role="status">
                Movido para a lixeira.{" "}
                <button
                  className="underline"
                  onClick={() => {
                    updateLibraryItem(undo, { trashed: false });
                    setUndo("");
                  }}
                >
                  Desfazer
                </button>
              </p>
            )}
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <h2 className="font-semibold">{trash ? "Lixeira" : "Materiais salvos"}</h2>
                  <span className="text-xs text-[var(--text-dark-secondary)]">{itemsCountLabel}</span>
                </div>
                <div className={styles.tools}>
              <button
                title="Lista" aria-label="Lista"
                aria-pressed={!grid}
                onClick={() => setGrid(false)}
              >
                <List size={18} />
              </button>
              <button
                title="Grade" aria-label="Grade"
                aria-pressed={grid}
                onClick={() => setGrid(true)}
              >
                <LayoutGrid size={18} />
              </button>
                </div>
              </div>
              {filteredItems.length === 0 ? (
                <div className="border-t border-[var(--surface-dark-border)] px-6 py-12 text-center">
                  <p className="text-sm font-medium text-[var(--text-dark-primary)]">
                    Nenhum material encontrado.
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-dark-secondary)]">
                    {state.library.length
                      ? "Experimente outro termo ou tipo de material."
                      : "Salve livros, documentos e links para consultar depois."}
                  </p>
                  {!state.library.length && (
                    <Button
                      className="mt-5"
                      onClick={() => setAddModalOpen(true)}
                    >
                      Salvar primeiro material
                    </Button>
                  )}
                </div>
              ) : (
                <div className={styles.results}>
                  <table
                    className={
                      "library-table w-full border-collapse text-left " +
                      (grid ? styles.grid : styles.list)
                    }
                  >
                    <thead>
                      <tr className="border-t border-[var(--surface-dark-border)] text-xs text-[var(--text-dark-secondary)]">
                        <th className="py-3 pl-4 pr-2 font-medium">Tipo</th>
                        <th className="py-3 px-4 font-medium">Material</th>
                        <th className="py-3 px-4 font-medium">Adicionado</th>
                        <th className="py-3 pl-4 pr-6 text-right font-medium">
                          Ação
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => {
                        const parent = item.boardId && roots.get(item.boardId);
                        const childPage = parent && item.studio?.kind === "page" ? item.id : "";
                        const target = parent || (!item.boardId && item.type !== "Link" && !item.archived && !item.trashed && item);
                        const count = children.get(item.id)?.length ?? 0;
                        return (
                        <tr
                          key={item.id}
                          className="border-t border-[var(--surface-dark-border)] transition-colors hover:bg-[var(--surface-dark-elevated)]/40"
                        >
                          <td className="py-4 pl-4 pr-2 align-middle whitespace-nowrap">
                            {selecting && !trash && (
                              <input
                                className="mr-2 accent-current"
                                type="checkbox"
                                aria-label={"Selecionar " + item.title}
                                checked={checked.includes(item.id)}
                                onChange={(e) =>
                                  check(
                                    e.target.checked
                                      ? [...checked, item.id]
                                      : checked.filter((id) => id !== item.id),
                                  )
                                }
                              />
                            )}
                            <Badge role={TYPE_ROLE_MAP[item.type]}>
                              {item.sticky
                                ? "Nota"
                                : item.studio?.kind === "map"
                                  ? "Mapa mental"
                                  : item.studio?.kind === "mermaid"
                                    ? "Diagrama"
                                    : item.studio?.kind === "sketch"
                                      ? "Desenho"
                                      : item.studio?.kind === "table"
                                        ? "Tabela"
                                        : item.studio?.kind === "kanban"
                                          ? "Kanban"
                                          : item.studio?.kind === "timeline"
                                            ? "Roadmap"
                                            : item.studio
                                              ? "Página"
                                              : item.type}
                            </Badge>
                          </td>
                          <td className="py-4 px-4 align-middle [overflow-wrap:anywhere]">
                            {item.cover && /^https:\/\//i.test(item.cover) && (
                              <span
                                className="float-left mr-3 block h-16 w-11 rounded bg-cover bg-center"
                                style={{
                                  backgroundImage:
                                    "url(" + JSON.stringify(item.cover) + ")",
                                }}
                              />
                            )}
                            {target && !trash ? (
                              <a
                                href={"/biblioteca?" + new URLSearchParams({ quadro: target.id, ...(childPage ? { ler: childPage } : {}) })}
                                title={"Abrir quadro de " + target.title}
                                className={styles.documentTitle}
                                onClick={event => {
                                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                                  event.preventDefault();
                                  navigate(target.id, childPage);
                                }}
                              >
                                {item.title}
                              </a>
                            ) : item.studio ? item.title : readerLabel(item) && !trash ? (
                              <a
                                href={readerUrl(item)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Ler em nova aba"
                                className="text-sm font-medium hover:underline [overflow-wrap:anywhere]"
                              >
                                {item.title}
                              </a>
                            ) : (
                            <button
                              disabled={trash}
                              className="cursor-pointer text-left text-sm font-medium [overflow-wrap:anywhere]"
                              onClick={() => open(item.id)}
                            >
                              {item.title}
                            </button>
                            )}
                            <div className="text-xs text-[var(--text-dark-secondary)]">
                              {[
                                parent && "Quadro de " + parent.title,
                                count > 0 && (count === 1 ? "1 item no quadro" : count + " itens no quadro"),
                                item.collection,
                                item.reading,
                                item.tags?.map((t) => "#" + t).join(" "),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
                              {item.subtitle !== "Material salvo na biblioteca" && item.subtitle}
                              {item.url && /^https?:\/\//i.test(item.url) && (
                                <span className="mt-1 block truncate text-[var(--text-dark-primary)]">
                                  {item.url.split("/")[2]}
                                </span>
                              )}
                            </p>
                          </td>
                          <td className="py-4 px-4 align-middle text-xs text-[var(--text-dark-secondary)] tabular-nums whitespace-nowrap">
                            {item.addedLabel}
                          </td>
                          <td className="py-4 pl-2 pr-4 text-right align-middle whitespace-nowrap">
                            <div className="inline-flex flex-wrap items-center gap-1">
                              {trash ? (
                                <Button
                                  variant="secondary"
                                  onClick={() => {
                                    updateLibraryItem(item.id, {
                                      trashed: false,
                                    });
                                    setUndo("");
                                  }}
                                >
                                  Restaurar
                                </Button>
                              ) : (
                                <>
                                  {item.pinned && <Pin size={14} aria-label="Fixado" />}
                                  <button
                                    title={item.favorite ? "Remover dos favoritos" : "Favoritar"}
                                    aria-label={"Favoritar " + item.title}
                                    aria-pressed={!!item.favorite}
                                    className="grid size-9 cursor-pointer place-items-center rounded-lg text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)]"
                                    onClick={() => updateLibraryItem(item.id, { favorite: !item.favorite })}
                                  >
                                    <Star size={16} fill={item.favorite ? "currentColor" : "none"} />
                                  </button>
                                  {target && (
                                    <button className={styles.boardLink} onClick={() => navigate(target.id, childPage)}
                                      aria-label={"Abrir quadro de " + target.title} title="Abrir quadro">
                                      <PanelsTopLeft size={16} /> Quadro
                                    </button>
                                  )}
                                  {item.studio ? null : readerLabel(item) ? !target && (
                                    <a
                                      href={readerUrl(item)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--surface-dark-elevated)] px-3 text-sm font-medium hover:underline"
                                    >
                                      {readerLabel(item)} <span aria-hidden="true">↗</span>
                                    </a>
                                  ) : (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => open(item.id)}
                                  >
                                    Abrir →
                                  </Button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setOptionsId(item.id)}
                                    aria-label={`Mais opções de ${item.title}`}
                                    title="Mais opções"
                                    className="grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-[var(--surface-dark-elevated)]"
                                  >
                                    <Ellipsis size={18} aria-hidden="true" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--text-dark-secondary)]">
              {!trash && !selecting && filteredItems.length > 0 && (
                <>
                  <button className="cursor-pointer hover:underline" onClick={() => setSelecting(true)}>
                    Selecionar para estudar
                  </button>
                  <button className="cursor-pointer hover:underline" onClick={() => setStudy(true)}>
                    Buscar com IA
                  </button>
                </>
              )}
              <Transfer />
            </div>
          </div>
        </div>
      </div>

      )}
      {options && (
        <Modal open title={options.title} onClose={() => setOptionsId("")}>
          <div className={styles.actions}>
            <button onClick={() => {
              setOptionsId("");
              open(options.id);
            }}>
              Detalhes e anotações
            </button>
            <button onClick={() => {
              updateLibraryItem(options.id, { pinned: !options.pinned });
              setOptionsId("");
            }}>
              <Pin size={17} /> {options.pinned ? "Desafixar" : "Fixar no topo"}
            </button>
            <button onClick={() => {
              if (options.id === board?.id) navigate("");
              updateLibraryItem(options.id, { archived: !options.archived });
              setOptionsId("");
            }}>
              <Archive size={17} /> {options.archived ? "Desarquivar" : "Arquivar"}
            </button>
            <button onClick={() => {
              if (options.id === board?.id) navigate("");
              deleteLibraryItem(options.id);
              setUndo(options.id);
              setOptionsId("");
            }}>
              <Trash2 size={17} /> Mover para a lixeira
            </button>
          </div>
        </Modal>
      )}
      <AddLibraryItemModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={(input) => {
          if (!board) reset();
          addLibraryItem({ ...input, boardId: board?.id });
        }}
      />

      {study && (
        <Study
          items={sources.length ? sources : filteredItems}
          search={!sources.length}
          close={() => setStudy(false)}
          open={(id) => {
            setStudy(false);
            open(id);
          }}
        />
      )}
      <LibraryItemDetailModal
        item={selectedItem}
        readerUrl={selectedItem ? readerUrl(selectedItem) : undefined}
        onRead={selectedItem && !selectedItem.studio && !selectedItem.sticky &&
          roots.has(selectedItem.boardId || selectedItem.id) && readerLabel(selectedItem) ? () => {
            setSelected("");
            navigate(selectedItem.boardId || selectedItem.id, selectedItem.id);
          } : undefined}
        onClose={() => setSelected("")}
        onUpdate={updateLibraryItem}
      />
    </AppShell>
  );
}
