"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { parseContentToSlides } from "@/shared/lib/artifact-export";
import type { LibraryItem } from "@/shared/types/domain";
import { RichTextContent, SlidesPreviewModal } from "@/shared/ui";
import boardStyles from "./boardStyles";
import styles from "../library.module.css";
import type { BoardEditorSlots } from "../model/libraryTypes";
import { readerLabel } from "../viewmodel/boardPresentation";
import {
  useLibraryReaderLookup,
  useLibraryReaderViewModel,
} from "../viewmodel/useLibraryReaderViewModel";
import { PageStickyNotes } from "./PageStickyNotes";
import { ReaderAiPanel } from "./ReaderAiPanel";
import { ReaderNotesPanel } from "./ReaderNotesPanel";
import { ReaderOutlinePanel } from "./ReaderOutlinePanel";
import { ReaderPdfPage } from "./ReaderPdfPage";
import { ReaderToolbar } from "./ReaderToolbar";
import { DocumentTools } from "./DocumentTools";
import { WordEditor } from "./WordEditor";

export type { BoardEditorSlots };

export function LibraryReader({
  id,
  onBack,
  directLink,
}: {
  id: string;
  onBack?: () => void;
  directLink?: boolean;
}) {
  const { item } = useLibraryReaderLookup(id);
  const pageBoard =
    item &&
    (item.studio ||
      (directLink &&
        item.type === "Documento" &&
        !item.studio &&
        !item.sticky &&
        readerLabel(item) !== "Ler PDF"))
      ? item.boardId || item.id
      : "";

  useEffect(() => {
    if (pageBoard) {
      location.replace("/biblioteca?" + new URLSearchParams({ quadro: pageBoard, ler: id }));
    }
  }, [pageBoard, id]);

  if (pageBoard) return null;
  if (!item) {
    return (
      <main className="grid min-h-dvh place-content-center gap-4 text-center text-white">
        <p>Este material não está disponível para leitura.</p>
        <Link className="underline" href="/biblioteca">
          Voltar à Biblioteca
        </Link>
      </main>
    );
  }
  return <Reader key={JSON.stringify([item.id, item.fileId])} item={item} onBack={onBack} />;
}

export function Reader({
  item,
  onBack,
  board,
}: {
  item: LibraryItem;
  onBack?: () => void;
  board?: BoardEditorSlots;
}) {
  const [vm, actions] = useLibraryReaderViewModel({ item, onBack, board });

  const Container = vm.embedded ? "section" : "main";

  const toolbar = (
    <ReaderToolbar
      item={item}
      board={board}
      onBack={onBack}
      editable={vm.editable}
      pdf={vm.pdf}
      page={vm.page}
      zoom={vm.zoom}
      title={vm.title}
      draft={vm.draft}
      mode={vm.mode}
      dirty={vm.dirty}
      saveLabel={vm.saveLabel}
      syncStatus={vm.syncStatus}
      historyIndex={vm.historyIndex}
      historyLength={vm.history.length}
      outlineCount={vm.outline.length}
      outlineOpen={vm.outlineOpen}
      notesOpen={vm.notesOpen}
      aiOpen={vm.aiOpen}
      exportOpen={vm.exportOpen}
      zenMode={vm.zenMode}
      showStickyOnPage={vm.showStickyOnPage}
      paperLight={vm.paperLight}
      onTitleChange={actions.setTitle}
      onTitleBlur={() => actions.commitSave(vm.title, vm.draft)}
      onModeChange={actions.setMode}
      onPushContent={actions.pushContent}
      onRestoreVersion={actions.restoreVersion}
      onSave={() => actions.commitSave(vm.title, vm.draft)}
      onToggleOutline={() => actions.setOutlineOpen((open) => !open)}
      onToggleNotes={() => {
        actions.setNotesOpen((open) => !open);
        actions.setAiOpen(false);
      }}
      onToggleAi={() => {
        actions.setAiOpen((open) => !open);
        actions.setNotesOpen(false);
      }}
      onToggleExport={() => actions.setExportOpen((v) => !v)}
      onDownloadPdf={() => {
        actions.setExportOpen(false);
        void import("@/shared/lib/pdf-generator").then(({ downloadDocumentPdf }) =>
          downloadDocumentPdf(vm.title || item.title, vm.draft),
        );
      }}
      onOpenSlides={() => {
        actions.setExportOpen(false);
        actions.setSlidesOpen(true);
      }}
      onDownloadWord={() => {
        actions.setExportOpen(false);
        actions.downloadWord();
      }}
      onDownloadMarkdown={() => {
        actions.setExportOpen(false);
        actions.downloadMarkdown();
      }}
      onToggleZen={() => {
        board?.focusSheet(!vm.zenMode);
        actions.setZenMode((v) => !v);
      }}
      onPageChange={actions.setPage}
      onZoomChange={actions.setZoom}
      onUndo={actions.undo}
      onRedo={actions.redo}
      onApplyFormat={actions.applyFormat}
      onInsertTable={actions.insertTable}
      onInsertDivider={actions.insertDivider}
      onOpenStickyNotes={() => {
        actions.setAiOpen(false);
        actions.setNotesOpen(true);
      }}
      onToggleShowSticky={() => actions.setShowStickyOnPage((v) => !v)}
      onTogglePaperLight={() => actions.setPaperLight((v) => !v)}
    />
  );

  const outlinePanel = vm.editable && vm.outlineOpen ? (
    <ReaderOutlinePanel outline={vm.outline} onJumpToOffset={actions.jumpToOffset} />
  ) : null;

  const paper = (
    <div
      ref={vm.viewport}
      className={board ? "min-w-0" : "min-h-0 flex-1 overflow-auto p-2 sm:p-6"}
      onBlur={(e) => {
        if (board && vm.dirty && !e.currentTarget.contains(e.relatedTarget)) {
          actions.commitSave(vm.title, vm.draft);
        }
      }}
      tabIndex={0}
    >
      {vm.error ? (
        <p role="alert">
          Não foi possível abrir o material. Recarregue a aba ou baixe o original.
        </p>
      ) : vm.pdf ? (
        <ReaderPdfPage pdf={vm.pdf} page={vm.page} zoom={vm.zoom} />
      ) : vm.editable ? (
        <div
          ref={vm.pageContainerRef}
          className={
            vm.mode === "split"
              ? "relative mx-auto grid h-full max-w-6xl gap-4 lg:grid-cols-2"
              : "relative mx-auto h-full max-w-[52rem]"
          }
        >
          {vm.showStickyOnPage && (
            <PageStickyNotes
              notes={item.stickyNotes ?? []}
              containerRef={vm.pageContainerRef}
              onMoveNote={actions.moveStickyNote}
              onRemoveNote={actions.removeStickyNote}
            />
          )}
          {vm.mode === "word" && (
            <WordEditor
              typography={item.typography}
              markdown={vm.draft}
              onChangeMarkdown={actions.pushContent}
              paperLight={vm.paperLight}
              zoom={vm.zoom}
              editorRef={vm.wordRef}
              onSelection={actions.setWordSelection}
            />
          )}
          {(vm.mode === "edit" || vm.mode === "split") && (
            <textarea
              ref={vm.editorRef}
              aria-label="Conteúdo do documento"
              value={vm.draft}
              onChange={(e) => actions.pushContent(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
                  e.preventDefault();
                  actions.applyFormat("**", "**", "negrito");
                } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
                  e.preventDefault();
                  actions.applyFormat("*", "*", "itálico");
                }
              }}
              onSelect={actions.syncSelection}
              onKeyUp={actions.syncSelection}
              onMouseUp={actions.syncSelection}
              placeholder="Escreva normalmente seu texto aqui. No final, clique em 'Ajeitar com IA' para organizar e formatar…"
              style={{ fontSize: vm.zoom * 0.16 + "px" }}
              className="min-h-[calc(100dvh-13.5rem)] w-full resize-none rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-6 leading-relaxed text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:p-8"
            />
          )}
          {(vm.mode === "preview" || vm.mode === "split") && (
            <article
              className={`${styles.paper} rounded-2xl border transition-colors ${
                vm.paperLight
                  ? "border-[#E4E4E2] bg-white text-[#111111]"
                  : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] text-[var(--text-dark-primary)]"
              }`}
              style={{ fontSize: vm.zoom * 0.18 + "px" }}
            >
              <div className="mb-4 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => actions.setPaperLight((v) => !v)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] transition-colors ${
                    vm.paperLight
                      ? "border-[#E4E4E2] bg-[#F6F6F5] text-[#5C5C5A] hover:text-[#111111]"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  {vm.paperLight ? "Modo escuro" : "Papel claro (TCC)"}
                </button>
              </div>
              {vm.draft.trim() ? (
                <RichTextContent content={vm.draft} tone={vm.paperLight ? "light" : "dark"} />
              ) : (
                <p className="text-sm text-[var(--text-dark-secondary)]">
                  Prévia vazia. Digite no editor para visualizar aqui.
                </p>
              )}
            </article>
          )}
        </div>
      ) : (
        <p role="status">Abrindo material…</p>
      )}
    </div>
  );

  const sidePanels = (
    <>
      {vm.notesOpen && (
        <ReaderNotesPanel
          stickyNotes={item.stickyNotes ?? []}
          generalNotes={item.notes ?? ""}
          selectedText={vm.selectedText}
          onChangeStickyNotes={actions.updateStickyNotes}
          onChangeGeneralNotes={actions.updateGeneralNotes}
          onClose={() => actions.setNotesOpen(false)}
        />
      )}

      {vm.aiOpen && (
        <ReaderAiPanel
          writeDirectly={vm.inBoard}
          title={vm.title || item.title}
          content={vm.pdf ? vm.pdfContext : vm.draft}
          selectedText={vm.editable ? vm.selectedText : ""}
          editable={vm.editable}
          onReplaceSelection={actions.replaceSelectionFromAi}
          onInsert={actions.insertFromAi}
          onReplaceAll={(text) => actions.pushContent(text)}
          onClose={() => actions.setAiOpen(false)}
        />
      )}
    </>
  );

  const footer = vm.editable ? (
    <>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] px-4 py-1.5 text-xs text-[var(--text-dark-secondary)] sm:px-6">
        <span className="tabular-nums">
          {vm.wordCount} {vm.wordCount === 1 ? "palavra" : "palavras"} · {vm.charCount}{" "}
          {vm.charCount === 1 ? "caractere" : "caracteres"} · ~
          {Math.max(1, Math.ceil(vm.wordCount / 200))} min de leitura
        </span>
        <span role="status" aria-live="polite">
          {vm.syncStatus === "error"
            ? "Falha ao sincronizar"
            : vm.syncStatus === "saving"
              ? "Sincronizando…"
              : vm.dirty
                ? "Alterações pendentes · Ctrl+S para salvar"
                : "Tudo salvo"}
        </span>
      </footer>
      <SlidesPreviewModal
        open={vm.slidesOpen}
        onClose={() => actions.setSlidesOpen(false)}
        title={vm.title || item.title}
        slides={parseContentToSlides(vm.title || item.title, vm.draft)}
      />
    </>
  ) : null;

  if (board) {
    return (
      <>
        {vm.active && vm.editable && board.documentTools && createPortal(
          <DocumentTools item={item} actions={actions} mode={vm.mode} />, board.documentTools,
        )}
        {vm.active && <div className={boardStyles.editorToolbar}>{toolbar}</div>}
        {paper}
        {vm.active &&
          board.side &&
          createPortal(
            <>
              {outlinePanel}
              {sidePanels}
            </>,
            board.side,
          )}
        {vm.active && board.footer && createPortal(footer, board.footer)}
      </>
    );
  }

  return (
    <Container
      className={`flex h-dvh flex-col bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)] ${
        vm.embedded ? "min-w-0 md:h-[max(36rem,calc(100dvh-8rem))]" : ""
      }`}
    >
      {toolbar}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {outlinePanel}
        {paper}
        {sidePanels}
      </div>
      {footer}
    </Container>
  );
}
