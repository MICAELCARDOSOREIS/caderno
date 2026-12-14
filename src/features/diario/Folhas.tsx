import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw, RotateCw, Sticker as Icon, Trash2 } from "lucide-react";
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
  type ImageArt,
  type Sheet,
} from "@/shared/types/diary";
import { Figura, artName, figures } from "@/shared/ui/Figura";
import { Modal } from "@/shared/ui";
import s from "./diario.module.css";

const empty: Sheet = { title: "", text: "" };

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
export function SheetPreview({ sheet, index, total }: { sheet: Sheet; index: number; total: number }) {
  return (
    <div className={s.editor}>
      <div className={s.line}>
        <span>Folha {index + 1}/{total}</span>
      </div>
      <input readOnly value={sheet.title} placeholder="Título do dia" />
      <div className={s.writing}>
        <textarea readOnly value={sheet.text} placeholder="O que você quer lembrar de hoje?" />
        {sheet.stickers?.map((item, i) => (
          <div
            key={i}
            className={s.sticker}
            style={{ left: item.x + "%", top: item.y + "%", width: item.size + "%", height: item.size + "%" }}
          >
            <span style={{ transform: `rotate(${item.angle}deg)` }}>
              <Figura art={item.art} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Editor({
  journalId,
  date,
  entry,
  index,
  select,
}: {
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
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const lastOriginalRef = useRef<Sheet>(original);
  const skipUnmountFlushRef = useRef(false);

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

  function add(art: Art) {
    if (stickersFull) return;
    updateDraft({ ...draft, stickers: [...stickers, sticker(art, stickers.length)] });
    setActive(stickers.length);
    setOpen(false);
  }

  function change(i: number, patch: Partial<{ x: number; y: number; angle: number; size: number }>) {
    updateDraft((prev) => ({
      ...prev,
      stickers: prev.stickers?.map((item, k) => {
        if (k !== i) return item;
        const next = { ...item, ...patch };
        next.size = Math.min(55, Math.max(14, next.size));
        next.x = Math.min(100 - next.size, Math.max(0, next.x));
        next.y = Math.min(100 - next.size, Math.max(0, next.y));
        return next;
      }),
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

  return (
    <div
      className={s.editor}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) save();
      }}
    >
      <div className={s.line}>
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
          aria-label="Excluir página"
          title="Excluir esta folha"
          disabled={!entry && !dirty}
          onClick={remove}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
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
        {stickers.map((item, i) => (
          <button
            type="button"
            key={isImageArt(item.art) ? `${item.art.id}:${i}` : String(i)}
            aria-label={"Mover " + artName(item.art)}
            aria-pressed={i === active}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            title="Arraste ou use as setas do teclado para mover"
            className={s.sticker}
            style={{
              left: item.x + "%",
              top: item.y + "%",
              width: item.size + "%",
              height: item.size + "%",
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setActive(i);
              drag.current = { x: e.clientX, y: e.clientY, left: item.x, top: item.y };
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const rect = e.currentTarget.parentElement?.getBoundingClientRect();
              if (!rect || rect.width <= 0 || rect.height <= 0) return;
              change(i, {
                x: start.left + (100 * (e.clientX - start.x)) / rect.width,
                y: start.top + (100 * (e.clientY - start.y)) / rect.height,
              });
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onClick={() => setActive(i)}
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
      </div>
      {chosen && (
        <div className={s.tools} role="toolbar" aria-label="Ajustar figura">
          <button type="button" aria-label="Diminuir figura" onClick={() => change(active, { size: chosen.size - 5 })}>
            <Minus size={16} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Aumentar figura" onClick={() => change(active, { size: chosen.size + 5 })}>
            <Plus size={16} aria-hidden="true" />
          </button>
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
          <button type="button" onClick={() => setActive(-1)}>
            Pronto
          </button>
        </div>
      )}
      <div className={s.line}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Figuras"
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
          className={s.action}
          disabled={!dirty && syncStatus !== "error"}
          onClick={() => {
            skipUnmountFlushRef.current = true;
            persistSheet(pages, index, draft, (nextEntry) => writeDiary(journalId, date, nextEntry));
          }}
        >
          Salvar
        </button>
      </div>
      {open && (
        <Modal
          open
          title="Figuras"
          subtitle="Escolha uma figura e arraste ou use as setas para posicionar sobre a folha."
          onClose={() => setOpen(false)}
        >
          {stickersFull && (
            <p role="alert" className="mb-3 text-xs text-[var(--role-urgent)]">
              Esta folha atingiu o limite de {MAX_STICKERS_PER_SHEET} figuras. Remova uma ou crie uma nova folha.
            </p>
          )}
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                Coleção
              </p>
              <div className="grid grid-cols-2 gap-3">
                {figures.map((_, i) => (
                  <button
                    type="button"
                    key={i}
                    disabled={stickersFull}
                    aria-label={"Colar " + artName(i)}
                    onClick={() => add(i)}
                    className="cursor-pointer rounded-xl p-3 hover:bg-[var(--surface-dark-elevated)] disabled:cursor-default disabled:opacity-45"
                  >
                    <Figura art={i} />
                    <span className="mt-1 block text-xs">{artName(i)}</span>
                  </button>
                ))}
              </div>
            </div>
            {generatedArt.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-dark-secondary)]">
                  Criadas no Chat IA
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {generatedArt.map((art, i) => {
                    const savedImage = isImageArt(art) && savedGallery.some((g) => g.id === art.id);
                    return (
                      <div key={isImageArt(art) ? art.id : i} className="relative">
                        <button
                          type="button"
                          disabled={stickersFull}
                          aria-label={"Colar " + artName(art)}
                          onClick={() => add(art)}
                          className="w-full cursor-pointer rounded-xl p-3 hover:bg-[var(--surface-dark-elevated)] disabled:cursor-default disabled:opacity-45"
                        >
                          <Figura art={art} />
                          <span className="mt-1 block truncate text-xs">{artName(art)}</span>
                        </button>
                        {savedImage && isImageArt(art) && (
                          <button
                            type="button"
                            aria-label={"Remover figurinha " + art.label + " da galeria"}
                            title="Remover da galeria"
                            onClick={() => void removeFromGallery(art)}
                            className="absolute top-1.5 right-1.5 grid size-7 cursor-pointer place-items-center rounded-full border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)]/90 text-[var(--text-dark-secondary)] transition-colors hover:border-[var(--role-urgent)] hover:text-[var(--role-urgent)]"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <p className="mt-4 text-sm text-[var(--text-dark-secondary)]">
            No Chat IA, digite <b>/figura</b>, <b>/selo</b> ou <b>/poster</b> e descreva seu adesivo retrô. As imagens com fundo transparente aparecem aqui.
          </p>
        </Modal>
      )}
    </div>
  );
}
