import { act, renderHook } from "@testing-library/react";
import { HELP_ARTICLES, HELP_CATEGORIES } from "../model/helpContent";
import type { IHelpCenterUseCases } from "../usecase/HelpCenterUseCases";
import { useHelpCenterViewModel } from "../viewmodel/useHelpCenterViewModel";

describe("useHelpCenterViewModel", () => {
  it("inicia com todos os artigos, categoria 'todos' e sem filtros ativos", () => {
    const { result } = renderHook(() => useHelpCenterViewModel());

    expect(result.current.query).toBe("");
    expect(result.current.category).toBe("todos");
    expect(result.current.categories).toEqual(HELP_CATEGORIES);
    expect(result.current.totalArticles).toBe(HELP_ARTICLES.length);
    expect(result.current.filteredArticles).toHaveLength(HELP_ARTICLES.length);
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("atualiza query, limpa query, troca categoria e reseta filtros", () => {
    const { result } = renderHook(() => useHelpCenterViewModel());

    act(() => {
      result.current.setQuery("diario");
    });
    expect(result.current.hasActiveFilters).toBe(true);
    expect(
      result.current.filteredArticles.some((a) => a.id === "diario-e-figurinhas"),
    ).toBe(true);

    act(() => {
      result.current.clearQuery();
    });
    expect(result.current.query).toBe("");
    expect(result.current.hasActiveFilters).toBe(false);
    expect(result.current.filteredArticles).toHaveLength(HELP_ARTICLES.length);

    act(() => {
      result.current.setCategory("conta-dados");
      result.current.setQuery("inexistente-xyz");
    });
    expect(result.current.hasActiveFilters).toBe(true);
    expect(result.current.filteredArticles).toEqual([]);

    act(() => {
      result.current.resetFilters();
    });
    expect(result.current.query).toBe("");
    expect(result.current.category).toBe("todos");
    expect(result.current.hasActiveFilters).toBe(false);
    expect(result.current.filteredArticles).toHaveLength(HELP_ARTICLES.length);
  });

  it("delega a filtragem para o IHelpCenterUseCases injetado", () => {
    const mockUseCases: IHelpCenterUseCases = {
      filterArticles: jest.fn(() => [HELP_ARTICLES[0]]),
    };

    const { result } = renderHook(() =>
      useHelpCenterViewModel({ useCases: mockUseCases }),
    );

    expect(mockUseCases.filterArticles).toHaveBeenCalledWith(
      HELP_ARTICLES,
      "",
      "todos",
    );
    expect(result.current.filteredArticles).toEqual([HELP_ARTICLES[0]]);

    act(() => {
      result.current.setCategory("rotina");
    });
    expect(mockUseCases.filterArticles).toHaveBeenLastCalledWith(
      HELP_ARTICLES,
      "",
      "rotina",
    );
  });
});
