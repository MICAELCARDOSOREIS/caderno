"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { HELP_ARTICLES, HELP_CATEGORIES } from "../data/help-content";
import type { HelpCategoryId } from "../types";
import { InstitutionalShell } from "./InstitutionalShell";
import styles from "./institucional.module.css";

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim();
}

export function HelpCenterView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<HelpCategoryId>("todos");

  const filtered = useMemo(() => {
    const term = normalize(query);
    return HELP_ARTICLES.filter((article) => {
      if (category !== "todos" && article.category !== category) return false;
      if (!term) return true;
      const haystack = normalize(
        [
          article.title,
          article.summary,
          article.troubleshooting,
          ...article.steps,
          ...article.keywords,
        ].join(" ")
      );
      return haystack.includes(term);
    });
  }, [category, query]);

  return (
    <InstitutionalShell
      current="ajuda"
      eyebrow="Suporte & Guias"
      title="Central de Ajuda"
      summary="Passo a passo direto para usar Foco, Agenda, Diário, Hábitos, Biblioteca, Chat IA, backup e modo offline — sem precisar abrir chamado para dúvidas do dia a dia."
      highlights={[
        { label: "Guias disponíveis", value: `${HELP_ARTICLES.length} tópicos completos` },
        { label: "Ajuda dentro do app", value: "Chat → Ajuda local" },
        { label: "Busca rápida no app", value: "Atalho Ctrl + K" },
      ]}
    >
      <div className={styles.helpControls}>
        <div className={styles.searchWrap}>
          <label htmlFor="help-search" className="sr-only">
            Buscar na Central de Ajuda
          </label>
          <Search size={18} aria-hidden="true" className={styles.searchIcon} />
          <input
            id="help-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busque por foco, diário, /figura, senha, backup, PDF..."
            className={styles.searchInput}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
              className={styles.searchClear}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filtrar guias por categoria"
          className={styles.categoryGroup}
        >
          {HELP_CATEGORIES.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(item.id)}
                className={`${styles.categoryBtn} ${active ? styles.categoryBtnActive : ""}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <p role="status" className={`${styles.mono} ${styles.helpStatus}`}>
          {filtered.length}{" "}
          {filtered.length === 1 ? "guia encontrado" : "guias encontrados"}
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className={styles.helpGrid}>
          {filtered.map((article) => (
            <article key={article.id} id={article.id} className={styles.helpCard}>
              <div>
                <h2 className={styles.helpCardTitle}>{article.title}</h2>
                <p className={styles.helpCardSummary}>{article.summary}</p>
                <ol className={styles.helpSteps}>
                  {article.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className={styles.helpTrouble}>
                  <strong className="font-medium text-[var(--i-ink)]">
                    Se algo não sair como esperado:{" "}
                  </strong>
                  {article.troubleshooting}
                </p>
              </div>

              {article.appRoute && (
                <Link href={article.appRoute.href} className={styles.helpCardLink}>
                  <span>{article.appRoute.label}</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className={styles.emptyHelp}>
          <p className="text-base font-medium text-[var(--i-ink)]">
            Nenhum guia corresponde a “{query}”.
          </p>
          <p className="mt-2 text-sm text-[var(--i-muted)]">
            Experimente buscar por senha, foco, agenda, diário, PDF, backup ou offline.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("todos");
            }}
            className="mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white"
          >
            Mostrar todos os guias
          </button>
        </div>
      )}
    </InstitutionalShell>
  );
}
