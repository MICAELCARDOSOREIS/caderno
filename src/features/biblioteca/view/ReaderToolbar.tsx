"use client";

import type React from "react";
import Link from "next/link";
import {
  Bold,
  ChevronLeft,
  ChevronRight,
  Code,
  Columns2,
  Download,
  Edit3,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  ListTree,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Presentation,
  Printer,
  Quote,
  Redo2,
  Save,
  Sparkles,
  StickyNote,
  Table2,
  Undo2,
} from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import styles from "../library.module.css";
import type { BoardEditorSlots, ReaderViewMode } from "../model/libraryTypes";
import { fileUrl } from "../viewmodel/boardPresentation";
import { Organize } from "./Organize";
import { PdfBookmarks, ReaderHistory } from "./ReaderHistory";

type PdfLike = { numPages: number } | null;

type ReaderToolbarProps = {
  item: LibraryItem;
  board?: BoardEditorSlots;
  onBack?: () => void;
  editable: boolean;
  pdf: PdfLike;
  page: number;
  zoom: number;
  title: string;
  draft: string;
  mode: ReaderViewMode;
  dirty: boolean;
  saveLabel: string;
  syncStatus: string;
  historyIndex: number;
  historyLength: number;
  outlineCount: number;
  outlineOpen: boolean;
  notesOpen: boolean;
  aiOpen: boolean;
  exportOpen: boolean;
  zenMode: boolean;
  showStickyOnPage: boolean;
  paperLight: boolean;
  onTitleChange: (title: string) => void;
  onTitleBlur: () => void;
  onModeChange: (mode: ReaderViewMode) => void;
  onPushContent: (next: string) => void;
  onRestoreVersion: (version: { title: string; content: string }) => void;
  onSave: () => void;
  onToggleOutline: () => void;
  onToggleNotes: () => void;
  onToggleAi: () => void;
  onToggleExport: () => void;
  onDownloadPdf: () => void;
  onOpenSlides: () => void;
  onDownloadWord: () => void;
  onDownloadMarkdown: () => void;
  onToggleZen: () => void;
  onPageChange: (page: number) => void;
  onZoomChange: (zoom: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onApplyFormat: (
    prefix: string,
    suffix?: string,
    placeholder?: string,
    linePrefix?: boolean,
  ) => void;
  onInsertTable: () => void;
  onInsertDivider: () => void;
  onOpenStickyNotes: () => void;
  onToggleShowSticky: () => void;
  onTogglePaperLight: () => void;
};

function ToolbarButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-default disabled:opacity-45"
    >
      {icon}
    </button>
  );
}

export function ReaderToolbar({
  item,
  board,
  onBack,
  editable,
  pdf,
  page,
  zoom,
  title,
  draft,
  mode,
  dirty,
  saveLabel,
  syncStatus,
  historyIndex,
  historyLength,
  outlineCount,
  outlineOpen,
  notesOpen,
  aiOpen,
  exportOpen,
  zenMode,
  showStickyOnPage,
  paperLight,
  onTitleChange,
  onTitleBlur,
  onModeChange,
  onPushContent,
  onRestoreVersion,
  onSave,
  onToggleOutline,
  onToggleNotes,
  onToggleAi,
  onToggleExport,
  onDownloadPdf,
  onOpenSlides,
  onDownloadWord,
  onDownloadMarkdown,
  onToggleZen,
  onPageChange,
  onZoomChange,
  onUndo,
  onRedo,
  onApplyFormat,
  onInsertTable,
  onInsertDivider,
  onOpenStickyNotes,
  onToggleShowSticky,
  onTogglePaperLight,
}: ReaderToolbarProps) {
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--surface-dark-border)] px-4 py-2.5 sm:px-6">
        {board ? null : onBack ? (
          <button
            type="button"
            className="inline-flex min-h-9 cursor-pointer items-center text-sm hover:underline"
            onClick={() => {
              if (dirty) onSave();
              onBack();
            }}
          >
            <ChevronLeft size={16} /> Voltar ao quadro
          </button>
        ) : (
          <Link href="/biblioteca" className="inline-flex min-h-9 items-center text-sm hover:underline">
            <ChevronLeft size={16} /> Biblioteca
          </Link>
        )}

        {editable ? (
          <input
            type="text"
            aria-label="Título do documento"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            onBlur={onTitleBlur}
            className="min-w-[10rem] flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-medium hover:border-[var(--surface-dark-border)] focus:border-[var(--surface-dark-border)] focus:bg-[var(--surface-dark-card)] focus:outline-none"
          />
        ) : (
          <h1 className="min-w-0 flex-1 truncate text-sm font-medium" title={item.title}>
            {item.title}
          </h1>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {editable && (
            <>
              <div
                role="group"
                aria-label="Modo de exibição"
                className="inline-flex rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-0.5 text-xs"
              >
                <button
                  type="button"
                  aria-pressed={mode === "word"}
                  onClick={() => onModeChange("word")}
                  className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 ${
                    mode === "word"
                      ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                      : "text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  <Edit3 size={13} aria-hidden />
                  Word
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "edit"}
                  onClick={() => onModeChange("edit")}
                  className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 ${
                    mode === "edit"
                      ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                      : "text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  Markdown
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "split"}
                  onClick={() => onModeChange("split")}
                  className={`hidden min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 lg:inline-flex ${
                    mode === "split"
                      ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                      : "text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  <Columns2 size={13} aria-hidden />
                  Dividido
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "preview"}
                  onClick={() => onModeChange("preview")}
                  className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 ${
                    mode === "preview"
                      ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                      : "text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  <Eye size={13} aria-hidden />
                  Visualizar
                </button>
              </div>

              <Organize item={item} draft={draft} change={onPushContent} />
              <ReaderHistory
                item={item}
                title={title}
                draft={draft}
                restore={onRestoreVersion}
              />
              <button
                type="button"
                onClick={onSave}
                aria-label="Salvar documento"
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 text-xs hover:bg-[var(--surface-dark-elevated)]"
              >
                <Save size={14} aria-hidden />
                <span>
                  {dirty
                    ? "Salvar"
                    : syncStatus === "error"
                      ? "Tentar novamente"
                      : syncStatus === "saving"
                        ? "Salvando…"
                        : saveLabel}
                </span>
              </button>
            </>
          )}

          {editable && (
            <button
              type="button"
              aria-pressed={outlineOpen}
              onClick={onToggleOutline}
              className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs ${
                outlineOpen
                  ? "border-white bg-white font-medium text-[#111111]"
                  : "border-[var(--surface-dark-border)] hover:bg-[var(--surface-dark-elevated)]"
              }`}
            >
              <ListTree size={14} aria-hidden />
              <span>Sumário{outlineCount > 0 ? ` (${outlineCount})` : ""}</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={notesOpen}
            onClick={onToggleNotes}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              notesOpen
                ? "border-white bg-white font-medium text-[#111111]"
                : "border-[var(--surface-dark-border)] hover:bg-[var(--surface-dark-elevated)]"
            }`}
          >
            <StickyNote size={14} aria-hidden />
            <span>
              Post-its
              {(item.stickyNotes?.length ?? 0) > 0 ? ` (${item.stickyNotes?.length})` : ""}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={aiOpen}
            onClick={onToggleAi}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              aiOpen
                ? "border-white bg-white font-medium text-[#111111]"
                : "border-[var(--surface-dark-border)] hover:bg-[var(--surface-dark-elevated)]"
            }`}
          >
            <Sparkles size={14} aria-hidden />
            Assistente IA
          </button>

          {item.fileId && (
            <a
              href={fileUrl(item.fileId)}
              download={item.fileName}
              aria-label="Baixar original"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 text-xs hover:bg-[var(--surface-dark-elevated)]"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Baixar original</span>
            </a>
          )}
          {editable && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={exportOpen}
                aria-haspopup="menu"
                onClick={onToggleExport}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 text-xs hover:bg-[var(--surface-dark-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Download size={14} aria-hidden />
                <span>Exportar</span>
              </button>
              {exportOpen && (
                <div
                  role="menu"
                  aria-label="Opções de exportação"
                  className="absolute right-0 top-11 z-40 w-44 rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-1.5 shadow-xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onDownloadPdf}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)]"
                  >
                    <Printer size={14} aria-hidden />
                    <span>Baixar PDF (TCC)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onOpenSlides}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)]"
                  >
                    <Presentation size={14} aria-hidden />
                    <span>Ver como Slides</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onDownloadWord}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)]"
                  >
                    <Download size={14} aria-hidden />
                    <span>Word (.doc)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onDownloadMarkdown}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)]"
                  >
                    <Download size={14} aria-hidden />
                    <span>Markdown (.md)</span>
                  </button>
                </div>
              )}
            </div>
          )}
          {editable && (
            <button
              type="button"
              aria-pressed={zenMode}
              aria-label={zenMode ? "Sair do modo foco" : "Modo foco"}
              title={zenMode ? "Mostrar barra de formatação" : "Ocultar barra de formatação"}
              onClick={onToggleZen}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-2.5 text-xs hover:bg-[var(--surface-dark-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {zenMode ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />}
            </button>
          )}

          <div className={styles.readerTools}>
            {pdf && (
              <>
                <button
                  disabled={page === 1}
                  aria-label="Página anterior"
                  onClick={() => onPageChange(page - 1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <input
                  key={page}
                  type="number"
                  min={1}
                  max={pdf.numPages}
                  aria-label="Página"
                  defaultValue={page}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  onBlur={(e) => {
                    const next = e.target.valueAsNumber;
                    if (e.target.validity.valid && Number.isInteger(next)) onPageChange(next);
                    else e.target.value = String(page);
                  }}
                />
                <span>de {pdf.numPages}</span>
                <PdfBookmarks item={item} page={page} go={onPageChange} />
                <button
                  disabled={page === pdf.numPages}
                  aria-label="Próxima página"
                  onClick={() => onPageChange(page + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            <button
              aria-label={board ? "Diminuir texto" : "Diminuir zoom"}
              disabled={zoom <= 50}
              onClick={() => onZoomChange(zoom - 25)}
            >
              <Minus size={16} />
            </button>
            <button
              aria-label={board ? "Restaurar tamanho do texto" : "Restaurar zoom"}
              onClick={() => onZoomChange(100)}
            >
              {zoom}%
            </button>
            <button
              aria-label={board ? "Aumentar texto" : "Aumentar zoom"}
              disabled={zoom >= 250}
              onClick={() => onZoomChange(zoom + 25)}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      </header>

      {editable && mode !== "preview" && !zenMode && (
        <div
          role="toolbar"
          aria-label="Ferramentas de formatação"
          onMouseDown={(e) => {
            if (mode === "word") e.preventDefault();
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            const buttons = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
            );
            const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
            if (idx === -1) return;
            e.preventDefault();
            const next =
              e.key === "ArrowRight"
                ? (idx + 1) % buttons.length
                : (idx - 1 + buttons.length) % buttons.length;
            buttons[next]?.focus();
          }}
          className="flex flex-wrap items-center gap-1 border-b border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-4 py-1.5 sm:px-6"
        >
          <ToolbarButton
            label="Desfazer"
            disabled={historyIndex <= 0}
            onClick={onUndo}
            icon={<Undo2 size={15} />}
          />
          <ToolbarButton
            label="Refazer"
            disabled={historyIndex >= historyLength - 1}
            onClick={onRedo}
            icon={<Redo2 size={15} />}
          />
          <span className="mx-1 h-4 w-px bg-[var(--surface-dark-border)]" aria-hidden />
          <ToolbarButton
            label="Título 1"
            onClick={() => onApplyFormat("# ", "", "Título", true)}
            icon={<Heading1 size={15} />}
          />
          <ToolbarButton
            label="Título 2"
            onClick={() => onApplyFormat("## ", "", "Subtítulo", true)}
            icon={<Heading2 size={15} />}
          />
          <ToolbarButton
            label="Título 3"
            onClick={() => onApplyFormat("### ", "", "Seção", true)}
            icon={<Heading3 size={15} />}
          />
          <span className="mx-1 h-4 w-px bg-[var(--surface-dark-border)]" aria-hidden />
          <ToolbarButton
            label="Negrito"
            onClick={() => onApplyFormat("**", "**", "negrito")}
            icon={<Bold size={15} />}
          />
          <ToolbarButton
            label="Itálico"
            onClick={() => onApplyFormat("*", "*", "itálico")}
            icon={<Italic size={15} />}
          />
          <ToolbarButton
            label="Grifar trecho"
            onClick={() => onApplyFormat("==", "==", "destaque")}
            icon={<Highlighter size={15} />}
          />
          <ToolbarButton
            label="Código"
            onClick={() => onApplyFormat("`", "`", "código")}
            icon={<Code size={15} />}
          />
          <span className="mx-1 h-4 w-px bg-[var(--surface-dark-border)]" aria-hidden />
          <ToolbarButton
            label="Lista com marcadores"
            onClick={() => onApplyFormat("- ", "", "Item", true)}
            icon={<List size={15} />}
          />
          <ToolbarButton
            label="Lista numerada"
            onClick={() => onApplyFormat("1. ", "", "Item", true)}
            icon={<ListOrdered size={15} />}
          />
          <ToolbarButton
            label="Citação"
            onClick={() => onApplyFormat("> ", "", "Citação", true)}
            icon={<Quote size={15} />}
          />
          <ToolbarButton
            label="Inserir link"
            onClick={() => onApplyFormat("[", "](https://)", "texto do link")}
            icon={<Link2 size={15} />}
          />
          <ToolbarButton
            label="Inserir tabela"
            onClick={onInsertTable}
            icon={<Table2 size={15} />}
          />
          <ToolbarButton
            label="Inserir divisor"
            onClick={onInsertDivider}
            icon={<Minus size={15} />}
          />
          <ToolbarButton
            label="Colar post-it na folha"
            onClick={onOpenStickyNotes}
            icon={<StickyNote size={15} />}
          />
          {(item.stickyNotes?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={onToggleShowSticky}
              className="cursor-pointer rounded-full border border-[var(--surface-dark-border)] px-2.5 py-1 text-[11px] text-[var(--text-dark-secondary)] transition-colors hover:text-white"
            >
              {showStickyOnPage ? "Ocultar post-its" : "Mostrar post-its"}
            </button>
          )}
          <span className="ml-auto" />
          <button
            type="button"
            onClick={onTogglePaperLight}
            className="cursor-pointer rounded-full border border-[var(--surface-dark-border)] px-3 py-1 text-[11px] text-[var(--text-dark-secondary)] transition-colors hover:text-white"
          >
            {paperLight ? "Folha clara" : "Folha escura"}
          </button>
        </div>
      )}
    </>
  );
}
