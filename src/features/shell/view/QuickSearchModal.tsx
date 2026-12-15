"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Modal } from "@/shared/ui";
import { useQuickSearchViewModel } from "@/features/shell/viewmodel/useQuickSearchViewModel";

export function QuickSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [
    { query, activeIndex, results },
    { setQuery, moveNext, movePrevious, selectItem, selectActiveItem },
  ] = useQuickSearchViewModel(open);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      document
        .getElementById("search-option-" + activeIndex)
        ?.scrollIntoView?.({ block: "nearest" });
    }
  }, [activeIndex, open]);

  const handleSelectItem = (item: (typeof results)[number]) => {
    onClose();
    const href = selectItem(item);
    router.push(href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveNext();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      movePrevious();
    } else if (e.key === "Enter") {
      const href = selectActiveItem();
      if (href) {
        e.preventDefault();
        onClose();
        router.push(href);
      }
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
            aria-activedescendant={
              results[activeIndex] ? "search-option-" + activeIndex : undefined
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tarefas, ideias, conversas e documentos…"
            aria-label="Buscar em todo o Caderno"
            className="w-full rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:border-[var(--text-dark-secondary)] focus:outline-none"
          />
        </div>

        <ul
          id="caderno-results"
          role="listbox"
          aria-label="Resultados da busca"
          className="max-h-72 space-y-1 overflow-y-auto"
        >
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
                  onClick={() => handleSelectItem(item)}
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
