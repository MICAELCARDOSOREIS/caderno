"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { shellUseCases as defaultShellUseCases } from "@/features/shell/di/container";
import type { SearchResult } from "@/features/shell/model/ShellTypes";
import type { IShellUseCases } from "@/features/shell/usecase/IShellUseCases";

export interface QuickSearchViewModelState {
  query: string;
  activeIndex: number;
  results: SearchResult[];
}

export interface QuickSearchViewModelActions {
  setQuery: (nextQuery: string) => void;
  moveNext: () => void;
  movePrevious: () => void;
  selectItem: (item: SearchResult) => string;
  selectActiveItem: () => string | null;
}

/**
 * ViewModel da busca global rápida (Ctrl+K).
 * Não importa `next/navigation`; devolve a rota alvo para a View navegar.
 */
export function useQuickSearchViewModel(
  open: boolean,
  useCases: IShellUseCases = defaultShellUseCases,
): [QuickSearchViewModelState, QuickSearchViewModelActions] {
  const { state } = useCaderno();
  const [query, setQueryState] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQueryState("");
      setActiveIndex(0);
    }
  }, [open]);

  const allItems = useMemo<SearchResult[]>(() => {
    if (!open) return [];
    return useCases.buildSearchItems(state);
  }, [open, state, useCases]);

  const results = useMemo<SearchResult[]>(
    () => useCases.filterSearchResults(allItems, query),
    [allItems, query, useCases],
  );

  const setQuery = useCallback((nextQuery: string) => {
    setQueryState(nextQuery);
    setActiveIndex(0);
  }, []);

  const moveNext = useCallback(() => {
    setActiveIndex((index) =>
      results.length ? (index + 1) % results.length : 0,
    );
  }, [results.length]);

  const movePrevious = useCallback(() => {
    setActiveIndex((index) =>
      results.length ? (index - 1 + results.length) % results.length : 0,
    );
  }, [results.length]);

  const selectItem = useCallback(
    (item: SearchResult): string => {
      const target = useCases.resolveSearchSelection(item);
      if (target.highlight) {
        const storageKey = `caderno-find-${target.highlight.key}`;
        window.sessionStorage.setItem(storageKey, target.highlight.id);
        window.dispatchEvent(new Event(storageKey));
      }
      return target.href;
    },
    [useCases],
  );

  const selectActiveItem = useCallback((): string | null => {
    const activeItem = results[activeIndex];
    if (!activeItem) return null;
    return selectItem(activeItem);
  }, [activeIndex, results, selectItem]);

  const viewState = useMemo<QuickSearchViewModelState>(
    () => ({ query, activeIndex, results }),
    [query, activeIndex, results],
  );

  const actions = useMemo<QuickSearchViewModelActions>(
    () => ({
      setQuery,
      moveNext,
      movePrevious,
      selectItem,
      selectActiveItem,
    }),
    [setQuery, moveNext, movePrevious, selectItem, selectActiveItem],
  );

  return [viewState, actions];
}
