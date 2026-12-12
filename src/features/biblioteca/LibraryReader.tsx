"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Plus,
  Quote,
  Redo2,
  Save,
  Sparkles,
  Undo2,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { RichTextContent } from "@/shared/ui";
import { docxText, fileUrl, pdfDocument } from "./files";
import { ReaderAiPanel } from "./ReaderAiPanel";
import { readerLabel } from "./readerLinks";
import styles from "./library.module.css";

type Pdf = Awaited<ReturnType<typeof pdfDocument>>;
type ViewMode = "edit" | "split" | "preview";

export function LibraryReader({ id }: { id: string }) {
  const { state } = useCaderno();
  const item = state.library.find((i) => i.id === id && readerLabel(i));
  if (!item)
    return (
      <main className="grid min-h-dvh place-content-center gap-4 text-center text-white">
        <p>Este material não está disponível para leitura.</p>
        <Link className="underline" href="/biblioteca">
          Voltar à Biblioteca
        </Link>
      </main>
    );
  return <Reader key={item.id} item={item} />;
}

async function load(item: LibraryItem, signal: AbortSignal) {
  if (!item.fileId) return item.content || "";
  if (readerLabel(item) !== "Ler PDF" && item.content?.trim()) return item.content;
  const response = await fetch(fileUrl(item.fileId), { signal });
  if (!response.ok) throw Error();
  if (readerLabel(item) === "Ler PDF")
    return pdfDocument(await response.arrayBuffer());
  if (/\.docx$/i.test(item.fileName || ""))
    return docxText(await response.arrayBuffer());
  return response.text();
}

function Reader({ item }: { item: LibraryItem }) {
  const { updateLibraryItem } = useCaderno();
  const [source, setSource] = useState<Pdf | string>();
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(Math.max(1, item.page || 1));

  // Estado do editor
  const [title, setTitle] = useState(item.title);
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [mode, setMode] = useState<ViewMode>("edit");
  const [dirty, setDirty] = useState(false);
  const [saveLabel, setSaveLabel] = useState("Salvo");
  const [aiOpen, setAiOpen] = useState(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  const viewport = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const initialized = useRef(false);
  const pdf = typeof source === "object" ? source : null;
  const editable = typeof source === "string";

  useEffect(() => {
    document.title = (title || item.title) + " · Caderno";
  }, [title, item.title]);

  useEffect(() => {
    const controller = new AbortController();
    const loading = load(item, controller.signal);
    loading
      .then((result) => {
        if (controller.signal.aborted) return;
        if (typeof result !== "string") {
          setPage((n) => Math.min(n, result.numPages));
        } else if (!initialized.current) {
          initialized.current = true;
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
  }, [item]);

  useEffect(() => {
    if (source === undefined) return;
    if (viewport.current) viewport.current.scrollTop = 0;
    const name = location.hash.slice(1);
    if (!name.startsWith("leitura-") || !("BroadcastChannel" in window)) return;
    const connection = new BroadcastChannel(name);
    connection.postMessage({ id: item.id, page: pdf ? page : undefined });
    connection.close();
  }, [source, page, pdf, item.id]);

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
        accessed: Date.now(),
      });
      setDirty(false);
      setSaveLabel("Salvo");
    },
    [editable, item.id, item.title, updateLibraryItem],
  );

  // Salvamento automático com debounce
  useEffect(() => {
    if (!editable || !dirty) return;
    setSaveLabel("Salvando…");
    const timer = window.setTimeout(() => {
      commitSave(title, draft);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [editable, dirty, title, draft, commitSave]);

  // Atalho Ctrl+S / Cmd+S
  useEffect(() => {
    if (!editable) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        commitSave(title, draft);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editable, title, draft, commitSave]);

  function pushContent(next: string) {
    if (next === draft) return;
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
    const el = editorRef.current;
    const start = el ? el.selectionStart : draft.length;
    const end = el ? el.selectionEnd : draft.length;
    const insert = "\n\n---\n\n";
    const next = draft.slice(0, start) + insert + draft.slice(end);
    pushContent(next);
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

  const selectedText = draft.slice(selection.start, selection.end);
  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const charCount = draft.length;
  const pdfContext = pdf ? `PDF "${item.title}" (página ${page} de ${pdf.numPages})` : draft;

  return (
    <main className="flex h-dvh flex-col bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--surface-dark-border)] px-4 py-2.5 sm:px-6">
        <Link
          href="/biblioteca"
          className="inline-flex min-h-9 items-center text-sm hover:underline"
        >
          <ChevronLeft size={16} /> Biblioteca
        </Link>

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
                  aria-pressed={mode === "edit"}
                  onClick={() => setMode("edit")}
                  className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 ${
                    mode === "edit"
                      ? "bg-[var(--surface-dark-elevated)] font-medium text-white"
                      : "text-[var(--text-dark-secondary)] hover:text-white"
                  }`}
                >
                  <Edit3 size={13} aria-hidden />
                  Editar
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

              <button
                type="button"
                onClick={() => commitSave(title, draft)}
                aria-label="Salvar documento"
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 text-xs hover:bg-[var(--surface-dark-elevated)]"
              >
                <Save size={14} aria-hidden />
                <span>{dirty ? "Salvar" : saveLabel}</span>
              </button>
            </>
          )}

          <button
            type="button"
            aria-pressed={aiOpen}
            onClick={() => setAiOpen((open) => !open)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs ${
              aiOpen
                ? "border-white bg-white font-medium text-[#111111]"
                : "border-[var(--surface-dark-border)] hover:bg-[var(--surface-dark-elevated)]"
            }`}
          >
            <Sparkles size={14} aria-hidden />
            Assistente IA
          </button>

          {item.fileId ? (
            <a
              href={fileUrl(item.fileId)}
              download={item.fileName}
              aria-label="Baixar original"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 text-xs hover:bg-[var(--surface-dark-elevated)]"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Baixar original</span>
            </a>
          ) : (
            editable && (
              <button
                type="button"
                onClick={downloadMarkdown}
                aria-label="Baixar Markdown"
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--surface-dark-border)] px-3 text-xs hover:bg-[var(--surface-dark-elevated)]"
              >
                <Download size={14} />
                <span className="hidden sm:inline">Baixar .md</span>
              </button>
            )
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
              aria-label="Diminuir zoom"
              disabled={zoom <= 50}
              onClick={() => setZoom(zoom - 25)}
            >
              <Minus size={16} />
            </button>
            <button aria-label="Restaurar zoom" onClick={() => setZoom(100)}>
              {zoom}%
            </button>
            <button
              aria-label="Aumentar zoom"
              disabled={zoom >= 250}
              onClick={() => setZoom(zoom + 25)}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      </header>

      {editable && mode !== "preview" && (
        <div
          role="toolbar"
          aria-label="Ferramentas de formatação"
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
            label="Inserir divisor"
            onClick={insertDivider}
            icon={<Minus size={15} />}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          ref={viewport}
          className="min-h-0 flex-1 overflow-auto p-2 sm:p-6"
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
              className={
                mode === "split"
                  ? "mx-auto grid h-full max-w-6xl gap-4 lg:grid-cols-2"
                  : "mx-auto h-full max-w-[48rem]"
              }
            >
              {mode !== "preview" && (
                <textarea
                  ref={editorRef}
                  aria-label="Conteúdo do documento"
                  value={draft}
                  onChange={(e) => pushContent(e.target.value)}
                  onSelect={syncSelection}
                  onKeyUp={syncSelection}
                  onMouseUp={syncSelection}
                  placeholder="Comece a escrever em Markdown ou peça ajuda à IA…"
                  style={{ fontSize: zoom * 0.16 + "px" }}
                  className="min-h-[60dvh] w-full resize-none rounded-2xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-5 leading-relaxed text-[var(--text-dark-primary)] placeholder:text-[var(--text-dark-secondary)] focus:border-white/40 focus:outline-none sm:p-8"
                />
              )}
              {mode !== "edit" && (
                <article
                  className={`${styles.paper} rounded-2xl border border-[var(--surface-dark-border)]`}
                  style={{ fontSize: zoom * 0.18 + "px" }}
                >
                  {draft.trim() ? (
                    <RichTextContent content={draft} />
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

        {aiOpen && (
          <ReaderAiPanel
            title={title || item.title}
            content={pdf ? pdfContext : draft}
            selectedText={editable ? selectedText : ""}
            editable={editable}
            onReplaceSelection={(text) => {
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
      </div>

      {editable && (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--surface-dark-border)] px-4 py-1.5 text-xs text-[var(--text-dark-secondary)] sm:px-6">
          <span>
            {wordCount} {wordCount === 1 ? "palavra" : "palavras"} · {charCount}{" "}
            {charCount === 1 ? "caractere" : "caracteres"}
          </span>
          <span>
            {dirty ? "Alterações pendentes · Ctrl+S para salvar" : "Tudo salvo"}
          </span>
        </footer>
      )}
    </main>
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
      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-dark-secondary)] hover:bg-[var(--surface-dark-elevated)] hover:text-[var(--text-dark-primary)] disabled:cursor-default disabled:opacity-35"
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
