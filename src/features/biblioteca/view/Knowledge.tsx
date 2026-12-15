"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Modal } from "@/shared/ui";
import styles from "@/shared/ui/studio/studio.module.css";
import { useKnowledgeViewModel } from "../viewmodel/useLibraryWidgetsViewModel";

export function Knowledge() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        Grafo de conhecimento
      </Button>
      {open && (
        <Modal
          wide
          open
          onClose={() => setOpen(false)}
          title="Segundo cérebro"
          subtitle="Explore os vínculos do item selecionado. As linhas tracejadas indicam sugestões locais por palavras dos títulos e etiquetas."
        >
          <Explorer />
        </Modal>
      )}
    </>
  );
}

function Explorer() {
  const {
    nodes,
    center,
    query,
    setQuery,
    page,
    setPage,
    matchesList,
    choose,
    toggleLink,
  } = useKnowledgeViewModel();

  if (!center) return <p>Crie uma ideia, tarefa ou material para começar.</p>;
  const list = matchesList.slice(page * 6, page * 6 + 6);

  return (
    <div className={styles.work}>
      <label>
        Centro do grafo
        <select value={center.key} onChange={(e) => choose(e.target.value)}>
          {nodes.map((n) => (
            <option key={n.key} value={n.key}>
              {n.kind} · {n.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="min-w-0">
          <svg
            viewBox="0 0 440 366"
            className="w-full rounded-xl bg-[var(--surface-dark-bg)]"
            aria-label="Vínculos do item"
          >
            {list.map(({ node, weight }, i) => {
              const angle = (i * 2 * Math.PI) / list.length - Math.PI / 2;
              const x = 220 + 166 * Math.cos(angle);
              const y = 183 + 143 * Math.sin(angle);
              return (
                <g key={node.key} onClick={() => choose(node.key)} className="cursor-pointer">
                  {weight > 0 && (
                    <line
                      x1={220}
                      y1={183}
                      x2={x}
                      y2={y}
                      stroke="var(--role-work)"
                      strokeWidth={2}
                      strokeDasharray={weight === 1 ? "6 5" : undefined}
                    />
                  )}
                  <rect
                    x={x - 52}
                    y={y - 30}
                    width="104"
                    height="60"
                    rx="12"
                    fill="var(--surface-dark-card)"
                    stroke={weight ? "var(--role-work)" : "var(--surface-dark-border)"}
                  />
                  <text
                    x={x}
                    y={y - 6}
                    textAnchor="middle"
                    fontSize="12"
                    fill="var(--text-dark-secondary)"
                  >
                    {node.kind}
                  </text>
                  <text x={x} y={y + 14} textAnchor="middle" fontSize="13" fill="currentColor">
                    {node.name.length > 11 ? node.name.slice(0, 10) + "…" : node.name}
                  </text>
                </g>
              );
            })}
            <circle cx="220" cy="183" r="60" fill="var(--role-work-bg)" stroke="var(--role-work)" />
            <text x="220" y="176" textAnchor="middle" fontSize="13" fill="var(--role-work)">
              {center.kind}
            </text>
            <text x="220" y="196" textAnchor="middle" fontSize="13" fill="currentColor">
              {center.name.length > 11 ? center.name.slice(0, 10) + "…" : center.name}
            </text>
          </svg>
          <h3 className="mt-3 break-words font-semibold">{center.name}</h3>
          <p className="mb-3 max-h-36 overflow-auto whitespace-pre-wrap break-words">
            {center.text.slice(0, 1000)}
          </p>
          <Link
            href={center.url}
            className="underline"
            onClick={() => {
              if (center.kind === "Tarefa") {
                sessionStorage.setItem("caderno-find-task", center.key.slice(5));
              }
            }}
          >
            Abrir no módulo
          </Link>
        </div>
        <div className="min-w-0 space-y-2">
          <label>
            Buscar conexões
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {!matchesList.length && <p>Nenhum outro item encontrado.</p>}
          {list.map(({ node, manual, direct, common }) => (
            <div
              key={node.key}
              className="flex flex-wrap items-center gap-2 border-b border-[var(--surface-dark-border)] py-2"
            >
              <button
                className="min-w-0 flex-1 basis-40 break-words text-left"
                onClick={() => choose(node.key)}
              >
                {node.name}
                <span className="block text-xs text-[var(--text-dark-secondary)]">
                  {node.kind} ·{" "}
                  {manual
                    ? "Vínculo salvo"
                    : direct
                      ? "Vínculo do módulo"
                      : common.length
                        ? "Sugestão por " + common.join(", ")
                        : "Sem vínculo"}
                </span>
              </button>
              {(manual || !direct) && (
                <button onClick={() => toggleLink(center.key, node.key)}>
                  {manual ? "Desvincular" : "Vincular"}
                </button>
              )}
            </div>
          ))}
          {matchesList.length > 6 && (
            <div className={styles.tools}>
              <button disabled={!page} onClick={() => setPage(page - 1)}>
                Anterior
              </button>
              {page + 1}/{Math.ceil(matchesList.length / 6)}
              <button
                disabled={(page + 1) * 6 >= matchesList.length}
                onClick={() => setPage(page + 1)}
              >
                Próxima
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
