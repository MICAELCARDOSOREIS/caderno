"use client";

import React, { useState } from "react";
import { BookmarkPlus, Check, Download, FileText, Printer } from "lucide-react";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { RichTextContent } from "./RichTextContent";
import {
  buildDocumentHtml,
  downloadTextFile,
  type ArtifactTheme,
} from "../lib/artifact-export";
import { downloadDocumentPdf } from "../lib/pdf-generator";

interface DocumentPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  content: string;
  spaces?: { id: string; name: string }[];
  onSaveToLibrary?: (spaceId?: string) => void;
}

export function DocumentPreviewModal({
  open,
  onClose,
  title,
  content,
  spaces = [],
  onSaveToLibrary,
}: DocumentPreviewModalProps) {
  const [theme, setTheme] = useState<ArtifactTheme>("editorial");
  const [spaceId, setSpaceId] = useState("");
  const [saved, setSaved] = useState(false);
  const isLight = theme === "editorial";

  const handleDownloadPdf = () => {
    downloadDocumentPdf(title, content);
  };

  const handleDownloadWord = () => {
    const html = buildDocumentHtml(title, content, "editorial");
    downloadTextFile("documento-caderno.doc", html, "application/msword;charset=utf-8");
  };

  const handleDownloadHtml = () => {
    const html = buildDocumentHtml(title, content, theme);
    downloadTextFile("documento-caderno.html", html, "text/html;charset=utf-8");
  };

  const handleDownloadMd = () => {
    downloadTextFile("documento-caderno.md", `# ${title}\n\n${content}\n`, "text/markdown;charset=utf-8");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Leitor de Documento"
      subtitle="Leia com conforto no Caderno. ou exporte em PDF, Word (.doc), HTML e Markdown."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Tema do documento"
            className="inline-flex rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-1 text-xs"
          >
            <button
              type="button"
              onClick={() => setTheme("editorial")}
              className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                isLight
                  ? "bg-white font-medium text-[#111111]"
                  : "text-[var(--text-dark-secondary)] hover:text-white"
              }`}
            >
              Editorial Claro
            </button>
            <button
              type="button"
              onClick={() => setTheme("studio")}
              className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                !isLight
                  ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                  : "text-[var(--text-dark-secondary)] hover:text-white"
              }`}
            >
              Estúdio Escuro
            </button>
          </div>
        </div>

        <article
          className={`max-h-[52vh] overflow-y-auto rounded-2xl border p-6 text-sm leading-relaxed ${
            isLight
              ? "border-[#E4E4E2] bg-white text-[#111111]"
              : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]"
          }`}
        >
          <header
            className={`mb-4 flex items-center justify-between border-b pb-3 text-[11px] uppercase tracking-[0.06em] ${
              isLight
                ? "border-[#E4E4E2] text-[#5C5C5A]"
                : "border-[var(--surface-dark-border)] text-[var(--text-dark-secondary)]"
            }`}
          >
            <span>Caderno.</span>
            <span>Documento</span>
          </header>
          <h3 className="mb-4 text-xl font-bold tracking-tight">{title}</h3>
          <RichTextContent content={content} tone={isLight ? "light" : "dark"} />
        </article>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {onSaveToLibrary && (
              <>
                {spaces.length > 0 && !saved && (
                  <select
                    aria-label="Espaço para salvar documento"
                    value={spaceId}
                    onChange={(e) => setSpaceId(e.target.value)}
                    className="rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] px-3 py-1.5 text-xs text-[var(--text-dark-primary)] focus:outline-none"
                  >
                    <option value="">Sem espaço</option>
                    {spaces.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={saved}
                  onClick={() => {
                    onSaveToLibrary(spaceId || undefined);
                    setSaved(true);
                  }}
                  className="gap-1.5"
                >
                  {saved ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--role-habit)]" aria-hidden="true" />
                      <span>Salvo na Biblioteca</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Salvar na Biblioteca</span>
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleDownloadMd}
              className="gap-1.5"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>.md</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleDownloadHtml}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>.html</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleDownloadWord}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Word (.doc)</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleDownloadPdf}
              className="gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Baixar PDF</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
