import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize2, Plus, RotateCcw, RotateCw, Sticker as Icon, Trash2, X } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { CadernoState } from "@/shared/types/domain";
import {
  MAX_EXTRA_SHEETS_PER_DAY,
  MAX_STICKERS_PER_SHEET,
  combine,
  isImageArt,
  sheetHasContent,
  sheets,
  sticker,
  type Art,
  type DiaryEntry,
  type Drawing,
  type ImageArt,
  type Sheet,
  type Sticker,
} from "@/shared/types/diary";
import { Figura, artName, figures } from "@/shared/ui/Figura";
import { pageLeft, rotationFactor } from "./movimento";
import s from "./diario.module.css";

// A posição salva continua em porcentagem, mesmo quando o zoom muda a proporção do livro.
function stickerVariables(item: Sticker): CSSProperties {
  return {
    "--sticker-x": item.x + "%",
    "--sticker-y": item.y + "%",
    "--sticker-size": item.size,
    "--rotation-factor": rotationFactor(item.angle),
  } as CSSProperties;
}

export function stickerStyle(item: Sticker, side?: "left" | "right"): CSSProperties {
  return {
    ...stickerVariables(item),
    left: pageLeft(item.x, item.size, side) + "%",
    width: item.size + "%",
  };
}

const empty: Sheet = { title: "", text: "" };

const PRESET_DRAWINGS: Drawing[] = [
  {
    label: "Selo dourado",
    paths: [
      {
        d: "M50 8 L61 16 L75 14 L80 27 L92 35 L88 49 L94 62 L83 72 L83 85 L70 88 L60 96 L50 90 L40 96 L30 88 L17 85 L17 72 L6 62 L12 49 L8 35 L20 27 L25 14 L39 16 Z",
        fill: "#e89b54",
      },
      {
        d: "M50 22 L58 39 L76 41 L62 54 L66 72 L50 63 L34 72 L38 54 L24 41 L42 39 Z",
        fill: "#fff7e6",
      },
    ],
  },
];

function sameSheet(a: Sheet, b: Sheet): boolean {
  return a.title === b.title && a.text === b.text && a.stickers === b.stickers;
}

function countStickerUsage(state: CadernoState, stickerId: string): number {
  let count = 0;
  const scan = (entries?: Record<string, DiaryEntry>) => {
    if (!entries) return;
    for (const entry of Object.values(entries)) {
      for (const page of sheets(entry)) {
        if (page.stickers?.some((item) => isImageArt(item.art) && item.art.id === stickerId)) {
          count++;
        }
      }
    }
  };
  scan(state.diary);
  for (const journal of state.journals ?? []) scan(journal.entries);
  return count;
}

function normalizeAngle(value: number): number {
  let angle = value;
  while (angle > 180) angle -= 360;
  while (angle < -180) angle += 360;
  return angle;
}

function persistSheet(
  pages: Sheet[],
  index: number,
  draft: Sheet,
  write: (entry: DiaryEntry | null) => void,
) {
  const nextPages = pages.slice();
  nextPages[index] = draft;
  if (nextPages.length === 1 && !sheetHasContent(nextPages[0])) {
    write(null);
  } else {
    write(combine(nextPages));
  }
}

// As faces inativas ficam prontas para o arrasto sem montar editores com salvamento automático.
export function SheetPreview({ sheet }: { sheet: Sheet }) {
  return (
    <div className={s.editor}>
      <input readOnly value={sheet.title} placeholder="Título do dia" />
      <div className={s.writing}>
        <textarea readOnly value={sheet.text} placeholder="O que você quer lembrar de hoje?" />
      </div>
      {sheet.stickers
        ?.filter((item) => item.x + item.size / 2 > 50)
        .map((item, i) => (
          <div
            key={i}
            className={s.sticker}
            aria-hidden="true"
            style={stickerStyle(item, "right")}
          >
            <span style={{ transform: `rotate(${item.angle}deg)` }}>
              <Figura art={item.art} />
            </span>
          </div>
        ))}
    </div>
  );
}

export function Editor({
  toolbar,
  bookRef,
  stageRef,
  onTrayOpenChange,
  journalId,
  date,
  entry,
  index,
  select,
}: {
  toolbar: HTMLDivElement | null;
  bookRef?: RefObject<HTMLDivElement | null>;
  stageRef?: RefObject<HTMLDivElement | null>;
  onTrayOpenChange?: (open: boolean) => void;
  journalId: string;
  date: string;
  entry?: DiaryEntry;
  index: number;
  select: (i: number) => void;
}) {
  const { state, writeDiary, deleteDiarySheet, syncStatus } = useCaderno();
  const pages = useMemo(() => sheets(entry), [entry]);
  const original = pages[index] ?? empty;
  const [draft, setDraft] = useState<Sheet>(original);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [savedGallery, setSavedGallery] = useState<ImageArt[]>([]);
  const [galleryLoaded, setGalleryLoaded] = useState(false);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [portalTarget, setPortalTarget] = useState<HTMLDivElement | null>(() => bookRef?.current ?? null);
  const [stageTarget, setStageTarget] = useState<HTMLDivElement | null>(() => stageRef?.current ?? null);
  const [trayDrag, setTrayDrag] = useState<{
    art: Art;
    startX: number;
    startY: number;
    x: number;
    y: number;
    dragging: boolean;
    pointerId: number;
  } | null>(null);
  const trayDragRef = useRef<typeof trayDrag>(null);
  const suppressNextTrayClick = useRef(false);
  const drag = useRef<{ pointerId: number; x: number; y: number; left: number; top: number } | null>(null);
  const lastOriginalRef = useRef<Sheet>(original);
  const skipUnmountFlushRef = useRef(false);

  useEffect(() => {
    setPortalTarget(bookRef?.current ?? null);
  }, [bookRef]);

  useEffect(() => {
    setStageTarget(stageRef?.current ?? null);
  }, [stageRef]);

  useEffect(() => {
    onTrayOpenChange?.(open);
  }, [open, onTrayOpenChange]);

  useEffect(() => {
    return () => onTrayOpenChange?.(false);
  }, [onTrayOpenChange]);

  const stickers = draft.stickers ?? [];
  const stickersFull = stickers.length >= MAX_STICKERS_PER_SHEET;
  const sheetsFull = pages.length > MAX_EXTRA_SHEETS_PER_DAY;
  const dirty = !sameSheet(draft, original);
  const wordCount = draft.text.match(/\S+/g)?.length ?? 0;

  // Sincroniza rascunho se o estado externo mudar (ex.: Desfazer exclusão ou Reverter erro de sincronização).
  useEffect(() => {
    const prevOriginal = lastOriginalRef.current;
    if (sameSheet(original, prevOriginal)) return;
    lastOriginalRef.current = original;
    setDraft((curr) => (sameSheet(curr, prevOriginal) ? original : curr));
  }, [original]);

  const latestRef = useRef({ dirty, draft, entry, journalId, date, index, writeDiary });
  latestRef.current = { dirty, draft, entry, journalId, date, index, writeDiary };

  // Garante flush de edições pendentes ao trocar de folha, data, diário ou rota antes dos 900 ms.
  useEffect(() => {
    return () => {
      if (skipUnmountFlushRef.current) return;
      const cur = latestRef.current;
      if (!cur.dirty) return;
      persistSheet(sheets(cur.entry), cur.index, cur.draft, (nextEntry) =>
        cur.writeDiary(cur.journalId, cur.date, nextEntry),
      );
    };
  }, []);

  function updateDraft(next: Sheet | ((prev: Sheet) => Sheet)) {
    skipUnmountFlushRef.current = false;
    setDraft(next);
  }

  function save() {
    if (!dirty) return;
    skipUnmountFlushRef.current = true;
    persistSheet(pages, index, draft, (nextEntry) => writeDiary(journalId, date, nextEntry));
  }

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      skipUnmountFlushRef.current = true;
      persistSheet(sheets(entry), index, draft, (nextEntry) =>
        writeDiary(journalId, date, nextEntry),
      );
    }, 900);
    return () => window.clearTimeout(timer);
  }, [dirty, entry, draft, journalId, date, index, writeDiary]);

  useEffect(() => {
    if (!dirty && syncStatus !== "saving" && syncStatus !== "error") return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, syncStatus]);

  function go(i: number) {
    if (i < 0 || i > pages.length) return;
    if (i === pages.length && sheetsFull) return;
    skipUnmountFlushRef.current = true;
    const nextPages = pages.slice();
    nextPages[index] = draft;
    if (i === nextPages.length) nextPages.push(empty);
    if (dirty || i >= sheets(entry).length) {
      writeDiary(journalId, date, combine(nextPages));
    }
    select(i);
  }

  function remove() {
    if (!confirm("Excluir a folha " + (index + 1) + " de " + date.split("-").reverse().join("/") + "?")) {
      return;
    }
    skipUnmountFlushRef.current = true;
    const remaining = pages.filter((_, i) => i !== index);
    deleteDiarySheet(journalId, date, index);
    const next = Math.max(0, index - 1);
    const nextSheet = remaining[next] ?? empty;
    lastOriginalRef.current = nextSheet;
    setDraft(nextSheet);
    setActive(-1);
    select(next);
  }

  function positionSticker(item: Sticker, center?: { x: number; y: number }): Sticker {
    const book = bookRef?.current;
    const rect = book?.getBoundingClientRect();
    const cols = (book && Number(getComputedStyle(book).getPropertyValue("--spread-cols"))) || 2;
    const size = Math.min(55, Math.max(14, item.size));
    const halfWidth = size / (2 * cols);
    const halfHeight = Math.min(50, halfWidth * (rect?.height ? rect.width / rect.height : 1));
    const x = center ? center.x - halfWidth : item.x;
    const y = center ? center.y - halfHeight : item.y;
    return {
      ...item, size,
      x: Math.min(100 - halfWidth, Math.max(-halfWidth, x)),
      y: Math.min(100 - halfHeight, Math.max(-halfHeight, y)),
    };
  }

  function add(art: Art, coords?: { x: number; y: number }) {
    if (stickersFull) return;
    const nextSticker = positionSticker(sticker(art, stickers.length), coords);
    updateDraft({ ...draft, stickers: [...stickers, nextSticker] });
    setActive(-1);
  }

  function startTrayDrag(art: Art, e: React.PointerEvent<HTMLButtonElement>) {
    if (stickersFull || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const next = {
      art,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      dragging: false,
      pointerId: e.pointerId,
    };
    trayDragRef.current = next;
    setTrayDrag(next);
  }

  function moveTrayDrag(e: React.PointerEvent<HTMLButtonElement>) {
    const curr = trayDragRef.current;
    if (!curr || curr.pointerId !== e.pointerId) return;
    const moved = curr.dragging || Math.hypot(e.clientX - curr.startX, e.clientY - curr.startY) >= 6;
    const next = { ...curr, x: e.clientX, y: e.clientY, dragging: moved };
    trayDragRef.current = next;
    setTrayDrag(next);
  }

  function endTrayDrag(e: React.PointerEvent<HTMLButtonElement>, cancelled = false) {
    const curr = trayDragRef.current;
    if (!curr || curr.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    trayDragRef.current = null;
    setTrayDrag(null);
    if (cancelled || !curr.dragging) return;
    suppressNextTrayClick.current = true;
    window.setTimeout(() => {
      suppressNextTrayClick.current = false;
    }, 0);

    const bookEl = bookRef?.current;
    const rect = bookEl?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      add(curr.art);
      return;
    }
    if (
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    ) {
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      add(curr.art, { x, y });
    }
  }

  function change(i: number, patch: Partial<{ x: number; y: number; angle: number; size: number }>) {
    const next = positionSticker({ ...stickers[i], ...patch });
    updateDraft((prev) => ({
      ...prev,
      stickers: prev.stickers?.map((item, k) => (k === i ? next : item)),
    }));
  }

  useEffect(() => {
    if (!open || process.env.NODE_ENV === "test") return;
    let cancelled = false;
    fetch("/api/diario/figuras", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.stickers)) {
          setSavedGallery(data.stickers as ImageArt[]);
          setGalleryLoaded(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  const chosen = stickers[active];
  const generatedArt = useMemo<Art[]>(() => {
    if (!open) return [];
    const seen = new Set<string>();
    const savedIds = new Set(savedGallery.map((item) => item.id));
    const removedIds = new Set(deletedIds);
    const list: Art[] = [];
    for (const art of savedGallery) {
      if (removedIds.has(art.id)) continue;
      const signature = `img:${art.id}`;
      if (!seen.has(signature)) {
        seen.add(signature);
        list.push(art);
      }
    }
    for (const chat of state.conversations) {
      for (const message of chat.messages) {
        if (typeof message.art === "object" && message.art) {
          if (isImageArt(message.art)) {
            if (removedIds.has(message.art.id)) continue;
            if (galleryLoaded && !savedIds.has(message.art.id)) continue;
          }
          const signature = isImageArt(message.art)
            ? `img:${message.art.id}`
            : JSON.stringify(message.art);
          if (!seen.has(signature)) {
            seen.add(signature);
            list.push(message.art);
          }
        }
      }
    }
    return list;
  }, [open, savedGallery, galleryLoaded, deletedIds, state.conversations]);

  async function removeFromGallery(art: ImageArt) {
    const usage = countStickerUsage(state, art.id);
    const warning =
      usage > 0
        ? `A figurinha "${art.label}" está colada em ${usage} ${usage === 1 ? "folha" : "folhas"} do diário. Removê-la da galeria deixará a imagem indisponível nessas folhas. Deseja remover mesmo assim?`
        : `Remover a figurinha "${art.label}" da galeria? Ela não poderá mais ser exibida nas conversas antigas.`;
    if (!confirm(warning)) return;
    try {
      const res = await fetch(`/api/diario/figuras/${encodeURIComponent(art.id)}`, {
        method: "DELETE",
      });
      if (res.ok || res.status === 404) {
        setSavedGallery((prev) => prev.filter((item) => item.id !== art.id));
        setDeletedIds((prev) => (prev.includes(art.id) ? prev : [...prev, art.id]));
      }
    } catch {
      // Falha de rede silenciosa mantém galeria consistente
    }
  }

  const touchStart = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTap = useRef<{ button: HTMLButtonElement; time: number } | null>(null);
  const resize = useRef<{ x: number; y: number; width: number; size: number } | null>(null);
  useEffect(() => {
    if (active === -1) return;
    function dismiss(e: PointerEvent) {
      if (!(e.target instanceof Element && e.target.closest(`.${s.sticker}[aria-pressed="true"], .${s.tools}`))) setActive(-1);
    }
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [active]);

  const selectedSticker = useRef<HTMLButtonElement>(null);

  const stickerLayer = stickers.length > 0 && (
    <div
      className={s.stickerLayer}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !toolbar?.contains(e.relatedTarget)) save();
      }}
    >
      {stickers.map((item, i) => (
        <button
          type="button"
          key={isImageArt(item.art) ? `${item.art.id}:${i}` : String(i)}
          data-side={item.x < 50 ? "left" : "right"}
          aria-label={"Mover " + artName(item.art)}
          aria-pressed={i === active}
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
          title={i === active ? "Arraste ou use as setas para mover" : "Clique ou toque duas vezes para mover"}
          className={s.sticker}
          ref={i === active ? selectedSticker : null}
          style={{
            ...stickerVariables(item),
            left: item.x + "%",
            width: `calc(${item.size}% / var(--spread-cols, 2))`,
          }}
          onPointerDown={(e) => {
            if (i !== active || e.button !== 0 || !e.isPrimary) return;
            const layer = e.currentTarget.parentElement?.getBoundingClientRect();
            if (!layer?.width || !layer.height) return;
            const visible = e.currentTarget.getBoundingClientRect();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              pointerId: e.pointerId, x: e.clientX, y: e.clientY,
              left: (100 * (visible.left - layer.left)) / layer.width,
              top: (100 * (visible.top - layer.top)) / layer.height,
            };
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start || start.pointerId !== e.pointerId || i !== active || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const rect = e.currentTarget.parentElement?.getBoundingClientRect();
            if (!rect || rect.width <= 0 || rect.height <= 0) return;
            change(i, {
              x: start.left + (100 * (e.clientX - start.x)) / rect.width,
              y: start.top + (100 * (e.clientY - start.y)) / rect.height,
            });
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.pointerId === e.pointerId) drag.current = null;
          }}
          onDoubleClick={() => setActive(i)}
          onClick={(e) => {
            if (e.detail === 0) setActive(i);
          }}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            touchStart.current = e.touches.length === 1 && i !== active
              ? { x: touch.clientX, y: touch.clientY, time: e.timeStamp }
              : null;
          }}
          onTouchCancel={() => {
            touchStart.current = null;
            lastTap.current = null;
          }}
          onTouchEnd={(e) => {
            const start = touchStart.current;
            touchStart.current = null;
            const touch = e.changedTouches[0];
            if (!start || !touch || e.timeStamp - start.time > 350 ||
              Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10) {
              lastTap.current = null;
              return;
            }
            const previous = lastTap.current;
            if (previous?.button === e.currentTarget && e.timeStamp - previous.time < 350) {
              lastTap.current = null;
              setActive(i);
            } else {
              lastTap.current = { button: e.currentTarget, time: e.timeStamp };
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setActive(-1);
              return;
            }
            if (e.key === "Delete" || e.key === "Backspace") {
              e.stopPropagation();
              e.preventDefault();
              const nextStickers = stickers.filter((_, idx) => idx !== i);
              updateDraft({ ...draft, stickers: nextStickers.length ? nextStickers : undefined });
              setActive(-1);
              return;
            }
            if (!e.key.startsWith("Arrow")) return;
            e.stopPropagation();
            e.preventDefault();
            change(i, {
              x: item.x + (e.key === "ArrowRight" ? 3 : e.key === "ArrowLeft" ? -3 : 0),
              y: item.y + (e.key === "ArrowDown" ? 3 : e.key === "ArrowUp" ? -3 : 0),
            });
          }}
        >
          <span style={{ transform: "rotate(" + item.angle + "deg)" }}>
            <Figura art={item.art} />
          </span>
        </button>
      ))}
      {chosen && (
        <div
          className={s.tools}
          style={stickerVariables(chosen)}
          role="group"
          aria-label="Ajustar figura"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setActive(-1);
            }
          }}
        >
          <button
            type="button"
            aria-label="Girar figura para a esquerda"
            onClick={() => change(active, { angle: normalizeAngle(chosen.angle - 15) })}
          >
            <RotateCcw size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Girar figura"
            onClick={() => change(active, { angle: normalizeAngle(chosen.angle + 15) })}
          >
            <RotateCw size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Remover figura"
            onClick={() => {
              const nextStickers = stickers.filter((_, i) => i !== active);
              updateDraft({ ...draft, stickers: nextStickers.length ? nextStickers : undefined });
              setActive(-1);
            }}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Redimensionar figura"
            title="Arraste ou use as setas para redimensionar"
            onPointerDown={(e) => {
              const width = selectedSticker.current?.getBoundingClientRect().width;
              if (!width) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              resize.current = { x: e.clientX, y: e.clientY, width, size: chosen.size };
            }}
            onPointerMove={(e) => {
              const start = resize.current;
              if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const delta = (e.clientX - start.x + e.clientY - start.y) / 2;
              change(active, { size: Math.round(start.size * (1 + delta / start.width)) });
            }}
            onLostPointerCapture={() => { resize.current = null; }}
            onKeyDown={(e) => {
              if (!e.key.startsWith("Arrow")) return;
              e.preventDefault();
              e.stopPropagation();
              const grow = e.key === "ArrowRight" || e.key === "ArrowDown";
              change(active, { size: chosen.size + (grow ? 5 : -5) });
            }}
          >
            <Maximize2 size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div
      className={s.editor}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !toolbar?.contains(e.relatedTarget)) save();
      }}
    >
      <input
        placeholder="Título do dia"
        aria-label="Título do dia"
        maxLength={100}
        value={draft.title}
        onChange={(e) => updateDraft({ ...draft, title: e.target.value })}
      />
      <div className={s.writing}>
        <textarea
          placeholder="O que você quer lembrar de hoje?"
          aria-label="Texto do diário"
          maxLength={30000}
          onFocus={() => setActive(-1)}
          value={draft.text}
          onChange={(e) => updateDraft({ ...draft, text: e.target.value })}
        />
        {!portalTarget && stickerLayer}
      </div>
      {portalTarget && stickerLayer && createPortal(stickerLayer, portalTarget)}
      {toolbar && createPortal(
        <>
          <div className={s.line}>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label="Figuras"
              aria-expanded={open}
              title={stickersFull ? `Limite de ${MAX_STICKERS_PER_SHEET} figuras na folha` : "Colar figura"}
            >
              <Icon size={16} aria-hidden="true" />
              Figuras
            </button>
            <span role="status">
              {syncStatus === "error"
                ? "Erro ao salvar"
                : dirty || syncStatus === "saving"
                  ? "Salvando…"
                  : entry
                    ? "Página salva"
                    : ""}
            </span>
            <button
              type="button"
              disabled={!dirty && syncStatus !== "error"}
              onClick={() => {
                skipUnmountFlushRef.current = true;
                persistSheet(pages, index, draft, (nextEntry) => writeDiary(journalId, date, nextEntry));
              }}
            >
              Salvar
            </button>
          </div>
          <nav className={s.line} aria-label="Navegação das folhas">
            <button type="button" aria-label="Folha anterior" disabled={!index} onClick={() => go(index - 1)}>
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span aria-live="polite">
              Folha {index + 1}/{pages.length}
              {wordCount > 0 ? ` · ${wordCount} ${wordCount === 1 ? "palavra" : "palavras"}` : ""}
            </span>
            <button
              type="button"
              aria-label="Folha seguinte"
              disabled={index + 1 >= pages.length}
              onClick={() => go(index + 1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Nova folha"
              title={sheetsFull ? "Limite de folhas por data atingido" : "Nova folha"}
              disabled={sheetsFull}
              onClick={() => go(pages.length)}
            >
              <Plus size={17} aria-hidden="true" /> Nova folha
            </button>
            <button
              type="button"
              className={s.dangerButton}
              aria-label="Excluir página"
              title="Excluir esta folha"
              disabled={!entry && !dirty}
              onClick={remove}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </nav>
        </>,
        toolbar,
      )}
      {open && (() => {
        const tray = (
          <aside
            className={s.tray}
            aria-label="Figuras"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setOpen(false);
              }
            }}
          >
            <div className={s.trayHead}>
              <div>
                <strong>Figuras</strong>
                <p>Arraste para o caderno ou clique para colar.</p>
              </div>
              <button type="button" aria-label="Fechar figuras" onClick={() => setOpen(false)}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            {stickersFull && (
              <p role="alert" className={s.trayAlert}>
                Esta folha atingiu o limite de {MAX_STICKERS_PER_SHEET} figuras. Remova uma ou crie uma nova folha.
              </p>
            )}
            <div className={s.trayBody}>
              <section>
                <p className={s.traySectionTitle}>Coleção</p>
                <div className={s.trayGrid}>
                  {figures.map((_, i) => (
                    <button
                      type="button"
                      key={i}
                      disabled={stickersFull}
                      aria-label={"Colar " + artName(i)}
                      onPointerDown={(e) => startTrayDrag(i, e)}
                      onPointerMove={moveTrayDrag}
                      onPointerUp={(e) => endTrayDrag(e, false)}
                      onPointerCancel={(e) => endTrayDrag(e, true)}
                      onClick={() => {
                        if (suppressNextTrayClick.current) return;
                        add(i);
                      }}
                      className={s.trayItem}
                    >
                      <span className={s.trayArt}>
                        <Figura art={i} />
                      </span>
                      <span className={s.trayLabel}>{artName(i)}</span>
                    </button>
                  ))}
                  {PRESET_DRAWINGS.map((drawing) => (
                    <button
                      type="button"
                      key={drawing.label}
                      disabled={stickersFull}
                      aria-label={"Colar " + drawing.label}
                      onPointerDown={(e) => startTrayDrag(drawing, e)}
                      onPointerMove={moveTrayDrag}
                      onPointerUp={(e) => endTrayDrag(e, false)}
                      onPointerCancel={(e) => endTrayDrag(e, true)}
                      onClick={() => {
                        if (suppressNextTrayClick.current) return;
                        add(drawing);
                      }}
                      className={s.trayItem}
                    >
                      <span className={s.trayArt}>
                        <Figura art={drawing} />
                      </span>
                      <span className={s.trayLabel}>{drawing.label}</span>
                    </button>
                  ))}
                </div>
              </section>
              {generatedArt.length > 0 && (
                <section>
                  <p className={s.traySectionTitle}>Criadas no Chat IA</p>
                  <div className={s.trayGrid}>
                    {generatedArt.map((art, i) => {
                      const savedImage = isImageArt(art) && savedGallery.some((g) => g.id === art.id);
                      return (
                        <div key={isImageArt(art) ? art.id : i} className={s.trayItemWrap}>
                          <button
                            type="button"
                            disabled={stickersFull}
                            aria-label={"Colar " + artName(art)}
                            onPointerDown={(e) => startTrayDrag(art, e)}
                            onPointerMove={moveTrayDrag}
                            onPointerUp={(e) => endTrayDrag(e, false)}
                            onPointerCancel={(e) => endTrayDrag(e, true)}
                            onClick={() => {
                              if (suppressNextTrayClick.current) return;
                              add(art);
                            }}
                            className={s.trayItem}
                          >
                            <span className={s.trayArt}>
                              <Figura art={art} />
                            </span>
                            <span className={s.trayLabel}>{artName(art)}</span>
                          </button>
                          {savedImage && isImageArt(art) && (
                            <button
                              type="button"
                              aria-label={"Remover figurinha " + art.label + " da galeria"}
                              title="Remover da galeria"
                              onClick={() => void removeFromGallery(art)}
                              className={s.trayRemove}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
            <p className={s.trayFoot}>
              No Chat IA, digite <b>/figura</b>, <b>/selo</b> ou <b>/poster</b> para criar adesivos transparentes.
            </p>
          </aside>
        );
        return stageTarget ? createPortal(tray, stageTarget) : tray;
      })()}
      {trayDrag?.dragging &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            aria-hidden="true"
            className={s.trayGhost}
            style={{ left: trayDrag.x, top: trayDrag.y }}
          >
            <Figura art={trayDrag.art} />
          </div>,
          document.body,
        )}
    </div>
  );
}
