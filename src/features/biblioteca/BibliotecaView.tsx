"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/features/shell";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem, SemanticRole } from "@/shared/types/domain";
import { Badge, Button, Card } from "@/shared/ui";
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
  const { state, addLibraryItem, updateLibraryItem, deleteLibraryItem } = useCaderno();
  const [activeFilter, setActiveFilter] = useState<LibraryFilter>("Todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<LibraryItem | null>(null);

  const counts = useMemo(() => {
    const library = state.library;
    return {
      Todos: library.length,
      Documentos: library.filter((item) => item.type === "Documento").length,
      Livros: library.filter((item) => item.type === "Livro").length,
      Links: library.filter((item) => item.type === "Link").length,
    };
  }, [state.library]);

  const filteredItems = useMemo(() => {
    const filterDef = FILTER_OPTIONS.find((f) => f.key === activeFilter);
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return state.library.filter((item) => {
      if (filterDef?.matchType && item.type !== filterDef.matchType) {
        return false;
      }
      if (!normalizedQuery) return true;

      return (
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.subtitle.toLowerCase().includes(normalizedQuery) ||
        item.type.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [state.library, activeFilter, searchQuery]);

  const itemsCountLabel =
    filteredItems.length === 1 ? "1 item" : `${filteredItems.length} itens`;

  return (
    <AppShell
      breadcrumb="Biblioteca"
      primaryAction={
        <Button variant="primary" onClick={() => setAddModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Adicionar item
        </Button>
      }
    >
      <div className="space-y-8">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-dark-primary)] sm:text-4xl">
            Biblioteca
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-dark-secondary)] sm:text-base">
            Encontre suas leituras, documentos e referências salvas.
          </p>
        </header>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[240px_1fr]">
          {/* Painel esquerdo: Tipos de material */}
          <Card className="p-4">
            <h2 className="mb-3 px-2 text-sm font-medium text-[var(--text-dark-primary)]">
              Tipos de material
            </h2>
            <nav aria-label="Tipos de material" className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-1">
              {FILTER_OPTIONS.map((option) => {
                const isActive = activeFilter === option.key;
                const count = counts[option.key];

                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveFilter(option.key)}
                    className={`flex w-full items-center justify-between rounded-xl px-1 py-2 text-xs sm:px-3 sm:text-sm transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#f5f5f5] font-medium text-[#111111]"
                        : "text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)]"
                    }`}
                  >
                    <span>{option.label}</span>
                    <span
                      className={`inline-flex min-w-[1.5rem] items-center justify-center rounded-full px-2 py-0.5 text-xs tabular-nums ${
                        isActive
                          ? "bg-black/10 text-[#111111]"
                          : "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>
          </Card>

          {/* Área principal: Busca + Materiais salvos */}
          <div className="space-y-4">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dark-secondary)]"
              />
              <input
                type="search"
                aria-label="Buscar na Biblioteca"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar na Biblioteca"
                className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] py-2.5 pl-11 pr-4 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-muted)] focus:border-white/30 focus:outline-none"
              />
            </div>

            <Card className="overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5">
                <h2 className="text-lg font-semibold text-[var(--text-dark-primary)]">
                  Materiais salvos
                </h2>
                <span className="text-xs text-[var(--text-dark-secondary)] tabular-nums">
                  {itemsCountLabel}
                </span>
              </div>

              {filteredItems.length === 0 ? (
                <div className="border-t border-[var(--surface-dark-border)] px-6 py-12 text-center">
                  <p className="text-sm font-medium text-[var(--text-dark-primary)]">
                    Nenhum material encontrado.
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-dark-secondary)]">
                    {state.library.length ? "Experimente outro termo ou tipo de material." : "Salve livros, documentos e links para consultar depois."}
                  </p>
                  {!state.library.length && <Button className="mt-5" onClick={() => setAddModalOpen(true)}>Salvar primeiro material</Button>}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="library-table w-full border-collapse text-left">
                    <thead>
                      <tr className="border-t border-[var(--surface-dark-border)] text-xs text-[var(--text-dark-secondary)]">
                        <th className="py-3 pl-6 pr-4 font-medium">Tipo</th>
                        <th className="py-3 px-4 font-medium">Material</th>
                        <th className="py-3 px-4 font-medium">Adicionado</th>
                        <th className="py-3 pl-4 pr-6 text-right font-medium">
                          Ação
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => (
                        <tr
                          key={item.id}
                          className="border-t border-[var(--surface-dark-border)] transition-colors hover:bg-[var(--surface-dark-elevated)]/40"
                        >
                          <td className="py-4 pl-6 pr-4 align-middle whitespace-nowrap">
                            <Badge role={TYPE_ROLE_MAP[item.type]}>
                              {item.type}
                            </Badge>
                          </td>
                          <td className="py-4 px-4 align-middle">
                            <p className="text-sm font-medium text-[var(--text-dark-primary)]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--text-dark-secondary)]">
                              {item.subtitle}
                              {item.url && /^https?:\/\//i.test(item.url) && <span className="mt-1 block truncate text-[var(--text-dark-primary)]">{item.url.split("/")[2]}</span>}
                            </p>
                          </td>
                          <td className="py-4 px-4 align-middle text-xs text-[var(--text-dark-secondary)] tabular-nums whitespace-nowrap">
                            {item.addedLabel}
                          </td>
                          <td className="py-4 pl-4 pr-6 text-right align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setSelectedItem(item)}
                              >
                                Abrir →
                              </Button>
                              <button
                                type="button"
                                onClick={() => deleteLibraryItem(item.id)}
                                aria-label={`Excluir material ${item.title}`}
                                title="Excluir material"
                                className="grid h-8 w-8 place-items-center rounded-lg text-[var(--text-dark-muted)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--role-urgent)] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      <AddLibraryItemModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={addLibraryItem}
      />

      <LibraryItemDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onUpdate={updateLibraryItem}
      />
    </AppShell>
  );
}
