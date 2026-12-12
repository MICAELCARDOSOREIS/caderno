"use client";

import React, { useState } from "react";
import { BookmarkPlus, Check, ChevronLeft, ChevronRight, Download, Printer } from "lucide-react";
import { Button } from "./Button";
import { Modal } from "./Modal";
import {
  buildSlidesHtml,
  downloadTextFile,
  type ArtifactTheme,
  type SlideItem,
} from "../lib/artifact-export";
import { downloadSlidesPdf } from "../lib/pdf-generator";

interface SlidesPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  slides: SlideItem[];
  spaces?: { id: string; name: string }[];
  onSaveToLibrary?: (spaceId?: string) => void;
}

export function SlidesPreviewModal({
  open,
  onClose,
  title,
  slides,
  spaces = [],
  onSaveToLibrary,
}: SlidesPreviewModalProps) {
  const [index, setIndex] = useState(0);
  const [theme, setTheme] = useState<ArtifactTheme>("editorial");
  const [spaceId, setSpaceId] = useState("");
  const [saved, setSaved] = useState(false);
  const safeIndex = Math.min(index, Math.max(0, slides.length - 1));
  const current = slides[safeIndex];
  const isLight = theme === "editorial";

  const handleDownloadHtml = () => {
    const html = buildSlidesHtml(title, slides, theme);
    downloadTextFile("apresentacao-caderno.html", html, "text/html;charset=utf-8");
  };

  const handleDownloadPdf = () => {
    downloadSlidesPdf(title, slides);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Prévia dos Slides"
      subtitle={`${slides.length} ${slides.length === 1 ? "slide" : "slides"} · Design editorial`}
    >
      {current ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Tema dos slides"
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

            <span className="tabular-nums text-xs text-[var(--text-dark-secondary)]">
              Slide {safeIndex + 1} de {slides.length}
            </span>
          </div>

          {/* Card limpo do Slide */}
          <div
            className={`flex min-h-[14rem] flex-col justify-between rounded-2xl border p-5 sm:p-6 transition-colors ${
              isLight
                ? "border-[#E4E4E2] bg-white text-[#111111]"
                : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]"
            }`}
          >
            <div
              className={`flex items-center justify-between border-b pb-3 text-[11px] uppercase tracking-[0.08em] ${
                isLight ? "border-[#EAEAE8] text-[#5C5C5A]" : "border-[var(--surface-dark-border)] text-[var(--text-dark-muted)]"
              }`}
            >
              <span>Caderno.</span>
              <span className="tabular-nums">
                {String(safeIndex + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
              </span>
            </div>

            <div className="my-auto py-4">
              <h3 className="text-xl font-bold tracking-tight sm:text-2xl">
                {current.title}
              </h3>
              {current.bullets.length === 1 ? (
                <p
                  className={`mt-3 text-sm leading-relaxed sm:text-base ${
                    isLight ? "text-[#333331]" : "text-[var(--text-dark-secondary)]"
                  }`}
                >
                  {current.bullets[0]}
                </p>
              ) : current.bullets.length > 1 ? (
                <ul className="mt-4 space-y-2.5">
                  {current.bullets.map((bullet, idx) => (
                    <li
                      key={idx}
                      className={`border-l-2 pl-3 text-sm leading-relaxed ${
                        isLight
                          ? "border-[#D0D0CC] text-[#333331]"
                          : "border-[#3A3A3A] text-[var(--text-dark-secondary)]"
                      }`}
                    >
                      {bullet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div
              className={`truncate border-t pt-2.5 text-[11px] ${
                isLight ? "border-[#EAEAE8] text-[#7A7A78]" : "border-[var(--surface-dark-border)] text-[var(--text-dark-muted)]"
              }`}
            >
              {title}
            </div>
          </div>

          {/* Barra de navegação fora do slide */}
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safeIndex === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="gap-1"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Anterior</span>
            </Button>

            <div className="flex flex-1 items-center justify-center gap-1.5" aria-hidden="true">
              {slides.slice(0, 12).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  tabIndex={-1}
                  onClick={() => setIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? "w-5 bg-white"
                      : "w-1.5 bg-[var(--surface-dark-border)] hover:bg-[var(--text-dark-muted)]"
                  }`}
                />
              ))}
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={safeIndex >= slides.length - 1}
              onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
              className="gap-1"
            >
              <span>Próximo</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {onSaveToLibrary && (
                <>
                  {spaces.length > 0 && !saved && (
                    <select
                      aria-label="Espaço para salvar apresentação"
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
                        <span>Salvo</span>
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
                onClick={handleDownloadHtml}
                className="gap-1.5"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>.html</span>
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
      ) : null}
    </Modal>
  );
}
