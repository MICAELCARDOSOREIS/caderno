"use client";

import React, { useEffect, useRef } from "react";
import { markdownToCleanHtml } from "@/shared/lib/artifact-export";
import type { LibraryItem } from "@/shared/types/domain";
import type { WordEditorHandle } from "../viewmodel/useLibraryReaderViewModel";

export type { WordEditorHandle };

interface WordEditorProps {
  typography?: LibraryItem["typography"];
  markdown: string;
  onChangeMarkdown: (next: string) => void;
  paperLight: boolean;
  zoom: number;
  onSelection?: (text: string) => void;
  editorRef?: React.RefObject<WordEditorHandle | null>;
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? "";
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const inner = Array.from(el.childNodes).map(serializeInline).join("");

  if (tag === "strong" || tag === "b") return inner ? `**${inner}**` : "";
  if (tag === "em" || tag === "i") return inner ? `*${inner}*` : "";
  if (tag === "mark") return inner ? `==${inner}==` : "";
  if (tag === "code") return inner ? `\`${inner}\`` : "";
  if (tag === "a") {
    const href = el.getAttribute("href") || "";
    return href ? `[${inner || href}](${href})` : inner;
  }
  if (tag === "br") return "\n";
  return inner;
}

/**
 * Converte o DOM editável do modo Word de volta para Markdown limpo,
 * preservando títulos, listas, citações, tabelas e formatação inline.
 */
export function htmlElementToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const t = child.textContent?.trim();
      if (t) blocks.push(t);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === "h1") {
      blocks.push(`# ${serializeInline(el).trim()}`);
    } else if (tag === "h2") {
      blocks.push(`## ${serializeInline(el).trim()}`);
    } else if (tag === "h3") {
      blocks.push(`### ${serializeInline(el).trim()}`);
    } else if (tag === "blockquote") {
      blocks.push(`> ${serializeInline(el).trim()}`);
    } else if (tag === "hr") {
      blocks.push("---");
    } else if (tag === "ul") {
      const items = Array.from(el.querySelectorAll(":scope > li")).map(
        (li) => `- ${serializeInline(li).trim()}`,
      );
      if (items.length) blocks.push(items.join("\n"));
    } else if (tag === "ol") {
      const items = Array.from(el.querySelectorAll(":scope > li")).map(
        (li, idx) => `${idx + 1}. ${serializeInline(li).trim()}`,
      );
      if (items.length) blocks.push(items.join("\n"));
    } else if (tag === "table") {
      const rows = Array.from(el.querySelectorAll("tr")).map((tr) =>
        Array.from(tr.querySelectorAll("th, td")).map((cell) =>
          serializeInline(cell).trim().replace(/\|/g, "/"),
        ),
      );
      if (rows.length > 0) {
        const header = `| ${rows[0].join(" | ")} |`;
        const sep = `| ${rows[0].map(() => "---").join(" | ")} |`;
        const body = rows.slice(1).map((r) => `| ${r.join(" | ")} |`);
        blocks.push([header, sep, ...body].join("\n"));
      }
    } else {
      const text = serializeInline(el).trim();
      if (text) blocks.push(text);
    }
  }

  return blocks.join("\n\n");
}

export function WordEditor({
  typography,
  markdown,
  onChangeMarkdown,
  paperLight,
  zoom,
  editorRef,
  onSelection,
}: WordEditorProps) {
  const [table, setTable] = React.useState<HTMLTableElement | null>(null);
  const selection = useRef<Range | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const lastEmittedMarkdown = useRef<string>(markdown);

  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    if (markdown !== lastEmittedMarkdown.current || el.innerHTML === "") {
      setTable(null);
      selection.current = null;
      el.innerHTML = markdown.trim() ? markdownToCleanHtml(markdown) : "<p><br></p>";
      lastEmittedMarkdown.current = markdown;
    }
  }, [markdown]);

  const emitChange = () => {
    const el = surfaceRef.current;
    if (!el) return;
    const next = htmlElementToMarkdown(el);
    lastEmittedMarkdown.current = next;
    onChangeMarkdown(next);
  };

  useEffect(() => {
    if (!editorRef) return;
    editorRef.current = {
      exec: (command: string, value?: string) => {
        const el = surfaceRef.current;
        if (!el) return;
        el.focus();
        document.execCommand(command, false, value);
        emitChange();
      },
      insertHtml: (html: string) => {
        const el = surfaceRef.current;
        if (!el) return;
        el.focus();
        document.execCommand("insertHTML", false, html);
        emitChange();
      },
      replaceSelection: (text) => {
        const range = selection.current;
        const current = window.getSelection();
        const el = surfaceRef.current;
        if (
          !current ||
          !el ||
          !range ||
          range.collapsed ||
          !el.contains(range.commonAncestorContainer)
        ) {
          return;
        }
        el.focus({ preventScroll: true });
        current.removeAllRanges();
        current.addRange(range);
        const html = markdownToCleanHtml(text);
        document.execCommand("insertHTML", false, html.replace(/^<p>([^<>]*)<\/p>$/, "$1"));
        selection.current = null;
        onSelection?.("");
        emitChange();
      },
      focus: () => surfaceRef.current?.focus(),
    };
  });

  function extend(axis: "row" | "column") {
    if (!table || !surfaceRef.current?.contains(table) || !table.rows.length) return;
    if (axis === "row") {
      const count = table.rows[0].cells.length;
      const row = (table.tBodies[0] || table.createTBody()).insertRow();
      for (let i = 0; i < count; i++) row.insertCell().textContent = "…";
    } else {
      for (const row of Array.from(table.rows)) {
        const cell = document.createElement(row.rowIndex === 0 ? "th" : "td");
        cell.textContent = row.rowIndex === 0 ? "Coluna" : "…";
        row.append(cell);
      }
    }
    emitChange();
  }

  return (
    <>
      {table && (
        <div
          role="group"
          aria-label="Editar tabela"
          className="sticky top-0 z-10 flex flex-wrap gap-3 bg-[var(--surface-dark-card)] p-2 text-xs text-[var(--text-dark-primary)]"
        >
          <button
            className="min-h-9 rounded-lg px-2 hover:bg-[var(--surface-dark-elevated)]"
            onClick={() => extend("row")}
          >
            Adicionar linha
          </button>
          <button
            className="min-h-9 rounded-lg px-2 hover:bg-[var(--surface-dark-elevated)]"
            onClick={() => extend("column")}
          >
            Adicionar coluna
          </button>
        </div>
      )}
      <div
        ref={surfaceRef}
        onClick={(e) => setTable((e.target as HTMLElement).closest("table"))}
        onKeyUp={() =>
          setTable(window.getSelection()?.anchorNode?.parentElement?.closest("table") ?? null)
        }
        role="textbox"
        aria-multiline="true"
        aria-label="Editor visual estilo Word"
        contentEditable
        suppressContentEditableWarning
        onSelect={() => {
          const current = window.getSelection();
          if (!current?.rangeCount) return;
          const range = current.getRangeAt(0);
          if (!surfaceRef.current?.contains(range.commonAncestorContainer)) return;
          selection.current = range.collapsed ? null : range.cloneRange();
          onSelection?.(range.toString());
        }}
        onInput={emitChange}
        style={{
          fontSize: Math.round(zoom * (typography?.size ?? 16) / 100),
          fontFamily: typography?.font,
          textAlign: typography?.align,
          lineHeight: typography?.spacing,
        }}
        className={`min-h-[calc(100dvh-13.5rem)] w-full overflow-x-auto rounded-2xl border px-8 py-10 leading-relaxed shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-14 sm:py-12 [&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2.5 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:mb-1.5 [&_mark]:rounded [&_mark]:bg-[#FEF08A] [&_mark]:px-1 [&_mark]:text-[#111111] [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 ${
          paperLight
            ? "border-[#E4E4E2] bg-white text-[#111111] [&_blockquote]:border-[#111111] [&_td]:border-[#E4E4E2] [&_th]:border-[#E4E4E2] [&_th]:bg-[#F6F6F5]"
            : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] text-[var(--text-dark-primary)] [&_blockquote]:border-[var(--text-dark-muted)] [&_td]:border-[var(--surface-dark-border)] [&_th]:border-[var(--surface-dark-border)] [&_th]:bg-[var(--surface-dark-elevated)]"
        }`}
      />
    </>
  );
}
