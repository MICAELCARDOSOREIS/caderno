"use client";

import React from "react";

type Tone = "dark" | "light";

function renderInline(text: string, tone: Tone): React.ReactNode[] {
  const tokens = text.split(/(\[[^\]\n]+\]\(https:\/\/[^\s)]+\)|\*\*[^*]+\*\*|==[^=]+==|`[^`]+`)/g);
  return tokens.map((token, index) => {
    const link=token.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
    if(link) {
      try {
        const url=new URL(link[2]);
        if(!url.username && !url.password) return <a key={index} className="break-words underline underline-offset-2" href={url.href} target="_blank" rel="noopener noreferrer" title={url.hostname}>{link[1]}</a>;
      } catch { /* Exibe o texto sem criar um link inválido. */ }
    }
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={index} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("==") && token.endsWith("==") && token.length > 4) {
      return (
        <mark
          key={index}
          className={
            tone === "light"
              ? "rounded bg-[#FEF08A] px-1 text-[#111111]"
              : "rounded bg-[#E89B54]/30 px-1 text-[var(--text-dark-primary)]"
          }
        >
          {token.slice(2, -2)}
        </mark>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={index}
          className={
            tone === "light"
              ? "rounded bg-[#F2F2F0] px-1.5 py-0.5 font-mono text-[0.85em] text-[#111111]"
              : "rounded bg-[var(--surface-dark-bg)] px-1.5 py-0.5 font-mono text-[0.85em] text-[var(--text-dark-primary)]"
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={index}>{token}</React.Fragment>;
  });
}

/**
 * Renderiza texto em Markdown simples com suporte seguro a títulos,
 * citações, tabelas, negrito (**texto**), código inline e listas.
 */
export function RichTextContent({
  content,
  tone = "dark",
}: {
  content: string;
  tone?: Tone;
}) {
  const isLight = tone === "light";
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let tableRows: string[][] = [];

  const flushTable = (keyPrefix: number) => {
    if (tableRows.length === 0) return;
    const [header, ...body] = tableRows;
    const rows = body.filter(
      (row) => !row.every((cell) => /^:?-{2,}:?$/.test(cell.trim()))
    );
    blocks.push(
      <div
        key={`table-${keyPrefix}`}
        className={`my-2 overflow-x-auto rounded-xl border ${
          isLight ? "border-[#E4E4E2]" : "border-[var(--surface-dark-border)]"
        }`}
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead
            className={
              isLight
                ? "bg-[#F6F6F5] text-[#5C5C5A]"
                : "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-secondary)]"
            }
          >
            <tr>
              {header.map((cell, cIdx) => (
                <th key={cIdx} className="px-3 py-2 font-semibold">
                  {renderInline(cell.trim(), tone)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            className={`divide-y ${
              isLight ? "divide-[#E4E4E2]" : "divide-[var(--surface-dark-border)]"
            }`}
          >
            {rows.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-2">
                    {renderInline(cell.trim(), tone)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableRows = [];
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      tableRows.push(trimmed.slice(1, -1).split("|"));
      return;
    }
    flushTable(index);

    if (!trimmed) {
      blocks.push(<div key={index} className="h-1" aria-hidden="true" />);
      return;
    }

    const headingMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <p key={index} className="pt-1 text-sm font-semibold">
          {renderInline(headingMatch[1], tone)}
        </p>
      );
      return;
    }

    const quoteMatch = trimmed.match(/^>\s+(.*)$/);
    if (quoteMatch) {
      blocks.push(
        <blockquote
          key={index}
          className={`border-l-2 pl-3 ${
            isLight
              ? "border-[#111111] text-[#444442]"
              : "border-[var(--text-dark-muted)] opacity-85"
          }`}
        >
          {renderInline(quoteMatch[1], tone)}
        </blockquote>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      blocks.push(
        <div key={index} className="flex items-start gap-2 pl-1">
          <span
            aria-hidden="true"
            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60"
          />
          <span>{renderInline(bulletMatch[1], tone)}</span>
        </div>
      );
      return;
    }

    const numberedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
    if (numberedMatch) {
      blocks.push(
        <div key={index} className="flex items-start gap-2 pl-1">
          <span className="tabular-nums shrink-0 font-medium opacity-75">
            {numberedMatch[1]}
          </span>
          <span>{renderInline(numberedMatch[2], tone)}</span>
        </div>
      );
      return;
    }

    blocks.push(
      <p key={index} className="whitespace-pre-wrap">
        {renderInline(line, tone)}
      </p>
    );
  });

  flushTable(lines.length);

  return <div className="space-y-1.5 [overflow-wrap:anywhere]">{blocks}</div>;
}
