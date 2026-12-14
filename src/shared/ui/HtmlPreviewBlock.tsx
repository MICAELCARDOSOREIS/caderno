"use client";

import React, { useState } from "react";
import { Check, Code2, Copy, Download, Eye } from "lucide-react";

interface HtmlPreviewBlockProps {
  html: string;
}

/**
 * Exibe uma prévia HTML/CSS isolada em iframe com sandbox restrito,
 * permitindo alternar para o código-fonte, copiar ou baixar o arquivo .html.
 */
export function HtmlPreviewBlock({ html }: HtmlPreviewBlockProps) {
  const [mode, setMode] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignora caso clipboard não esteja disponível
    }
  };

  const handleDownload = () => {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pagina.html";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Prévia HTML"
      className="my-3 overflow-hidden rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--surface-dark-border)] bg-[var(--surface-dark-elevated)] px-3 py-2">
        <span className="text-xs font-semibold text-[var(--text-dark-primary)]">
          Prévia HTML/CSS
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Modo de exibição da prévia"
            className="inline-flex rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setMode("preview")}
              aria-pressed={mode === "preview"}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                mode === "preview"
                  ? "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)]"
                  : "text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Prévia
            </button>
            <button
              type="button"
              onClick={() => setMode("code")}
              aria-pressed={mode === "code"}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                mode === "code"
                  ? "bg-[var(--surface-dark-elevated)] text-[var(--text-dark-primary)]"
                  : "text-[var(--text-dark-secondary)] hover:text-[var(--text-dark-primary)]"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              Código
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--surface-dark-border)] px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:text-[var(--text-dark-primary)]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--role-habit)]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? "Copiado" : "Copiar"}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--surface-dark-border)] px-2 py-1 text-xs text-[var(--text-dark-secondary)] transition-colors hover:text-[var(--text-dark-primary)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Baixar .html</span>
          </button>
        </div>
      </div>

      {mode === "preview" ? (
        <iframe
          title="Prévia HTML gerada pela IA"
          srcDoc={html}
          sandbox=""
          className="h-96 w-full bg-white"
        />
      ) : (
        <pre className="max-h-96 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-[var(--text-dark-primary)]">
          <code>{html}</code>
        </pre>
      )}
    </section>
  );
}
