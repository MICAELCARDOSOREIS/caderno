"use client";

import { useState } from "react";
import { Copy, FolderInput, Pencil, Upload, LayoutGrid, List, Archive, Pin, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { AppShell } from "@/features/shell";
import { readingStates } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";
import styles from "../library.module.css";
import { LIBRARY_FILTER_OPTIONS } from "../model/boardConstants";
import { percent, readerLabel } from "../viewmodel/boardPresentation";
import { useBibliotecaViewModel } from "../viewmodel/useBibliotecaViewModel";
import { AddLibraryItemModal } from "./AddLibraryItemModal";
import { BibliotecaCatalogTable } from "./BibliotecaCatalogTable";
import { Knowledge } from "./Knowledge";
import { LibraryBoard } from "./LibraryBoard";
import { LibraryItemDetailModal } from "./LibraryItemDetailModal";
import { LibraryReader } from "./LibraryReader";
import { Reviews } from "./Reviews";
import { Study } from "./Study";
import { Transfer } from "./Transfer";
import { Vault } from "./Vault";

export function BibliotecaView() {
  const [form, setForm] = useState<"Novo quadro" | "Renomear" | "Mover para pasta" | null>(null);
  const [vm, actions] = useBibliotecaViewModel();
  const {
    all,
    activeFilter,
    searchQuery,
    addModalOpen,
    section,
    collection,
    tag,
    order,
    grid,
    checked,
    filtersOpen,
    selecting,
    study,
    undo,
    fileUsage,
    fileUsageError,
    purgingTrash,
    purgeMessage,
    options,
    board,
    readingItem,
    selectedItem,
    trash,
    sources,
    filterLabels,
    clear,
    itemsCountLabel,
    roots,
    allChildren,
    filteredItems,
    counts,
    collections,
    tags,
    reading,
    purgeableItems,
    purgeableFileIds,
  } = vm;

  function handleEmptyTrashClick() {
    if (!purgeableItems.length || purgingTrash) return;
    const confirmed = window.confirm(
      `Excluir permanentemente ${purgeableItems.length} ${purgeableItems.length === 1 ? "item" : "itens"} da lixeira e ${purgeableFileIds.length} ${purgeableFileIds.length === 1 ? "anexo" : "anexos"} recuperáveis? Itens dentro de quadros na lixeira também serão excluídos. Esta ação não pode ser desfeita.`,
    );
    if (confirmed) {
      void actions.emptyTrash();
    }
  }

  return (
    <AppShell
      breadcrumb={board ? "Biblioteca / " + board.title : "Biblioteca"}
      primaryAction={board && (
        <Button onClick={() => actions.navigateBoard("")}>Catálogo</Button>
      )}
    >
      {board ? (
        readingItem ? (
          <LibraryReader
            id={readingItem.id}
            onBack={() => {
              if (window.history.state?.fromLibraryBoard) window.history.back();
              else actions.navigateBoard(board.id, "", true);
            }}
          />
        ) : (
          <LibraryBoard key={board.id} board={board} />
        )
      ) : (
        <div className={styles.catalog}>
          <header className={styles.heading}>
            <h1>Biblioteca</h1>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => setForm("Novo quadro")}>
                <Plus size={17} /> Novo quadro
              </Button>
              <Button onClick={() => actions.setAddModalOpen(true)}>
                <Upload size={16} /> Importar
              </Button>
            </div>
          </header>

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
                      href={
                        inline
                          ? "/biblioteca?" + new URLSearchParams({ quadro: root.id, ler: i.id })
                          : actions.readerUrl(i) || `/biblioteca?item=${encodeURIComponent(i.id)}`
                      }
                      target={!inline && readerLabel(i) ? "_blank" : undefined}
                      rel="noopener noreferrer"
                      onClick={(event) => {
                        if (
                          inline &&
                          !event.metaKey &&
                          !event.ctrlKey &&
                          !event.shiftKey &&
                          !event.altKey
                        ) {
                          event.preventDefault();
                          actions.navigateBoard(root.id, i.id);
                        } else if (!readerLabel(i)) {
                          event.preventDefault();
                          actions.openItem(i.id);
                        }
                      }}
                    >
                      <span className="block truncate">{i.title}</span>
                      <span className="text-xs">
                        {i.pages ? "Página " + (i.page || 1) + " de " + i.pages + " · " : ""}
                        {percent(i)}%
                      </span>
                      <progress
                        aria-label={i.title}
                        className="mt-2 block h-1 w-full accent-current"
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
            <div className="min-w-0 space-y-4">
              {all.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dark-secondary)]"
                    />
                    <input
                      type="search"
                      aria-label="Buscar na Biblioteca"
                      value={searchQuery}
                      onChange={(e) => actions.setSearchQuery(e.target.value)}
                      placeholder="Buscar…"
                      className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] py-2.5 pl-11 pr-4 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/30 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    aria-label="Filtros"
                    aria-expanded={filtersOpen}
                    aria-controls="library-filters"
                    onClick={() => actions.setFiltersOpen(!filtersOpen)}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--surface-dark-border)] px-3 text-sm hover:bg-[var(--surface-dark-card)] aria-expanded:bg-[var(--surface-dark-elevated)]"
                  >
                    <SlidersHorizontal size={16} aria-hidden="true" /> <span className="hidden sm:inline">Filtros</span>
                  </button>
                  <div className={styles.viewSwitch}>
                    <button aria-label="Lista" title="Lista" aria-pressed={!grid} onClick={() => actions.setGrid(false)}><List size={17} /></button>
                    <button aria-label="Grade" title="Grade" aria-pressed={grid} onClick={() => actions.setGrid(true)}><LayoutGrid size={17} /></button>
                  </div>
                </div>
              )}
              <div hidden={!all.length}>
                <nav aria-label="Tipos de material" className={styles.types}>
                  {LIBRARY_FILTER_OPTIONS.map((option) => {
                    const isActive = activeFilter === option;
                    const count = counts[option];

                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => actions.setActiveFilter(option)}
                      >
                        {option} <span>{count}</span>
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

              <div id="library-filters" hidden={!filtersOpen || !all.length}>
                <div className={styles.fields}>
                  <label>
                    Exibir
                    <select
                      value={section}
                      onChange={(e) => actions.setSection(e.target.value)}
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
                      onChange={(e) => actions.setCollection(e.target.value)}
                    >
                      <option value="">Todas</option>
                      {collections.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Etiqueta
                    <select value={tag} onChange={(e) => actions.setTag(e.target.value)}>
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
                      onChange={(e) => actions.setOrder(e.target.value)}
                    >
                      {["Adicionados", "Última edição", "Título", "Último acesso"].map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              {trash && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--surface-dark-border)] px-4 py-3">
                  <div className="min-w-0 flex-1 text-xs text-[var(--text-dark-secondary)]">
                    {fileUsage ? (
                      <>
                        <p>
                          Anexos: {(fileUsage.usedBytes / 1024 ** 2).toFixed(1)} de{" "}
                          {(fileUsage.quotaBytes / 1024 ** 2).toFixed(0)} MB
                          {" · "}
                          {(fileUsage.reclaimableBytes / 1024 ** 2).toFixed(1)} MB recuperáveis
                        </p>
                        <progress
                          className="mt-1 h-1.5 w-full accent-[var(--role-work)]"
                          aria-label="Uso da cota de anexos"
                          value={fileUsage.usedBytes}
                          max={fileUsage.quotaBytes}
                        />
                      </>
                    ) : (
                      <p role={fileUsageError ? "status" : undefined}>
                        {fileUsageError || "Consultando a cota dos anexos…"}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="secondary"
                    disabled={!purgeableItems.length || purgingTrash}
                    onClick={handleEmptyTrashClick}
                  >
                    {purgingTrash ? "Esvaziando…" : "Esvaziar lixeira"}
                  </Button>
                  {purgeMessage && (
                    <p className="basis-full text-xs" role="status">
                      {purgeMessage}
                    </p>
                  )}
                </div>
              )}
              {(!clear || order !== "Adicionados") && (
                <div className="flex flex-wrap gap-3 text-sm text-[var(--text-dark-secondary)]">
                  <span className="break-all empty:hidden">{filterLabels.join(" · ")}</span>
                  <button
                    className="cursor-pointer underline underline-offset-4"
                    onClick={actions.resetFilters}
                  >
                    Limpar filtros
                  </button>
                </div>
              )}
              {selecting && !trash && (
                <div className={styles.tools}>
                  <p className="flex-1 text-sm">Marque os materiais que quer estudar.</p>
                  <button disabled={!sources.length} onClick={() => actions.setStudy(true)}>
                    Estudar seleção ({sources.length})
                  </button>
                  <button
                    onClick={() => {
                      actions.setSelecting(false);
                      actions.setChecked([]);
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              )}
              {undo && (
                <p role="status">
                  Movido para a lixeira.{" "}
                  <button
                    className="underline"
                    onClick={() => actions.restoreFromTrash(undo)}
                  >
                    Desfazer
                  </button>
                </p>
              )}
              <BibliotecaCatalogTable
                trash={trash}
                section={section}
                grid={grid}
                selecting={selecting}
                checked={checked}
                allLength={all.length}
                itemsCountLabel={itemsCountLabel}
                filteredItems={filteredItems}
                roots={roots}
                allChildren={allChildren}
                readerUrl={actions.readerUrl}
                onSetChecked={actions.setChecked}
                onOpenAddModal={() => actions.setAddModalOpen(true)}
                onNavigateBoard={actions.navigateBoard}
                onOpenItem={actions.openItem}
                onRestoreFromTrash={actions.restoreFromTrash}
                onToggleFavorite={actions.toggleFavorite}
                onUnarchive={(id) => actions.updateLibraryItem(id, { archived: false })}
                onOpenOptions={actions.setOptionsId}
              />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--text-dark-secondary)]">
                {!trash && !selecting && filteredItems.length > 0 && (
                  <>
                    <button
                      className="cursor-pointer hover:underline"
                      onClick={() => actions.setSelecting(true)}
                    >
                      Selecionar para estudar
                    </button>
                    <button
                      className="cursor-pointer hover:underline"
                      onClick={() => actions.setStudy(true)}
                    >
                      Buscar com IA
                    </button>
                  </>
                )}
                <Reviews />
                <details className="basis-full">
                  <summary className="w-fit cursor-pointer">Ferramentas</summary>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <Knowledge />
                    <Vault />
                    <Transfer />
                  </div>
                </details>
              </div>
            </div>
          </div>
        </div>
      )}
      {form && (
        <Modal open title={form} onClose={() => setForm(null)}>
          <form className="space-y-5" onSubmit={event => {
            event.preventDefault();
            const value = String(new FormData(event.currentTarget).get("value") ?? "").trim();
            if (form !== "Mover para pasta" && !value) return;
            if (form === "Novo quadro") actions.createBoard(value);
            else if (options) {
              actions.updateLibraryItem(options.id, form === "Renomear" ? { title: value } : { collection: value });
              actions.setOptionsId("");
            }
            setForm(null);
          }}>
            <label className={styles.fields} style={{display:"block"}}>
              {form === "Mover para pasta" ? "Pasta (deixe em branco para remover)" : "Nome"}
              <input name="value" autoFocus required={form !== "Mover para pasta"} maxLength={180}
                pattern={form === "Mover para pasta" ? undefined : ".*\\S.*"}
                list={form === "Mover para pasta" ? "existing-collections" : undefined}
                defaultValue={form === "Renomear" ? options?.title : options?.collection} />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" onClick={() => setForm(null)}>Cancelar</Button>
              <Button type="submit" variant="primary">{form === "Novo quadro" ? "Criar quadro" : "Salvar"}</Button>
            </div>
          </form>
        </Modal>
      )}
      {options && !form && (
        <Modal open title={options.title} onClose={() => actions.setOptionsId("")}>
          <div className={styles.actions}>
            <button
              onClick={() => {
                actions.setOptionsId("");
                actions.openItem(options.id);
              }}
            >
              Detalhes e anotações
            </button>
            <button onClick={() => setForm("Renomear")}><Pencil size={17} /> Renomear</button>
            <button onClick={() => actions.duplicateItem(options)}><Copy size={17} /> Duplicar</button>
            <button onClick={() => setForm("Mover para pasta")}><FolderInput size={17} /> Mover para pasta</button>
            <button onClick={() => actions.togglePin(options)}>
              <Pin size={17} /> {options.pinned ? "Desafixar" : "Fixar no topo"}
            </button>
            <button onClick={() => actions.toggleArchive(options)}>
              <Archive size={17} /> {options.archived ? "Desarquivar" : "Arquivar"}
            </button>
            <button onClick={() => actions.moveToTrash(options)}>
              <Trash2 size={17} /> Mover para a lixeira
            </button>
          </div>
        </Modal>
      )}
      <AddLibraryItemModal
        open={addModalOpen}
        onClose={() => actions.setAddModalOpen(false)}
        onAdd={actions.addItem}
      />

      {study && (
        <Study
          items={sources.length ? sources : filteredItems}
          search={!sources.length}
          close={() => actions.setStudy(false)}
          open={(id) => {
            actions.setStudy(false);
            actions.openItem(id);
          }}
        />
      )}
      <LibraryItemDetailModal
        item={selectedItem}
        readerUrl={selectedItem ? actions.readerUrl(selectedItem) : undefined}
        onRead={
          selectedItem &&
          !selectedItem.studio &&
          !selectedItem.sticky &&
          roots.has(selectedItem.boardId || selectedItem.id) &&
          readerLabel(selectedItem)
            ? () => {
                actions.setSelected("");
                actions.navigateBoard(selectedItem.boardId || selectedItem.id, selectedItem.id);
              }
            : undefined
        }
        onClose={() => actions.setSelected("")}
        onUpdate={actions.updateLibraryItem}
      />
    </AppShell>
  );
}
