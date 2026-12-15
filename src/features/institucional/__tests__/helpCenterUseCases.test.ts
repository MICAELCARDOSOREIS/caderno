import { HELP_ARTICLES } from "../model/helpContent";
import {
  HelpCenterUseCases,
  filterHelpArticles,
  normalizeHelpSearchTerm,
} from "../usecase/HelpCenterUseCases";

describe("HelpCenterUseCases", () => {
  it("normaliza acentos, maiúsculas e espaços nas pontas", () => {
    expect(normalizeHelpSearchTerm("  Diário & Figurinhas  ")).toBe(
      "diario & figurinhas",
    );
    expect(normalizeHelpSearchTerm("Atenção: Ção")).toBe("atencao: cao");
  });

  it("retorna todos os artigos quando categoria é 'todos' e busca está vazia", () => {
    const result = filterHelpArticles(HELP_ARTICLES, "   ", "todos");
    expect(result).toHaveLength(HELP_ARTICLES.length);
  });

  it("filtra apenas pela categoria selecionada quando busca está vazia", () => {
    const result = filterHelpArticles(HELP_ARTICLES, "", "conta-dados");
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((article) => article.category === "conta-dados")).toBe(
      true,
    );
  });

  it("busca sem acentos no título, resumo, passos, troubleshooting e keywords", () => {
    const useCases = new HelpCenterUseCases();

    const byKeyword = useCases.filterArticles(HELP_ARTICLES, "/figura", "todos");
    expect(byKeyword.map((a) => a.id)).toEqual(["diario-e-figurinhas"]);

    const byTroubleshooting = useCases.filterArticles(
      HELP_ARTICLES,
      "cota (429)",
      "todos",
    );
    expect(byTroubleshooting.map((a) => a.id)).toEqual(["chat-ia-modelos"]);

    const byStep = useCases.filterArticles(
      HELP_ARTICLES,
      "camada de texto selecionavel",
      "escrita-estudos",
    );
    expect(byStep.map((a) => a.id)).toEqual(["biblioteca-pdf-mapas"]);
  });

  it("combina categoria e busca, retornando vazio quando não há correspondência", () => {
    const useCases = new HelpCenterUseCases();
    const result = useCases.filterArticles(
      HELP_ARTICLES,
      "pomodoro",
      "conta-dados",
    );
    expect(result).toEqual([]);
  });
});
