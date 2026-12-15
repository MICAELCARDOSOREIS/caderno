"use client";

import {
  Ellipsis,
  LayoutGrid,
  List,
  PanelsTopLeft,
  Pin,
  Star,
} from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import { Badge, Button, Card } from "@/shared/ui";
import styles from "../library.module.css";
import { LIBRARY_TYPE_ROLE_MAP } from "../model/boardConstants";
import { readerLabel } from "../viewmodel/boardPresentation";

type Props = {
  trash: boolean;
  section: string;
  grid: boolean;
  selecting: boolean;
  checked: string[];
  allLength: number;
  itemsCountLabel: string;
  filteredItems: LibraryItem[];
  roots: Map<string, LibraryItem>;
  allChildren: Map<string, LibraryItem[]>;
  readerUrl: (item: LibraryItem) => string | undefined;
  onSetGrid: (grid: boolean) => void;
  onSetChecked: (ids: string[]) => void;
  onOpenAddModal: () => void;
  onNavigateBoard: (id: string, reading?: string) => void;
  onOpenItem: (id: string) => void;
  onRestoreFromTrash: (id: string) => void;
  onToggleFavorite: (item: LibraryItem) => void;
  onUnarchive: (id: string) => void;
  onOpenOptions: (id: string) => void;
};

export function BibliotecaCatalogTable({
  trash,
  section,
  grid,
  selecting,
  checked,
  allLength,
  itemsCountLabel,
  filteredItems,
  roots,
  allChildren,
  readerUrl,
  onSetGrid,
  onSetChecked,
  onOpenAddModal,
  onNavigateBoard,
  onOpenItem,
  onRestoreFromTrash,
  onToggleFavorite,
  onUnarchive,
  onOpenOptions,
}: Props) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 className="font-semibold">{trash ? "Lixeira" : "Materiais salvos"}</h2>
          <span className="text-xs text-[var(--text-dark-secondary)]">{itemsCountLabel}</span>
        </div>
        <div className={styles.tools}>
          <button
            title="Lista"
            aria-label="Lista"
            aria-pressed={!grid}
            onClick={() => onSetGrid(false)}
          >
            <List size={18} />
          </button>
          <button
            title="Grade"
            aria-label="Grade"
            aria-pressed={grid}
            onClick={() => onSetGrid(true)}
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
            {allLength
              ? "Experimente outro termo ou tipo de material."
              : "Salve livros, documentos e links para consultar depois."}
          </p>
          {!allLength && (
            <Button className="mt-5" onClick={onOpenAddModal}>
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
                <th className="py-3 pl-4 pr-6 text-right font-medium">Ação</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const parent = item.boardId && roots.get(item.boardId);
                const childPage = parent && item.studio?.kind === "page" ? item.id : "";
                const target =
                  parent ||
                  (!item.boardId &&
                    item.type !== "Link" &&
                    !item.archived &&
                    !item.trashed &&
                    item);
                const count = allChildren.get(item.id)?.length ?? 0;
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
                            onSetChecked(
                              e.target.checked
                                ? [...checked, item.id]
                                : checked.filter((id) => id !== item.id),
                            )
                          }
                        />
                      )}
                      <Badge role={LIBRARY_TYPE_ROLE_MAP[item.type]}>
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
                            backgroundImage: "url(" + JSON.stringify(item.cover) + ")",
                          }}
                        />
                      )}
                      {target && !trash ? (
                        <a
                          href={
                            "/biblioteca?" +
                            new URLSearchParams({
                              quadro: target.id,
                              ...(childPage ? { ler: childPage } : {}),
                            })
                          }
                          title={"Abrir quadro de " + target.title}
                          className={styles.documentTitle}
                          onClick={(event) => {
                            if (
                              event.metaKey ||
                              event.ctrlKey ||
                              event.shiftKey ||
                              event.altKey
                            ) {
                              return;
                            }
                            event.preventDefault();
                            onNavigateBoard(target.id, childPage);
                          }}
                        >
                          {item.title}
                        </a>
                      ) : item.studio ? (
                        item.title
                      ) : readerLabel(item) && !trash ? (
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
                          onClick={() => onOpenItem(item.id)}
                        >
                          {item.title}
                        </button>
                      )}
                      <div className="text-xs text-[var(--text-dark-secondary)]">
                        {[
                          parent && "Quadro de " + parent.title,
                          count > 0 &&
                            (item.trashed
                              ? `${count} ${count === 1 ? "item oculto" : "itens ocultos"} no quadro; restaure a raiz para recuperar o acesso`
                              : item.archived
                                ? `${count} ${count === 1 ? "item" : "itens"} no quadro; desarquive para abrir`
                                : count === 1
                                  ? "1 item no quadro"
                                  : count + " itens no quadro"),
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
                      {!trash &&
                        section === "Arquivados" &&
                        item.archived &&
                        !item.boardId &&
                        count > 0 && (
                          <Button
                            className="mt-2"
                            variant="secondary"
                            size="sm"
                            onClick={() => onUnarchive(item.id)}
                          >
                            Desarquivar quadro
                          </Button>
                        )}
                    </td>
                    <td className="py-4 px-4 align-middle text-xs text-[var(--text-dark-secondary)] tabular-nums whitespace-nowrap">
                      {item.addedLabel}
                    </td>
                    <td className="py-4 pl-2 pr-4 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center gap-1">
                        {trash ? (
                          <Button
                            variant="secondary"
                            onClick={() => onRestoreFromTrash(item.id)}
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
                              onClick={() => onToggleFavorite(item)}
                            >
                              <Star
                                size={16}
                                fill={item.favorite ? "currentColor" : "none"}
                              />
                            </button>
                            {target && (
                              <button
                                className={styles.boardLink}
                                onClick={() => onNavigateBoard(target.id, childPage)}
                                aria-label={"Abrir quadro de " + target.title}
                                title="Abrir quadro"
                              >
                                <PanelsTopLeft size={16} /> Quadro
                              </button>
                            )}
                            {item.studio ? null : readerLabel(item) ? (
                              !target && (
                                <a
                                  href={readerUrl(item)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--surface-dark-elevated)] px-3 text-sm font-medium hover:underline"
                                >
                                  {readerLabel(item)} <span aria-hidden="true">↗</span>
                                </a>
                              )
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => onOpenItem(item.id)}
                              >
                                Abrir →
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenOptions(item.id)}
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
  );
}
