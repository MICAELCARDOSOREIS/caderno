"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { RichTextContent, SlidesPreviewModal } from "@/shared/ui";
import {
  buildDocumentHtml,
  downloadTextFile,
  parseContentToSlides,
} from "@/shared/lib/artifact-export";
import { downloadDocumentPdf } from "@/shared/lib/pdf-generator";
import { loadDocumentText, fileUrl, pdfDocument } from "./files";
import { ReaderAiPanel } from "./ReaderAiPanel";
import { ReaderNotesPanel } from "./ReaderNotesPanel";
import { Organize } from "./Organize";
import { ReaderHistory, PdfBookmarks } from "./ReaderHistory";
import { PageStickyNotes } from "./PageStickyNotes";
import { readerLabel } from "./readerLinks";
import { WordEditor, type WordEditorHandle } from "./WordEditor";
import styles from "./library.module.css";
import boardStyles from "./board.module.css";

type Pdf = Awaited<ReturnType<typeof pdfDocument>>;
type ViewMode = "word" | "edit" | "split" | "preview";

export type BoardEditorSlots = {
  side: HTMLDivElement | null;
  footer: HTMLDivElement | null;
  active: boolean;
  reveal: (element: HTMLElement) => void;
  focusSheet: (enabled: boolean) => void;
};

export function LibraryReader({ id, onBack, directLink }: { id: string; onBack?: () => void; directLink?: boolean }) {
  const { state } = useCaderno();
  const item = state.library.find((i) => i.id === id && readerLabel(i));
  const pageBoard = item && (item.studio ||
    (directLink && item.type === "Documento" && !item.studio && !item.sticky && readerLabel(item) !== "Ler PDF")) ? item.boardId || item.id : "";
  useEffect(() => {
    if (pageBoard) location.replace("/biblioteca?" + new URLSearchParams({ quadro: pageBoard, ler: id }));
  }, [pageBoard, id]);
  if (pageBoard) return null;
  if (!item)
    return (
      <main className="grid min-h-dvh place-content-center gap-4 text-center text-white">
        <p>Este material não está disponível para leitura.</p>
        <Link className="underline" href="/biblioteca">
          Voltar à Biblioteca
        </Link>
      </main>
    );
  return <Reader key={JSON.stringify([item.id, item.fileId])} item={item} onBack={onBack} />;
}

async function load(item: LibraryItem, signal: AbortSignal) {
  if (!item.fileId || readerLabel(item) !== "Ler PDF") return loadDocumentText(item, signal);
  const response = await fetch(fileUrl(item.fileId), { signal });
  if (!response.ok) throw Error();
  return pdfDocument(await response.arrayBuffer());
}

export function Reader({ item, onBack, board }: { item: LibraryItem; onBack?: () => void; board?: BoardEditorSlots }) {
  const embedded = Boolean(onBack);
  const { updateLibraryItem, syncStatus } = useCaderno();
  const immediate = board && (!item.fileId || (item.content !== undefined && !item.truncated)) ? item.content ?? "" : undefined;
  const [source, setSource] = useState<Pdf | string | undefined>(immediate);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(Math.max(1, item.page || 1));

  // Estado do editor
  const [title, setTitle] = useState(item.title);
  const [draft, setDraft] = useState(immediate ?? "");
  const [history, setHistory] = useState<string[]>([immediate ?? ""]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [mode, setMode] = useState<ViewMode>("word");
  const [dirty, setDirty] = useState(false);
  const [saveLabel, setSaveLabel] = useState("Salvo");
  const [aiOpen, setAiOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [showStickyOnPage, setShowStickyOnPage] = useState(true);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [slidesOpen, setSlidesOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [paperLight, setPaperLight] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const [wordSelection, setWordSelection] = useState("");
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  const viewport = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const wordRef = useRef<WordEditorHandle | null>(null);
  const pageContainerRef = useRef<HTMLDivElement>(null);
  // A chave do leitor muda quando o arquivo é substituído. Alterações de notas
  // e salvamentos não devem baixar o arquivo de novo nem reposicionar a leitura.
  const [initialItem] = useState(item);
  const [loadedInline] = useState(immediate !== undefined);
  const inBoard = !!board;
  const active = !board || board.active;
  const pdf = typeof source === "object" ? source : null;
  const editable = typeof source === "string";

  const outline = useMemo(() => {
    if (!editable || !draft) return [];
    const items: { level: number; text: string; offset: number }[] = [];
    let offset = 0;
    for (const line of draft.split(/\r?\n/)) {
      const match = line.match(/^(#{1,3})\s+(.*)$/);
      if (match) {
        items.push({
          level: match[1].length,
          text: match[2].replace(/\*\*/g, "").trim(),
          offset,
        });
      }
      offset += line.length + 1;
    }
    return items;
  }, [editable, draft]);

  const jumpToOffset = (offset: number) => {
    if (board && (mode === "word" || mode === "preview")) {
      const heading = pageContainerRef.current?.querySelectorAll<HTMLElement>("h1,h2,h3")[outline.findIndex(entry => entry.offset === offset)];
      if (heading) board.reveal(heading);
      return;
    }
    if (mode === "preview") setMode("split");
    window.requestAnimationFrame(() => {
      const el = editorRef.current;
      if (!el) return;
      board?.reveal(el);
      el.focus({ preventScroll: true });
      el.setSelectionRange(offset, offset);
      const before = draft.slice(0, offset).split(/\r?\n/).length;
      el.scrollTop = Math.max(0, (before - 3) * 22);
    });
  };

  useEffect(() => {
    if (inBoard) return;
    document.title = (title || item.title) + " · Caderno";
  }, [title, item.title, inBoard]);

  useEffect(() => {
    if (loadedInline) return;
    const controller = new AbortController();
    const loading = load(initialItem, controller.signal);
    loading
      .then((result) => {
        if (controller.signal.aborted) return;
        if (typeof result !== "string") {
          setPage((n) => Math.min(n, result.numPages));
        } else {
          setDraft(result);
          setHistory([result]);
          setHistoryIndex(0);
        }
        setSource(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => {
      controller.abort();
      void loading
        .then((result) => (typeof result === "string" ? undefined : result.destroy()))
        .catch(() => {});
    };
  }, [initialItem, loadedInline]);

  useEffect(() => {
    if (source === undefined) return;
    if (viewport.current) viewport.current.scrollTop = 0;
    const name = location.hash.slice(1);
    if (!pdf) return;
    if (embedded) {
      updateLibraryItem(item.id, {
        page,
        reading: page === pdf.numPages ? "Concluído" : "Lendo",
        accessed: Date.now(),
      });
      return;
    }
    if (!name.startsWith("leitura-") || !("BroadcastChannel" in window)) return;
    const connection = new BroadcastChannel(name);
    connection.postMessage({ id: item.id, page });
    connection.close();
  }, [source, page, pdf, item.id, embedded, updateLibraryItem]);

  useEffect(() => {
    if (!pdf) return;
    const pages = pdf.numPages;
    function navigate(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (e.key === "ArrowLeft") setPage((n) => Math.max(1, n - 1));
      if (e.key === "ArrowRight") setPage((n) => Math.min(pages, n + 1));
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [pdf]);

  const commitSave = useCallback(
    (nextTitle: string, nextContent: string) => {
      if (!editable) return;
      const cleanTitle = nextTitle.trim() || item.title;
      updateLibraryItem(item.id, {
        title: cleanTitle,
        content: nextContent,
        truncated: false,
        accessed: Date.now(),
      });
      setDirty(false);
      setSaveLabel("Salvo");
    },
    [editable, item.id, item.title, updateLibraryItem],
  );

  // Trocar de folha, filtrar ou sair do quadro não pode descartar a última edição.
  const pending = useRef<{ title: string; content: string } | null>(null);
  useEffect(() => {
    pending.current = inBoard && dirty ? { title: title.trim() || item.title, content: draft } : null;
  }, [inBoard, dirty, title, draft, item.title]);
  useEffect(() => () => {
    if (pending.current) updateLibraryItem(item.id, { ...pending.current, truncated: false });
  }, [item.id, updateLibraryItem]);
  useEffect(() => {
    if (!inBoard || !dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [inBoard, dirty]);

  // Salvamento automático com debounce
  useEffect(() => {
    if (!editable || !dirty) return;
    setSaveLabel("Salvando…");
    const timer = window.setTimeout(() => {
      commitSave(title, draft);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [editable, dirty, title, draft, commitSave]);

  useEffect(() => {
    if ((!embedded && !inBoard) || !dirty) return;
    const saveOnBack = () => commitSave(title, draft);
    window.addEventListener("popstate", saveOnBack);
    return () => window.removeEventListener("popstate", saveOnBack);
  }, [embedded, inBoard, dirty, commitSave, title, draft]);

  // Atalho Ctrl+S / Cmd+S
  useEffect(() => {
    if (!editable || !active) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        commitSave(title, draft);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editable, active, title, draft, commitSave]);

  function pushContent(next: string) {
    if (next === draft) return;
    setWordSelection("");
    const truncated = history.slice(0, historyIndex + 1);
    const updated = [...truncated, next].slice(-50);
    setHistory(updated);
    setHistoryIndex(updated.length - 1);
    setDraft(next);
    setDirty(true);
  }

  function undo() {
    if (historyIndex <= 0) return;
    const nextIndex = historyIndex - 1;
    setHistoryIndex(nextIndex);
    setDraft(history[nextIndex]);
    setDirty(true);
  }

  function redo() {
    if (historyIndex >= history.length - 1) return;
    const nextIndex = historyIndex + 1;
    setHistoryIndex(nextIndex);
    setDraft(history[nextIndex]);
    setDirty(true);
  }

  function syncSelection() {
    const el = editorRef.current;
    if (!el) return;
    setSelection({ start: el.selectionStart, end: el.selectionEnd });
  }

  function applyFormat(
    prefix: string,
    suffix = "",
    placeholder = "texto",
    linePrefix = false,
  ) {
    if (mode === "word" && wordRef.current) {
      if (prefix === "# ") return wordRef.current.exec("formatBlock", "H1");
      if (prefix === "## ") return wordRef.current.exec("formatBlock", "H2");
      if (prefix === "### ") return wordRef.current.exec("formatBlock", "H3");
      if (prefix === "**") return wordRef.current.exec("bold");
      if (prefix === "*") return wordRef.current.exec("italic");
      if (prefix === "- ") return wordRef.current.exec("insertUnorderedList");
      if (prefix === "1. ") return wordRef.current.exec("insertOrderedList");
      if (prefix === "> ") return wordRef.current.exec("formatBlock", "BLOCKQUOTE");
      if (prefix === "`") {
        return wordRef.current.insertHtml(`<code>${placeholder}</code>`);
      }
      if (prefix === "==") {
        const selected = window.getSelection()?.toString().trim() || placeholder;
        const mark = document.createElement("mark");
        mark.textContent = selected;
        return wordRef.current.insertHtml(mark.outerHTML);
      }
      if (prefix === "[") {
        return wordRef.current.insertHtml(`<a href="https://">${placeholder}</a>`);
      }
    }

    const el = editorRef.current;
    const start = el ? el.selectionStart : selection.start;
    const end = el ? el.selectionEnd : selection.end;
    const selected = draft.slice(start, end);

    let replacement = "";
    let cursorStart = start;
    let cursorEnd = start;

    if (linePrefix) {
      const block = selected || placeholder;
      const lines = block.split("\n").map((line, idx) =>
        prefix === "1. " ? `${idx + 1}. ${line}` : `${prefix}${line}`,
      );
      replacement = lines.join("\n");
      cursorStart = start;
      cursorEnd = start + replacement.length;
    } else {
      const inner = selected || placeholder;
      replacement = `${prefix}${inner}${suffix}`;
      cursorStart = start + prefix.length;
      cursorEnd = cursorStart + inner.length;
    }

    const next = draft.slice(0, start) + replacement + draft.slice(end);
    pushContent(next);

    window.requestAnimationFrame(() => {
      if (!editorRef.current) return;
      editorRef.current.focus();
      editorRef.current.setSelectionRange(cursorStart, cursorEnd);
      setSelection({ start: cursorStart, end: cursorEnd });
    });
  }

  function insertDivider() {
    if (mode === "word" && wordRef.current) {
      wordRef.current.insertHtml("<hr />");
      return;
    }
    const el = editorRef.current;
    const start = el ? el.selectionStart : draft.length;
    const end = el ? el.selectionEnd : draft.length;
    const insert = "\n\n---\n\n";
    const next = draft.slice(0, start) + insert + draft.slice(end);
    pushContent(next);
  }

  function insertTable() {
    if (mode === "word" && wordRef.current) {
      wordRef.current.insertHtml(
        "<table><thead><tr><th>Coluna 1</th><th>Coluna 2</th></tr></thead><tbody><tr><td>Item 1</td><td>Valor 1</td></tr></tbody></table><p><br></p>"
      );
      return;
    }
    const el = editorRef.current;
    const start = el ? el.selectionStart : draft.length;
    const end = el ? el.selectionEnd : draft.length;
    const insert = "\n\n| Coluna 1 | Coluna 2 |\n| --- | --- |\n| Item 1 | Valor 1 |\n\n";
    const next = draft.slice(0, start) + insert + draft.slice(end);
    pushContent(next);
  }

  function downloadWord() {
    const html = buildDocumentHtml(title || item.title, draft, "editorial");
    const slug =
      (title || "documento")
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, "-")
        .replace(/^-|-$/g, "") || "documento";
    downloadTextFile(`${slug}.doc`, html, "application/msword;charset=utf-8");
  }

  function downloadMarkdown() {
    const blob = new Blob([draft], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      (title || "documento")
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, "-")
        .replace(/^-|-$/g, "") + ".md";
    a.click();
    URL.revokeObjectURL(url);
  }

  const selectedText = mode === "word" ? wordSelection : mode === "preview" ? "" : draft.slice(selection.start, selection.end);
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const charCount = draft.length;
  const pdfContext = pdf ? `PDF "${item.title}" (página ${page} de ${pdf.numPages})` : draft;

  const Container = embedded ? "section" : "main";
  const toolbar = (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--surface-dark-border)] px-4 py-2.5 sm:px-6">
        {board ? null : onBack ? (
          <button type="button" className="inline-flex min-h-9 cursor-pointer items-center text-sm hover:underline"
            onClick={() => {
              if (dirty) commitSave(title, draft);
              onBack();
            }}>
            <ChevronLeft size={16} /> Voltar ao quadro
          </button>
        ) : <Link
          href="/biblioteca"
          className="inline-flex min-h-9 items-center text-sm hover:underline"
        >
          <ChevronLeft size={16} /> Biblioteca
        </Link>}

        {editable ? (
          <input
            type="text"
            aria-label="Título do documento"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            onBlur={() => commitSave(title, draft)}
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
                  onClick={() => setMode("word")}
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
                  onClick={() => setMode("edit")}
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
                  onClick={() => setMode("split")}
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
                  onClick={() => setMode("preview")}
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

              <Organize item={item} draft={draft} change={pushContent} />
              <ReaderHistory item={item} title={title} draft={draft} restore={version => {
                setTitle(version.title);
                pushContent(version.content);
                setDirty(false);
                setSaveLabel("Salvo");
              }} />
              <button
                type="button"
                onClick={() => commitSave(title, draft)}
                aria-label="Salvar documento"
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 text-xs hover:bg-[var(--surface-dark-elevated)]"
              >
                <Save size={14} aria-hidden />
                <span>{dirty ? "Salvar" : syncStatus === "error" ? "Tentar novamente" : syncStatus === "saving" ? "Salvando…" : saveLabel}</span>
              </button>
            </>
          )}

          {editable && (
            <button
              type="button"
              aria-pressed={outlineOpen}
              onClick={() => setOutlineOpen((open) => !open)}
              className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs ${
                outlineOpen
                  ? "border-white bg-white font-medium text-[#111111]"
                  : "border-[var(--surface-dark-border)] hover:bg-[var(--surface-dark-elevated)]"
              }`}
            >
              <ListTree size={14} aria-hidden />
              <span>Sumário{outline.length > 0 ? ` (${outline.length})` : ""}</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={notesOpen}
            onClick={() => {
              setNotesOpen((open) => !open);
              setAiOpen(false);
            }}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              notesOpen
                ? "border-white bg-white font-medium text-[#111111]"
                : "border-[var(--surface-dark-border)] hover:bg-[var(--surface-dark-elevated)]"
            }`}
          >
            <StickyNote size={14} aria-hidden />
            <span>
              Post-its{(item.stickyNotes?.length ?? 0) > 0 ? ` (${item.stickyNotes?.length})` : ""}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={aiOpen}
            onClick={() => {
              setAiOpen((open) => !open);
              setNotesOpen(false);
            }}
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
                  onClick={() => setExportOpen((v) => !v)}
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
                      onClick={() => {
                        setExportOpen(false);
                        downloadDocumentPdf(title || item.title, draft);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)] cursor-pointer"
                    >
                      <Printer size={14} aria-hidden />
                      <span>Baixar PDF (TCC)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportOpen(false);
                        setSlidesOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)] cursor-pointer"
                    >
                      <Presentation size={14} aria-hidden />
                      <span>Ver como Slides</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportOpen(false);
                        downloadWord();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)] cursor-pointer"
                    >
                      <Download size={14} aria-hidden />
                      <span>Word (.doc)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportOpen(false);
                        downloadMarkdown();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-dark-primary)] hover:bg-[var(--surface-dark-elevated)] cursor-pointer"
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
              onClick={() => { board?.focusSheet(!zenMode); setZenMode(v => !v); }}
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
                  onClick={() => setPage(page - 1)}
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
                    if (e.target.validity.valid && Number.isInteger(next))
                      setPage(next);
                    else e.target.value = String(page);
                  }}
                />
                <span>de {pdf.numPages}</span>
                <PdfBookmarks item={item} page={page} go={setPage} />
                <button
                  disabled={page === pdf.numPages}
                  aria-label="Próxima página"
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            <button
              aria-label={board ? "Diminuir texto" : "Diminuir zoom"}
              disabled={zoom <= 50}
              onClick={() => setZoom(zoom - 25)}
            >
              <Minus size={16} />
            </button>
            <button aria-label={board ? "Restaurar tamanho do texto" : "Restaurar zoom"} onClick={() => setZoom(100)}>
              {zoom}%
            </button>
            <button
              aria-label={board ? "Aumentar texto" : "Aumentar zoom"}
              disabled={zoom >= 250}
              onClick={() => setZoom(zoom + 25)}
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
          onMouseDown={e => { if (mode === "word") e.preventDefault(); }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            const buttons = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")
            );
            const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
            if (idx === -1) return;
            e.preventDefault();
            const next = e.key === "ArrowRight"
              ? (idx + 1) % buttons.length
              : (idx - 1 + buttons.length) % buttons.length;
            buttons[next]?.focus();
          }}
          className="flex flex-wrap items-center gap-1 border-b border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] px-4 py-1.5 sm:px-6"
        >
          <ToolbarButton
            label="Desfazer"
            disabled={historyIndex <= 0}
            onClick={undo}
            icon={<Undo2 size={15} />}
          />
          <ToolbarButton
            label="Refazer"
            disabled={historyIndex >= history.length - 1}
            onClick={redo}
            icon={<Redo2 size={15} />}
          />
          <span className="mx-1 h-4 w-px bg-[var(--surface-dark-border)]" aria-hidden />
          <ToolbarButton
            label="Título 1"
            onClick={() => applyFormat("# ", "", "Título", true)}
            icon={<Heading1 size={15} />}
          />
          <ToolbarButton
            label="Título 2"
            onClick={() => applyFormat("## ", "", "Subtítulo", true)}
            icon={<Heading2 size={15} />}
          />
          <ToolbarButton
            label="Título 3"
            onClick={() => applyFormat("### ", "", "Seção", true)}
            icon={<Heading3 size={15} />}
          />
          <span className="mx-1 h-4 w-px bg-[var(--surface-dark-border)]" aria-hidden />
          <ToolbarButton
            label="Negrito"
            onClick={() => applyFormat("**", "**", "negrito")}
            icon={<Bold size={15} />}
          />
          <ToolbarButton
            label="Itálico"
            onClick={() => applyFormat("*", "*", "itálico")}
            icon={<Italic size={15} />}
          />
          <ToolbarButton
            label="Grifar trecho"
            onClick={() => applyFormat("==", "==", "destaque")}
            icon={<Highlighter size={15} />}
          />
          <ToolbarButton
            label="Código"
            onClick={() => applyFormat("`", "`", "código")}
            icon={<Code size={15} />}
          />
          <span className="mx-1 h-4 w-px bg-[var(--surface-dark-border)]" aria-hidden />
          <ToolbarButton
            label="Lista com marcadores"
            onClick={() => applyFormat("- ", "", "Item", true)}
            icon={<List size={15} />}
          />
          <ToolbarButton
            label="Lista numerada"
            onClick={() => applyFormat("1. ", "", "Item", true)}
            icon={<ListOrdered size={15} />}
          />
          <ToolbarButton
            label="Citação"
            onClick={() => applyFormat("> ", "", "Citação", true)}
            icon={<Quote size={15} />}
          />
          <ToolbarButton
            label="Inserir link"
            onClick={() => applyFormat("[", "](https://)", "texto do link")}
            icon={<Link2 size={15} />}
          />
          <ToolbarButton
            label="Inserir tabela"
            onClick={insertTable}
            icon={<Table2 size={15} />}
          />
          <ToolbarButton
            label="Inserir divisor"
            onClick={insertDivider}
            icon={<Minus size={15} />}
          />
          <ToolbarButton
            label="Colar post-it na folha"
            onClick={() => { setAiOpen(false); setNotesOpen(true); }}
            icon={<StickyNote size={15} />}
          />
          {(item.stickyNotes?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => setShowStickyOnPage((v) => !v)}
              className="rounded-full border border-[var(--surface-dark-border)] px-2.5 py-1 text-[11px] text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
            >
              {showStickyOnPage ? "Ocultar post-its" : "Mostrar post-its"}
            </button>
          )}
          <span className="ml-auto" />
          <button
            type="button"
            onClick={() => setPaperLight((v) => !v)}
            className="rounded-full border border-[var(--surface-dark-border)] px-3 py-1 text-[11px] text-[var(--text-dark-secondary)] transition-colors hover:text-white cursor-pointer"
          >
            {paperLight ? "Folha clara" : "Folha escura"}
          </button>
        </div>
      )}
    </>
  );
  const outlinePanel = (
    <>
        {editable && outlineOpen && (
          <aside
            aria-label="Sumário do documento"
            className="w-full shrink-0 border-b border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 lg:w-64 lg:overflow-y-auto lg:border-b-0 lg:border-r"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
              Sumário
            </p>
            {outline.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-dark-muted)]">
                Use <code>#</code> ou <code>##</code> para criar seções navegáveis aqui.
              </p>
            ) : (
              <nav aria-label="Seções do documento" className="mt-3 space-y-1">
                {outline.map((entry, idx) => (
                  <button
                    key={`${entry.offset}-${idx}`}
                    type="button"
                    onClick={() => jumpToOffset(entry.offset)}
                    style={{ paddingLeft: `${(entry.level - 1) * 12 + 10}px` }}
                    className="block w-full truncate rounded-lg py-1.5 pr-2 text-left text-xs text-[var(--text-dark-secondary)] transition-colors hover:bg-[var(--surface-dark-elevated)] hover:text-white cursor-pointer"
                  >
                    {entry.text}
                  </button>
                ))}
              </nav>
            )}
          </aside>
        )}
    </>
  );
  const paper = (
    <>
        <div
          ref={viewport}
          className={board ? "min-w-0" : "min-h-0 flex-1 overflow-auto p-2 sm:p-6"}
          onBlur={e => {
            if (board && dirty && !e.currentTarget.contains(e.relatedTarget)) commitSave(title, draft);
          }}
          tabIndex={0}
        >
          {error ? (
            <p role="alert">
              Não foi possível abrir o material. Recarregue a aba ou baixe o original.
            </p>
          ) : pdf ? (
            <PdfPage pdf={pdf} page={page} zoom={zoom} />
          ) : editable ? (
            <div
              ref={pageContainerRef}
              className={
                mode === "split"
                  ? "relative mx-auto grid h-full max-w-6xl gap-4 lg:grid-cols-2"
                  : "relative mx-auto h-full max-w-[52rem]"
              }
            >
              {showStickyOnPage && (
                <PageStickyNotes
                  notes={item.stickyNotes ?? []}
                  containerRef={pageContainerRef}
                  onMoveNote={(noteId, x, y) =>
                    updateLibraryItem(item.id, {
                      stickyNotes: (item.stickyNotes ?? []).map((n) =>
                        n.id === noteId ? { ...n, x, y } : n
                      ),
                    })
                  }
                  onRemoveNote={(noteId) =>
                    updateLibraryItem(item.id, {
                      stickyNotes: (item.stickyNotes ?? []).filter(
                        (n) => n.id !== noteId
                      ),
                    })
                  }
                />
              )}
              {mode === "word" && (
                <WordEditor
                  markdown={draft}
                  onChangeMarkdown={pushContent}
                  paperLight={paperLight}
                  zoom={zoom}
                  editorRef={wordRef}
                  onSelection={setWordSelection}
                />
              )}
              {(mode === "edit" || mode === "split") && (
                <textarea
                  ref={editorRef}
                  aria-label="Conteúdo do documento"
                  value={draft}
                  onChange={(e) => pushContent(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
                      e.preventDefault();
                      applyFormat("**", "**", "negrito");
                    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
                      e.preventDefault();
                      applyFormat("*", "*", "itálico");
                    }
                  }}
                  onSelect={syncSelection}
                  onKeyUp={syncSelection}
                  onMouseUp={syncSelection}
                  placeholder="Escreva normalmente seu texto aqui. No final, clique em 'Ajeitar com IA' para organizar e formatar…"
                  style={{ fontSize: zoom * 0.16 + "px" }}
                  className="min-h-[calc(100dvh-13.5rem)] w-full resize-none rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-6 leading-relaxed text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:p-8"
                />
              )}
              {(mode === "preview" || mode === "split") && (
                <article
                  className={`${styles.paper} rounded-2xl border transition-colors ${
                    paperLight
                      ? "border-[#E4E4E2] bg-white text-[#111111]"
                      : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] text-[var(--text-dark-primary)]"
                  }`}
                  style={{ fontSize: zoom * 0.18 + "px" }}
                >
                  <div className="mb-4 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setPaperLight((v) => !v)}
                      className={`rounded-full border px-3 py-1 text-[11px] transition-colors cursor-pointer ${
                        paperLight
                          ? "border-[#E4E4E2] bg-[#F6F6F5] text-[#5C5C5A] hover:text-[#111111]"
                          : "border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] text-[var(--text-dark-secondary)] hover:text-white"
                      }`}
                    >
                      {paperLight ? "Modo escuro" : "Papel claro (TCC)"}
                    </button>
                  </div>
                  {draft.trim() ? (
                    <RichTextContent content={draft} tone={paperLight ? "light" : "dark"} />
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
    </>
  );
  const sidePanels = (
    <>
        {notesOpen && (
          <ReaderNotesPanel
            stickyNotes={item.stickyNotes ?? []}
            generalNotes={item.notes ?? ""}
            selectedText={selectedText}
            onChangeStickyNotes={(stickyNotes) =>
              updateLibraryItem(item.id, { stickyNotes })
            }
            onChangeGeneralNotes={(notes) =>
              updateLibraryItem(item.id, { notes })
            }
            onClose={() => setNotesOpen(false)}
          />
        )}

        {aiOpen && (
          <ReaderAiPanel
            writeDirectly={inBoard}
            title={title || item.title}
            content={pdf ? pdfContext : draft}
            selectedText={editable ? selectedText : ""}
            editable={editable}
            onReplaceSelection={(text) => {
              if (mode === "word") {
                wordRef.current?.replaceSelection(text);
                return;
              }
              const next =
                draft.slice(0, selection.start) +
                text +
                draft.slice(selection.end);
              pushContent(next);
            }}
            onInsert={(text) => {
              const cursor = editorRef.current?.selectionEnd ?? draft.length;
              const prefix = cursor > 0 && !draft.slice(0, cursor).endsWith("\n") ? "\n\n" : "";
              const next =
                draft.slice(0, cursor) + prefix + text + draft.slice(cursor);
              pushContent(next);
            }}
            onReplaceAll={(text) => {
              pushContent(text);
            }}
            onClose={() => setAiOpen(false)}
          />
        )}
    </>
  );
  const footer = (
    <>
      {editable && (
        <>
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] px-4 py-1.5 text-xs text-[var(--text-dark-secondary)] sm:px-6">
            <span className="tabular-nums">
              {wordCount} {wordCount === 1 ? "palavra" : "palavras"} · {charCount}{" "}
              {charCount === 1 ? "caractere" : "caracteres"} · ~
              {Math.max(1, Math.ceil(wordCount / 200))} min de leitura
            </span>
            <span role="status" aria-live="polite">
              {syncStatus === "error" ? "Falha ao sincronizar" : syncStatus === "saving" ? "Sincronizando…" : dirty ? "Alterações pendentes · Ctrl+S para salvar" : "Tudo salvo"}
            </span>
          </footer>
          <SlidesPreviewModal
            open={slidesOpen}
            onClose={() => setSlidesOpen(false)}
            title={title || item.title}
            slides={parseContentToSlides(title || item.title, draft)}
          />
        </>
      )}
    </>
  );

  if (board) {
    return (
      <>
        {active && <div className={boardStyles.editorToolbar}>{toolbar}</div>}
        {paper}
        {active && board.side && createPortal(<>{outlinePanel}{sidePanels}</>, board.side)}
        {active && board.footer && createPortal(footer, board.footer)}
      </>
    );
  }

  return (
    <Container className={`flex h-dvh flex-col bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)] ${embedded ? "min-w-0 md:h-[max(36rem,calc(100dvh-8rem))]" : ""}`}>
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

function PdfPage({ pdf, page, zoom }: { pdf: Pdf; page: number; zoom: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    let cancel: (() => void) | undefined;
    setError(false);
    pdf
      .getPage(page)
      .then(async (current) => {
        const target = canvas.current;
        if (!alive || !target) return;
        const size = current.getViewport({ scale: 1 });
        const scale = Math.min(2400 / size.width, 3400 / size.height);
        const view = current.getViewport({ scale });
        target.width = view.width;
        target.height = view.height;
        const task = current.render({ canvas: target, viewport: view });
        cancel = () => task.cancel();
        await task.promise;
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
      cancel?.();
    };
  }, [pdf, page]);

  return (
    <div className="mx-auto max-w-[56rem]">
      {error && (
        <p role="alert">
          Página indisponível. Tente outra página ou baixe o original.
        </p>
      )}
      <canvas
        ref={canvas}
        hidden={error}
        className="mx-auto block max-w-none bg-white"
        aria-label={`PDF, página ${page}`}
        style={{ width: zoom + "%" }}
      />
    </div>
  );
}
