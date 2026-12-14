import React from "react";
import { ArrowDown, ArrowRight } from "lucide-react";

export interface MindMapBranch {
  title: string;
  items: string[];
  relation?: string;
}

export interface ParsedMindMap {
  title: string;
  branches: MindMapBranch[];
}

const ROLE_STYLES = [
  {
    border: "border-[var(--role-focus)]",
    bg: "bg-[var(--role-focus-bg)]",
    text: "text-[var(--role-focus)]",
    arrow: "text-[var(--role-focus)]",
  },
  {
    border: "border-[var(--role-work)]",
    bg: "bg-[var(--role-work-bg)]",
    text: "text-[var(--role-work)]",
    arrow: "text-[var(--role-work)]",
  },
  {
    border: "border-[var(--role-habit)]",
    bg: "bg-[var(--role-habit-bg)]",
    text: "text-[var(--role-habit)]",
    arrow: "text-[var(--role-habit)]",
  },
  {
    border: "border-[var(--role-urgent)]",
    bg: "bg-[var(--role-urgent-bg)]",
    text: "text-[var(--role-urgent)]",
    arrow: "text-[var(--role-urgent)]",
  },
  {
    border: "border-[var(--role-personal)]",
    bg: "bg-[var(--role-personal-bg)]",
    text: "text-[var(--role-personal)]",
    arrow: "text-[var(--role-personal)]",
  },
];

function cleanLabel(raw: string): string {
  return raw
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/, "")
    .replace(/^\d+[.)]\s*/, "")
    .trim();
}

/**
 * Interpreta conteúdo Markdown ou estruturado em formato de mapa mental.
 * Aceita o formato oficial (`## Mapa mental: Tema` + `### Ramo` + `- item`)
 * e também estruturas numeradas (`1. Eixo` + itens) quando há menção a mapa mental.
 */
export function parseMindMap(content: string): ParsedMindMap | null {
  const trimmed = content.trim();
  if (!trimmed) return null;

  // Formato oficial: ## Mapa mental: Tema \n ### Ramo \n - item
  const [headerBlock, ...rawBranches] = trimmed.split(/\r?\n###\s+/);
  const headerLines = headerBlock.trim().split(/\r?\n/);
  const headingLine = headerLines.find((line) => /^##\s*Mapa mental:\s*\S/i.test(line.trim()));

  if (
    headingLine &&
    rawBranches.length > 0 &&
    rawBranches.every((branch) => /^[^\n]+\r?\n\s*[-*] /.test(branch.trim()))
  ) {
    const title = headingLine.trim().replace(/^##\s*/i, "").trim();
    const branches = rawBranches.map((branch) => {
      const [name, ...lines] = branch.trim().split(/\r?\n/);
      const items = lines
        .map((line) => line.trim().replace(/^[-*]\s+/, "").trim())
        .filter(Boolean);
      return { title: cleanLabel(name), items };
    });
    return { title, branches };
  }

  // Fallback para respostas em eixos numerados quando o texto apresenta um mapa mental
  const mentionsMindMap = /\bmapas?\s+menta(?:l|is)\b/i.test(headerBlock) || /^##\s*Mapa mental:/i.test(trimmed);
  if (!mentionsMindMap) return null;

  const lines = trimmed.split(/\r?\n/).map((l) => l.trim());
  const branches: MindMapBranch[] = [];
  let current: MindMapBranch | null = null;
  let title = "Mapa mental";

  for (const line of lines) {
    if (!line) continue;
    if (/^##\s+/.test(line)) {
      title = line.replace(/^##\s+/, "").trim();
      continue;
    }
    const sectionMatch = line.match(/^(?:\*\*)?(?:###\s+|(\d+)[.)]\s+)(.+?)(?:\*\*)?$/);
    if (sectionMatch) {
      if (current && current.items.length > 0) branches.push(current);
      current = { title: cleanLabel(sectionMatch[2]), items: [] };
      continue;
    }
    if (current) {
      const item = line.replace(/^[-*•]\s+/, "").trim();
      if (item) current.items.push(item);
    }
  }
  if (current && current.items.length > 0) branches.push(current);

  if (branches.length < 2) return null;
  return { title, branches };
}

interface MindMapDiagramProps {
  title: string;
  branches: MindMapBranch[];
  ariaLabel?: string;
}

/**
 * Renderiza um mapa mental visual com nós circulares no topo conectados por setas
 * horizontais e cartões arredondados abaixo ligados por setas verticais.
 */
export function MindMapDiagram({
  title,
  branches,
  ariaLabel = "Mapa mental",
}: MindMapDiagramProps) {
  if (branches.length === 0) return null;

  return (
    <section aria-label={ariaLabel} className="space-y-4 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-3.5 py-1.5 text-sm font-semibold text-[var(--text-dark-primary)]">
          {title}
        </h3>
        <span className="text-xs text-[var(--text-dark-muted)]">
          {branches.length} {branches.length === 1 ? "eixo" : "eixos"}
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-0 flex-col gap-4 md:min-w-max md:flex-row md:items-stretch md:gap-0">
          {branches.map((branch, index) => {
            const palette = ROLE_STYLES[index % ROLE_STYLES.length];
            const hasNext = index < branches.length - 1;
            return (
              <div
                key={`${branch.title}-${index}`}
                className="flex flex-col items-center md:flex-row md:items-start"
              >
                <div className="flex w-full flex-col items-center md:w-52">
                  <div
                    className={`flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-2 px-3 text-center ${palette.border} ${palette.bg}`}
                  >
                    <span className={`text-sm font-semibold leading-tight ${palette.text}`}>
                      {branch.title}
                    </span>
                  </div>

                  <div
                    aria-hidden="true"
                    className={`my-1.5 flex items-center justify-center ${palette.arrow}`}
                  >
                    <ArrowDown className="h-5 w-5" />
                  </div>

                  <div
                    className={`w-full flex-1 rounded-2xl border-2 p-4 ${palette.border} ${palette.bg}`}
                  >
                    {branch.items.length === 0 ? (
                      <p className="text-center text-xs text-[var(--text-dark-muted)]">
                        Sem itens ainda
                      </p>
                    ) : branch.items.length === 1 ? (
                      <p className="text-center text-xs leading-relaxed text-[var(--text-dark-primary)]">
                        {branch.items[0]}
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-dark-primary)]">
                        {branch.items.map((item, itemIndex) => (
                          <li key={itemIndex} className="flex items-start gap-1.5">
                            <span aria-hidden="true" className={`mt-0.5 shrink-0 ${palette.text}`}>
                              •
                            </span>
                            <span className="break-words">{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {hasNext && (
                  <div
                    aria-hidden="true"
                    className={`hidden h-28 shrink-0 flex-col items-center justify-center px-2 md:flex ${palette.arrow}`}
                  >
                    {branch.relation && (
                      <span className="mb-0.5 text-[11px] font-medium whitespace-nowrap">
                        {branch.relation}
                      </span>
                    )}
                    <ArrowRight className="h-5 w-5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
