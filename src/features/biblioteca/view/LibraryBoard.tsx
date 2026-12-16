"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { FilePlus2, GripVertical, Maximize2, Minimize2, Plus, MoveDiagonal2 } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import { useBoardDocument } from "../viewmodel/useBoardDocument";
import styles from "../board.module.css";
import s from "./document.module.css";

type Gesture = {
  mode: "move" | "resize";
  pointer: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  width: number;
};

export function LibraryBoard({ board }: { board: LibraryItem }) {
  const { doc, create, change, flush, status } = useBoardDocument(board);
  const [expanded, setExpanded] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const focusPage = useRef<number | null>(null);
  const restoreFocus = useRef(false);
  const expandButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (expanded) {
      restoreFocus.current = true;
      dialog.current?.showModal();
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      expandButton.current?.focus({ preventScroll: true });
    }
  }, [expanded]);

  useEffect(() => {
    if (focusPage.current === null) return;
    const page = paper.current?.querySelectorAll("textarea")[focusPage.current];
    if (page) {
      page.focus({ preventScroll: true });
      if (focusPage.current > 0) page.scrollIntoView?.({ block: "start" });
      focusPage.current = null;
    }
  }, [doc?.pages.length]);

  function start(event: PointerEvent<HTMLButtonElement>, mode: Gesture["mode"]) {
    if (event.button !== 0 || !event.isPrimary || !paper.current) return;
    const el = paper.current;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      mode, pointer: event.pointerId, startX: event.clientX, startY: event.clientY,
      x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth,
    };
  }

  function adjust(mode: Gesture["mode"], x: number, y: number, width: number) {
    if (!doc || !viewport.current) return;
    const available = viewport.current.clientWidth;
    const nextWidth = Math.min(Math.max(280, width), 1600, Math.max(280, available - 16));
    const left = Math.max(8, Math.min(x, available - nextWidth - 8));
    if (mode === "resize") change({ ...doc, width: nextWidth, x: left });
    else change({ ...doc, x: left, y: Math.max(8, Math.min(y, viewport.current.clientHeight - 80)) });
  }

  function drag(event: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g || g.pointer !== event.pointerId) return;
    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;
    if (g.mode === "resize") adjust(g.mode, g.x, g.y, g.width + (Math.abs(dx) >= Math.abs(dy) ? dx : dy * 210 / 297));
    else adjust(g.mode, g.x + dx, g.y + dy, g.width);
  }

  function handle(mode: Gesture["mode"]) {
    return {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => start(event, mode),
      onPointerMove: drag,
      onLostPointerCapture: () => {
        gesture.current = null;
        flush();
      },
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        const el = paper.current;
        if (!el || !event.key.startsWith("Arrow")) return;
        event.preventDefault();
        const step = event.shiftKey ? 40 : 10;
        const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
        const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
        if (mode === "resize") adjust(mode, el.offsetLeft, el.offsetTop, el.offsetWidth + dx + dy);
        else adjust(mode, el.offsetLeft + dx, el.offsetTop + dy, el.offsetWidth);
      },
      onBlur: flush,
    };
  }

  function addPage() {
    if (!doc) return;
    focusPage.current = doc.pages.length;
    change({ ...doc, pages: [...doc.pages, ""] });
  }

  const toggleLabel = expanded ? "Sair da tela cheia" : "Tela cheia";
  const editor = doc && (
    <div className={s.document} ref={paper}
      style={expanded ? undefined : {
        width: doc.width,
        marginLeft: doc.x === undefined ? "auto" : `clamp(8px, ${doc.x}px, 100% - min(${doc.width}px, 100% - 16px) - 8px)`,
        marginTop: doc.y,
      }}>
      <div className={s.toolbar}>
        {!expanded && (
          <button {...handle("move")} className={s.move} aria-label="Mover documento" title="Arraste ou use as setas">
            <GripVertical size={18} />
          </button>
        )}
        <input aria-label="Nome do documento" value={doc.title} maxLength={180}
          onFocus={event => event.target.select()}
          onChange={event => change({ ...doc, title: event.target.value })}
          onBlur={flush} onKeyDown={event => {
            if (event.key === "Enter") event.currentTarget.blur();
          }} />
        <span role="status" className={s.status}>{status}</span>
        <button onClick={addPage} title="Adicionar página" aria-label="Adicionar página">
          <FilePlus2 size={17} />
        </button>
        <button ref={expandButton} aria-label={toggleLabel} title={toggleLabel} onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </button>
      </div>
      {doc.pages.map((text, index) => (
        <div key={index} className={s.page}>
          <textarea aria-label={`Página ${index + 1}`} placeholder="Comece a escrever…" value={text}
            onBlur={flush} onChange={event => {
              const pages = [...doc.pages];
              pages[index] = event.target.value;
              change({ ...doc, pages });
            }} />
          <span className={s.number}>A4 · {index + 1} / {doc.pages.length}</span>
          {!expanded && index === 0 && (
            <button className={s.resize} aria-label="Redimensionar documento" title="Arraste ou use as setas" {...handle("resize")}>
              <MoveDiagonal2 size={16} />
            </button>
          )}
        </div>
      ))}
      <button className={s.add} onClick={addPage}><Plus size={16} /> Nova página</button>
    </div>
  );

  return (
    <div className={styles.desk}>
      <div className={styles.boardRow}>
        <div className={styles.workspace}>
          <div className={styles.board}>
            <h1 className="sr-only">Quadro de {board.title}</h1>
            <div ref={viewport} className={`${styles.viewport} ${s.viewport}`} role="region"
              aria-label={"Quadro de " + board.title} data-grid="dots">
              {!doc ? (
                <button className={s.create} onClick={() => { focusPage.current = 0; create(); }}>
                  <FilePlus2 size={18} /> Documento
                </button>
              ) : expanded ? (
                <dialog ref={dialog} className={s.fullscreen} aria-label="Documento em tela cheia"
                  onCancel={() => setExpanded(false)}>{editor}</dialog>
              ) : editor}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
