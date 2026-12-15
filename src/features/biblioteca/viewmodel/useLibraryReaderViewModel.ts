"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildDocumentHtml, downloadTextFile } from "@/shared/lib/artifact-export";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem, StickyNoteItem } from "@/shared/types/domain";
import { readerUseCases as defaultReaderUseCases } from "../di/container";
import type { BoardEditorSlots, ReaderViewMode } from "../model/libraryTypes";
import type { IReaderUseCases, LoadedPdfDocument } from "../usecase/ReaderUseCases";
import { readerLabel } from "../usecase/libraryCatalog";

export type { LoadedPdfDocument };

export interface WordEditorHandle {
  exec: (command: string, value?: string) => void;
  insertHtml: (html: string) => void;
  focus: () => void;
  replaceSelection: (text: string) => void;
}

export function useLibraryReaderLookup(id: string) {
  const { state } = useCaderno();
  const item = state.library.find((i) => i.id === id && readerLabel(i));
  return { item };
}

export function useLibraryReaderViewModel(
  {
    item,
    onBack,
    board,
  }: {
    item: LibraryItem;
    onBack?: () => void;
    board?: BoardEditorSlots;
  },
  readerUseCases: IReaderUseCases = defaultReaderUseCases,
) {
  const embedded = Boolean(onBack);
  const { updateLibraryItem, syncStatus } = useCaderno();
  const immediate =
    board && (!item.fileId || (item.content !== undefined && !item.truncated))
      ? (item.content ?? "")
      : undefined;

  const [source, setSource] = useState<LoadedPdfDocument | string | undefined>(immediate);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(Math.max(1, item.page || 1));

  // Estado do editor
  const [title, setTitle] = useState(item.title);
  const [draft, setDraft] = useState(immediate ?? "");
  const [history, setHistory] = useState<string[]>([immediate ?? ""]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [mode, setMode] = useState<ReaderViewMode>("word");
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

  const outline = useMemo(
    () => (editable ? readerUseCases.extractOutline(draft) : []),
    [editable, draft, readerUseCases],
  );

  const jumpToOffset = useCallback(
    (offset: number) => {
      if (board && (mode === "word" || mode === "preview")) {
        const heading = pageContainerRef.current?.querySelectorAll<HTMLElement>("h1,h2,h3")[
          outline.findIndex((entry) => entry.offset === offset)
        ];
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
    },
    [board, draft, mode, outline],
  );

  useEffect(() => {
    if (inBoard) return;
    document.title = (title || item.title) + " · Caderno";
  }, [title, item.title, inBoard]);

  useEffect(() => {
    if (loadedInline) return;
    const controller = new AbortController();
    const loading = readerUseCases.loadContent(initialItem, controller.signal);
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
  }, [initialItem, loadedInline, readerUseCases]);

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
      ) {
        return;
      }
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
    pending.current =
      inBoard && dirty ? { title: title.trim() || item.title, content: draft } : null;
  }, [inBoard, dirty, title, draft, item.title]);
  useEffect(
    () => () => {
      if (pending.current) updateLibraryItem(item.id, { ...pending.current, truncated: false });
    },
    [item.id, updateLibraryItem],
  );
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
      const lines = block
        .split("\n")
        .map((line, idx) => (prefix === "1. " ? `${idx + 1}. ${line}` : `${prefix}${line}`));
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
        "<table><thead><tr><th>Coluna 1</th><th>Coluna 2</th></tr></thead><tbody><tr><td>Item 1</td><td>Valor 1</td></tr></tbody></table><p><br></p>",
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

  const selectedText =
    mode === "word"
      ? wordSelection
      : mode === "preview"
        ? ""
        : draft.slice(selection.start, selection.end);
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const charCount = draft.length;
  const pdfContext = pdf ? `PDF "${item.title}" (página ${page} de ${pdf.numPages})` : draft;

  function moveStickyNote(noteId: string, x: number, y: number) {
    updateLibraryItem(item.id, {
      stickyNotes: (item.stickyNotes ?? []).map((n) => (n.id === noteId ? { ...n, x, y } : n)),
    });
  }

  function removeStickyNote(noteId: string) {
    updateLibraryItem(item.id, {
      stickyNotes: (item.stickyNotes ?? []).filter((n) => n.id !== noteId),
    });
  }

  function updateStickyNotes(stickyNotes: StickyNoteItem[]) {
    updateLibraryItem(item.id, { stickyNotes });
  }

  function updateGeneralNotes(notes: string) {
    updateLibraryItem(item.id, { notes });
  }

  function restoreVersion(version: { title: string; content: string }) {
    setTitle(version.title);
    pushContent(version.content);
    setDirty(false);
    setSaveLabel("Salvo");
  }

  function replaceSelectionFromAi(text: string) {
    if (mode === "word") {
      wordRef.current?.replaceSelection(text);
      return;
    }
    const next = draft.slice(0, selection.start) + text + draft.slice(selection.end);
    pushContent(next);
  }

  function insertFromAi(text: string) {
    const cursor = editorRef.current?.selectionEnd ?? draft.length;
    const prefix = cursor > 0 && !draft.slice(0, cursor).endsWith("\n") ? "\n\n" : "";
    const next = draft.slice(0, cursor) + prefix + text + draft.slice(cursor);
    pushContent(next);
  }

  return [
    {
      embedded,
      inBoard,
      active,
      source,
      pdf,
      editable,
      error,
      zoom,
      page,
      title,
      draft,
      history,
      historyIndex,
      mode,
      dirty,
      saveLabel,
      syncStatus,
      aiOpen,
      notesOpen,
      showStickyOnPage,
      outlineOpen,
      slidesOpen,
      exportOpen,
      paperLight,
      zenMode,
      selectedText,
      outline,
      wordCount,
      charCount,
      pdfContext,
      viewport,
      editorRef,
      wordRef,
      pageContainerRef,
    },
    {
      setZoom,
      setPage,
      setTitle: (next: string) => {
        setTitle(next);
        setDirty(true);
      },
      setMode,
      setAiOpen,
      setNotesOpen,
      setShowStickyOnPage,
      setOutlineOpen,
      setSlidesOpen,
      setExportOpen,
      setPaperLight,
      setZenMode,
      setWordSelection,
      jumpToOffset,
      commitSave,
      pushContent,
      undo,
      redo,
      syncSelection,
      setTypography: (patch: NonNullable<LibraryItem["typography"]>) =>
        updateLibraryItem(item.id, { typography: { ...item.typography, ...patch } }),
      applyFormat,
      insertDivider,
      insertTable,
      downloadWord,
      downloadMarkdown,
      moveStickyNote,
      removeStickyNote,
      updateStickyNotes,
      updateGeneralNotes,
      restoreVersion,
      replaceSelectionFromAi,
      insertFromAi,
    },
  ] as const;
}
