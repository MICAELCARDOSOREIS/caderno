"use client";

import { useCallback, useMemo, useState } from "react";
import { HELP_ARTICLES, HELP_CATEGORIES } from "../model/helpContent";
import type {
  HelpArticle,
  HelpCategory,
  HelpCategoryId,
} from "../model/institucionalTypes";
import {
  helpCenterUseCases as defaultHelpCenterUseCases,
  type IHelpCenterUseCases,
} from "../usecase/HelpCenterUseCases";

export interface HelpCenterViewModelState {
  query: string;
  category: HelpCategoryId;
  categories: readonly HelpCategory[];
  filteredArticles: HelpArticle[];
  totalArticles: number;
  hasActiveFilters: boolean;
}

export interface HelpCenterViewModelActions {
  setQuery: (nextQuery: string) => void;
  clearQuery: () => void;
  setCategory: (nextCategory: HelpCategoryId) => void;
  resetFilters: () => void;
}

export interface HelpCenterViewModelOptions {
  articles?: readonly HelpArticle[];
  categories?: readonly HelpCategory[];
  useCases?: IHelpCenterUseCases;
}

/**
 * ViewModel da Central de Ajuda.
 * Gerencia estado de filtro/busca na tela e delega a filtragem pura para IHelpCenterUseCases.
 */
export function useHelpCenterViewModel(
  options: HelpCenterViewModelOptions = {},
): HelpCenterViewModelState & HelpCenterViewModelActions {
  const articles = options.articles ?? HELP_ARTICLES;
  const categories = options.categories ?? HELP_CATEGORIES;
  const useCases = options.useCases ?? defaultHelpCenterUseCases;

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<HelpCategoryId>("todos");

  const filteredArticles = useMemo(
    () => useCases.filterArticles(articles, query, category),
    [useCases, articles, query, category],
  );

  const clearQuery = useCallback(() => {
    setQuery("");
  }, []);

  const resetFilters = useCallback(() => {
    setQuery("");
    setCategory("todos");
  }, []);

  return {
    query,
    category,
    categories,
    filteredArticles,
    totalArticles: articles.length,
    hasActiveFilters: query.trim().length > 0 || category !== "todos",
    setQuery,
    clearQuery,
    setCategory,
    resetFilters,
  };
}
