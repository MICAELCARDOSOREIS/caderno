import type { HelpArticle, HelpCategoryId } from "../model/institucionalTypes";

/**
 * Normaliza texto para comparação de busca sem acentos, maiúsculas ou espaços nas pontas.
 */
export function normalizeHelpSearchTerm(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim();
}

/**
 * Filtra artigos da Central de Ajuda por categoria e termo de busca.
 */
export function filterHelpArticles(
  articles: readonly HelpArticle[],
  query: string,
  category: HelpCategoryId,
): HelpArticle[] {
  const term = normalizeHelpSearchTerm(query);

  return articles.filter((article) => {
    if (category !== "todos" && article.category !== category) {
      return false;
    }

    if (!term) {
      return true;
    }

    const haystack = normalizeHelpSearchTerm(
      [
        article.title,
        article.summary,
        article.troubleshooting,
        ...article.steps,
        ...article.keywords,
      ].join(" "),
    );

    return haystack.includes(term);
  });
}

/**
 * Contrato puro dos casos de uso da Central de Ajuda.
 */
export interface IHelpCenterUseCases {
  filterArticles(
    articles: readonly HelpArticle[],
    query: string,
    category: HelpCategoryId,
  ): HelpArticle[];
}

/**
 * Implementação pura dos casos de uso da Central de Ajuda.
 * Sem dependências de React, Next.js ou chamadas de rede.
 */
export class HelpCenterUseCases implements IHelpCenterUseCases {
  filterArticles(
    articles: readonly HelpArticle[],
    query: string,
    category: HelpCategoryId,
  ): HelpArticle[] {
    return filterHelpArticles(articles, query, category);
  }
}

export const helpCenterUseCases: IHelpCenterUseCases = new HelpCenterUseCases();
