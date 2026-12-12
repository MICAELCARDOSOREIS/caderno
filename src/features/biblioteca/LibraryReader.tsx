"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Minus, Plus } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { RichTextContent } from "@/shared/ui";
import { docxText, fileUrl, pdfDocument } from "./files";
import { readerLabel } from "./readerLinks";
import styles from "./library.module.css";

type Pdf = Awaited<ReturnType<typeof pdfDocument>>;

export function LibraryReader({ id }: { id: string }) {
  const { state } = useCaderno();
  const item = state.library.find(i => i.id === id && readerLabel(i));
  if (!item) return (
    <main className="grid min-h-dvh place-content-center gap-4 text-center text-white">
      <p>Este material não está disponível para leitura.</p>
      <Link className="underline" href="/biblioteca">Voltar à Biblioteca</Link>
    </main>
  );
  return <Reader key={item.id} item={item} />;
}

async function load(item: LibraryItem, signal: AbortSignal) {
  if (!item.fileId) return item.content || "";
  const response = await fetch(fileUrl(item.fileId), { signal });
  if (!response.ok) throw Error();
  if (readerLabel(item) === "Ler PDF") return pdfDocument(await response.arrayBuffer());
  if (/\.docx$/i.test(item.fileName || "")) return docxText(await response.arrayBuffer());
  return response.text();
}

function Reader({ item }: { item: LibraryItem }) {
  const [source, setSource] = useState<Pdf | string>();
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(Math.max(1, item.page || 1));
  const viewport = useRef<HTMLDivElement>(null);
  const pdf = typeof source === "object" ? source : null;

  useEffect(() => {
    document.title = item.title + " · Caderno";
    const controller = new AbortController();
    const loading = load(item, controller.signal);
    loading.then(result => {
      if (controller.signal.aborted) return;
      if (typeof result !== "string") setPage(n => Math.min(n, result.numPages));
      setSource(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => {
      controller.abort();
      void loading.then(result => typeof result === "string" ? undefined : result.destroy()).catch(() => {});
    };
  }, [item]);

  useEffect(() => {
    if (source === undefined) return;
    viewport.current?.scrollTo(0, 0);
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
      if (e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowLeft") setPage(n => Math.max(1, n - 1));
      if (e.key === "ArrowRight") setPage(n => Math.min(pages, n + 1));
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [pdf]);

  return (
    <main className="flex h-dvh flex-col bg-[var(--surface-dark-bg)] text-[var(--text-dark-primary)]">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--surface-dark-border)] px-4 py-3 sm:px-6">
        <Link href="/biblioteca" className="inline-flex items-center text-sm hover:underline">
          <ChevronLeft size={16} /> Biblioteca
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium" title={item.title}>{item.title}</h1>
        {item.fileId && (
          <a href={fileUrl(item.fileId)} download={item.fileName} aria-label="Baixar original"
            className="inline-flex min-h-10 items-center gap-2 text-sm hover:underline">
            <Download size={17} /><span className="hidden sm:inline">Baixar original</span>
          </a>
        )}
        <div className={styles.readerTools}>
          {pdf && (
            <>
              <button disabled={page === 1} aria-label="Página anterior" onClick={() => setPage(page - 1)}>
                <ChevronLeft size={18} />
              </button>
              <input
                key={page} type="number" min={1} max={pdf.numPages} aria-label="Página"
                defaultValue={page}
                onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
                onBlur={e => {
                  const next = e.target.valueAsNumber;
                  if (e.target.validity.valid && Number.isInteger(next)) setPage(next);
                  else e.target.value = String(page);
                }}
              />
              <span>de {pdf.numPages}</span>
              <button disabled={page === pdf.numPages} aria-label="Próxima página" onClick={() => setPage(page + 1)}>
                <ChevronRight size={18} />
              </button>
            </>
          )}
          <button aria-label="Diminuir zoom" disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)}><Minus size={16} /></button>
          <button aria-label="Restaurar zoom" onClick={() => setZoom(100)}>{zoom}%</button>
          <button aria-label="Aumentar zoom" disabled={zoom >= 250} onClick={() => setZoom(zoom + 25)}><Plus size={16} /></button>
        </div>
      </header>
      <div ref={viewport} className="min-h-0 flex-1 overflow-auto p-2 sm:p-6" tabIndex={0}>
        {error ? <p role="alert">Não foi possível abrir o material. Recarregue a aba ou baixe o original.</p>
          : pdf ? <PdfPage pdf={pdf} page={page} zoom={zoom} />
          : typeof source === "string" ? (
            <article className={styles.paper} style={{ fontSize: zoom * 0.18 + "px" }}>
              {item.fileId && !/\.(md|markdown)$/i.test(item.fileName || "")
                ? <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{source}</p>
                : <RichTextContent content={source} />}
            </article>
          ) : <p role="status">Abrindo material…</p>}
      </div>
    </main>
  );
}

function PdfPage({ pdf, page, zoom }: { pdf: Pdf; page: number; zoom: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    let cancel: (() => void) | undefined;
    setError(false);
    pdf.getPage(page).then(async current => {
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
    }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; cancel?.(); };
  }, [pdf, page]);

  return (
    <div className="mx-auto max-w-[56rem]">
      {error && <p role="alert">Página indisponível. Tente outra página ou baixe o original.</p>}
      <canvas ref={canvas} hidden={error} className="mx-auto block max-w-none bg-white"
        aria-label={`PDF, página ${page}`} style={{ width: zoom + "%" }} />
    </div>
  );
}
