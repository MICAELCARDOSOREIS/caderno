"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { HtmlPreviewBlock, MindMapDiagram, parseMindMap, RichTextContent } from "@/shared/ui";

const FENCED_BLOCK_RE = /```([^\r\n`]*)\r?\n([\s\S]*?)```/g;

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard indisponível em alguns contextos de teste/navegador
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)]">
      <div className="flex items-center justify-between border-b border-[var(--surface-dark-border)] px-3 py-1.5 text-[11px] text-[var(--text-dark-secondary)]">
        <span className="font-mono lowercase">{language || "código"}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copiar código"
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" aria-hidden="true" />
              <span>Copiado</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>Copiar</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed text-[var(--text-dark-primary)]">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

export function FormattedMessageContent({ content }: { content: string }) {
  const mindMap = parseMindMap(content);
  if (mindMap) {
    return <MindMapDiagram title={mindMap.title} branches={mindMap.branches} />;
  }

  const matches = [...content.matchAll(FENCED_BLOCK_RE)];
  if (matches.length === 0) {
    return <RichTextContent content={content} />;
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  matches.forEach((match, index) => {
    const start = match.index ?? 0;
    const textBefore = content.slice(cursor, start).trim();
    if (textBefore) {
      parts.push(<RichTextContent key={`text-${index}`} content={textBefore} />);
    }
    const language = (match[1] ?? "").trim().toLowerCase();
    const code = (match[2] ?? "").replace(/\r?\n$/, "");
    if (language === "html") {
      if (code.trim()) {
        parts.push(<HtmlPreviewBlock key={`html-${index}`} html={code.trim()} />);
      }
    } else if (code) {
      parts.push(<CodeBlock key={`code-${index}`} language={language} code={code} />);
    }
    cursor = start + match[0].length;
  });

  const tail = content.slice(cursor).trim();
  if (tail) {
    parts.push(<RichTextContent key="text-tail" content={tail} />);
  }

  return <div className="space-y-2">{parts}</div>;
}
