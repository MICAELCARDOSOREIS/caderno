import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Plus,
  RotateCcw,
  RotateCw,
  Sticker as Icon,
  Trash2,
  X,
} from "lucide-react";
import {
  MAX_STICKERS_PER_SHEET,
  isImageArt,
  type Art,
  type DiaryEntry,
  type ImageArt,
  type Sheet,
  type Sticker,
} from "@/shared/types/diary";
import { Figura, artName, figures } from "@/shared/ui/Figura";
import { normalizeAngle, pageLeft, rotationFactor } from "../model/diaryGeometry";
import { PRESET_DRAWINGS, type StickerPlacementMetrics } from "../model/diaryTypes";
import {
  useDiaryStickersViewModel,
  type DiaryStickersSurface,
} from "../viewmodel/useDiaryStickersViewModel";
import s, { cssSelector } from "./diarioStyles";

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

function readBookPlacementMetrics(
  bookRef?: RefObject<HTMLDivElement | null>,
  center?: { x: number; y: number },
): StickerPlacementMetrics {
  const book = bookRef?.current;
  const rect = book?.getBoundingClientRect();
  const cols = (book && Number(getComputedStyle(book).getPropertyValue("--spread-cols"))) || 2;
  return {
    center,
    cols,
    bookWidth: rect?.width,
    bookHeight: rect?.height,
  };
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
  surface,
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
  surface?: DiaryStickersSurface;
}) {
  const isSurface = Boolean(surface);
  const [vm, actions] = useDiaryStickersViewModel({
    journalId,
    date,
    entry,
    index,
    select,
    surface,
  });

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
  const touchStart = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTap = useRef<{ button: HTMLButtonElement; time: number } | null>(null);
  const resize = useRef<{ x: number; y: number; width: number; size: number } | null>(null);
  const selectedSticker = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setPortalTarget(bookRef?.current ?? null);
  }, [bookRef]);

  useEffect(() => {
    setStageTarget(stageRef?.current ?? null);
  }, [stageRef]);

  useEffect(() => {
    onTrayOpenChange?.(vm.trayOpen);
  }, [vm.trayOpen, onTrayOpenChange]);

  useEffect(() => {
    return () => onTrayOpenChange?.(false);
  }, [onTrayOpenChange]);

  useEffect(() => {
    if (!vm.dirty && vm.syncStatus !== "saving" && vm.syncStatus !== "error") return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [vm.dirty, vm.syncStatus]);

  useEffect(() => {
    if (vm.activeStickerIndex === -1) return;
    function dismiss(e: PointerEvent) {
      if (!(e.target instanceof Element && e.target.closest(`${cssSelector(s.sticker)}[aria-pressed="true"], ${cssSelector(s.tools)}`))) {
        actions.setActiveStickerIndex(-1);
      }
    }
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [vm.activeStickerIndex, actions]);

  function startTrayDrag(art: Art, e: React.PointerEvent<HTMLButtonElement>) {
    if (vm.stickersFull || e.button !== 0) return;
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
      actions.addSticker(curr.art, readBookPlacementMetrics(bookRef));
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
      actions.addSticker(curr.art, readBookPlacementMetrics(bookRef, { x, y }));
    }
  }

  function handleRemoveSheet() {
    if (!confirm("Excluir a folha " + (index + 1) + " de " + date.split("-").reverse().join("/") + "?")) {
      return;
    }
    actions.removeSheet();
  }

  async function handleRemoveFromGallery(art: ImageArt) {
    const usage = actions.countStickerUsage(art.id);
    const warning =
      usage > 0
        ? `A figurinha "${art.label}" está colada em ${usage} ${usage === 1 ? "folha" : "folhas"} do diário. Removê-la da galeria deixará a imagem indisponível nessas folhas. Deseja remover mesmo assim?`
        : `Remover a figurinha "${art.label}" da galeria? Ela não poderá mais ser exibida nas conversas antigas.`;
    if (!confirm(warning)) return;
    await actions.removeStickerFromGallery(art);
  }

  const chosen = vm.chosenSticker;

  const stickerLayer = vm.stickers.length > 0 && (
    <div
      className={s.stickerLayer}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !toolbar?.contains(e.relatedTarget)) {
          actions.saveNow();
        }
      }}
    >
      {vm.stickers.map((item, i) => (
        <button
          type="button"
          key={isImageArt(item.art) ? `${item.art.id}:${i}` : String(i)}
          data-side={item.x < 50 ? "left" : "right"}
          aria-label={"Mover " + artName(item.art)}
          aria-pressed={i === vm.activeStickerIndex}
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
          title={
            i === vm.activeStickerIndex
              ? "Arraste ou use as setas para mover"
              : "Clique ou toque duas vezes para mover"
          }
          className={s.sticker}
          ref={i === vm.activeStickerIndex ? selectedSticker : null}
          style={{
            ...stickerVariables(item),
            left: item.x + "%",
            width: `calc(${item.size}% / var(--spread-cols, 2))`,
          }}
          onPointerDown={(e) => {
            if (i !== vm.activeStickerIndex || e.button !== 0 || !e.isPrimary) return;
            const layer = e.currentTarget.parentElement?.getBoundingClientRect();
            if (!layer?.width || !layer.height) return;
            const visible = e.currentTarget.getBoundingClientRect();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              pointerId: e.pointerId,
              x: e.clientX,
              y: e.clientY,
              left: (100 * (visible.left - layer.left)) / layer.width,
              top: (100 * (visible.top - layer.top)) / layer.height,
            };
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (
              !start ||
              start.pointerId !== e.pointerId ||
              i !== vm.activeStickerIndex ||
              !e.currentTarget.hasPointerCapture(e.pointerId)
            ) {
              return;
            }
            const rect = e.currentTarget.parentElement?.getBoundingClientRect();
            if (!rect || rect.width <= 0 || rect.height <= 0) return;
            actions.updateSticker(
              i,
              {
                x: start.left + (100 * (e.clientX - start.x)) / rect.width,
                y: start.top + (100 * (e.clientY - start.y)) / rect.height,
              },
              readBookPlacementMetrics(bookRef),
            );
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.pointerId === e.pointerId) drag.current = null;
          }}
          onDoubleClick={() => actions.setActiveStickerIndex(i)}
          onClick={(e) => {
            if (e.detail === 0) actions.setActiveStickerIndex(i);
          }}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            touchStart.current =
              e.touches.length === 1 && i !== vm.activeStickerIndex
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
            if (
              !start ||
              !touch ||
              e.timeStamp - start.time > 350 ||
              Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10
            ) {
              lastTap.current = null;
              return;
            }
            const previous = lastTap.current;
            if (previous?.button === e.currentTarget && e.timeStamp - previous.time < 350) {
              lastTap.current = null;
              actions.setActiveStickerIndex(i);
            } else {
              lastTap.current = { button: e.currentTarget, time: e.timeStamp };
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              actions.setActiveStickerIndex(-1);
              return;
            }
            if (e.key === "Delete" || e.key === "Backspace") {
              e.stopPropagation();
              e.preventDefault();
              actions.removeSticker(i);
              return;
            }
            if (!e.key.startsWith("Arrow")) return;
            e.stopPropagation();
            e.preventDefault();
            actions.updateSticker(
              i,
              {
                x: item.x + (e.key === "ArrowRight" ? 3 : e.key === "ArrowLeft" ? -3 : 0),
                y: item.y + (e.key === "ArrowDown" ? 3 : e.key === "ArrowUp" ? -3 : 0),
              },
              readBookPlacementMetrics(bookRef),
            );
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
              actions.setActiveStickerIndex(-1);
            }
          }}
        >
          <button
            type="button"
            aria-label="Girar figura para a esquerda"
            onClick={() =>
              actions.updateSticker(
                vm.activeStickerIndex,
                { angle: normalizeAngle(chosen.angle - 15) },
                readBookPlacementMetrics(bookRef),
              )
            }
          >
            <RotateCcw size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Girar figura"
            onClick={() =>
              actions.updateSticker(
                vm.activeStickerIndex,
                { angle: normalizeAngle(chosen.angle + 15) },
                readBookPlacementMetrics(bookRef),
              )
            }
          >
            <RotateCw size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Remover figura"
            onClick={() => actions.removeSticker(vm.activeStickerIndex)}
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
              actions.updateSticker(
                vm.activeStickerIndex,
                { size: Math.round(start.size * (1 + delta / start.width)) },
                readBookPlacementMetrics(bookRef),
              );
            }}
            onLostPointerCapture={() => {
              resize.current = null;
            }}
            onKeyDown={(e) => {
              if (!e.key.startsWith("Arrow")) return;
              e.preventDefault();
              e.stopPropagation();
              const grow = e.key === "ArrowRight" || e.key === "ArrowDown";
              actions.updateSticker(
                vm.activeStickerIndex,
                { size: chosen.size + (grow ? 5 : -5) },
                readBookPlacementMetrics(bookRef),
              );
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
      className={isSurface ? s.surfaceEditor : s.editor}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !toolbar?.contains(e.relatedTarget)) {
          actions.saveNow();
        }
      }}
    >
      {!isSurface && (
        <>
          <input
            placeholder="Título do dia"
            aria-label="Título do dia"
            maxLength={100}
            value={vm.draft.title}
            onChange={(e) => actions.updateTitle(e.target.value)}
          />
          <div className={s.writing}>
            <textarea
              placeholder="O que você quer lembrar de hoje?"
              aria-label="Texto do diário"
              maxLength={30000}
              onFocus={() => actions.setActiveStickerIndex(-1)}
              value={vm.draft.text}
              onChange={(e) => actions.updateText(e.target.value)}
            />
            {!portalTarget && stickerLayer}
          </div>
        </>
      )}
      {isSurface ? stickerLayer : portalTarget && stickerLayer && createPortal(stickerLayer, portalTarget)}
      {toolbar &&
        createPortal(
          isSurface ? (
            <div className={s.line}>
              <button
                type="button"
                onClick={() => actions.setTrayOpen((v) => !v)}
                aria-label="Figuras"
                aria-expanded={vm.trayOpen}
                title={vm.stickersFull ? `Limite de ${MAX_STICKERS_PER_SHEET} figuras na folha` : "Colar figura"}
              >
                <Icon size={16} aria-hidden="true" />
                Figuras
              </button>
            </div>
          ) : (
            <>
              <div className={s.line}>
                <button
                  type="button"
                  onClick={() => actions.setTrayOpen((v) => !v)}
                  aria-label="Figuras"
                  aria-expanded={vm.trayOpen}
                  title={vm.stickersFull ? `Limite de ${MAX_STICKERS_PER_SHEET} figuras na folha` : "Colar figura"}
                >
                  <Icon size={16} aria-hidden="true" />
                  Figuras
                </button>
                <span role="status">
                  {vm.syncStatus === "error"
                    ? "Erro ao salvar"
                    : vm.dirty || vm.syncStatus === "saving"
                      ? "Salvando…"
                      : entry
                        ? "Página salva"
                        : ""}
                </span>
                <button
                  type="button"
                  disabled={!vm.dirty && vm.syncStatus !== "error"}
                  onClick={() => actions.saveNow(true)}
                >
                  Salvar
                </button>
              </div>
              <nav className={s.line} aria-label="Navegação das folhas">
                <button
                  type="button"
                  aria-label="Folha anterior"
                  disabled={!index}
                  onClick={() => actions.goToSheet(index - 1)}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span aria-live="polite">
                  Folha {index + 1}/{vm.pages.length}
                  {vm.wordCount > 0 ? ` · ${vm.wordCount} ${vm.wordCount === 1 ? "palavra" : "palavras"}` : ""}
                </span>
                <button
                  type="button"
                  aria-label="Folha seguinte"
                  disabled={index + 1 >= vm.pages.length}
                  onClick={() => actions.goToSheet(index + 1)}
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Nova folha"
                  title={vm.sheetsFull ? "Limite de folhas por data atingido" : "Nova folha"}
                  disabled={vm.sheetsFull}
                  onClick={() => actions.goToSheet(vm.pages.length)}
                >
                  <Plus size={17} aria-hidden="true" /> Nova folha
                </button>
                <button
                  type="button"
                  className={s.dangerButton}
                  aria-label="Excluir página"
                  title="Excluir esta folha"
                  disabled={!entry && !vm.dirty}
                  onClick={handleRemoveSheet}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </nav>
            </>
          ),
          toolbar,
        )}
      {vm.trayOpen &&
        (() => {
          const tray = (
            <aside
              className={s.tray}
              aria-label="Figuras"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  actions.setTrayOpen(false);
                }
              }}
            >
              <div className={s.trayHead}>
                <div>
                  <strong>Figuras</strong>
                  <p>Arraste para o caderno ou clique para colar.</p>
                </div>
                <button type="button" aria-label="Fechar figuras" onClick={() => actions.setTrayOpen(false)}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
              {vm.stickersFull && (
                <p role="alert" className={s.trayAlert}>
                  Esta folha atingiu o limite de {MAX_STICKERS_PER_SHEET} figuras. Remova uma ou crie uma nova folha.
                </p>
              )}
              {vm.error && (
                <p role="alert" className={s.trayAlert}>
                  {vm.error}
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
                        disabled={vm.stickersFull}
                        aria-label={"Colar " + artName(i)}
                        onPointerDown={(e) => startTrayDrag(i, e)}
                        onPointerMove={moveTrayDrag}
                        onPointerUp={(e) => endTrayDrag(e, false)}
                        onPointerCancel={(e) => endTrayDrag(e, true)}
                        onClick={() => {
                          if (suppressNextTrayClick.current) return;
                          actions.addSticker(i, readBookPlacementMetrics(bookRef));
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
                        disabled={vm.stickersFull}
                        aria-label={"Colar " + drawing.label}
                        onPointerDown={(e) => startTrayDrag(drawing, e)}
                        onPointerMove={moveTrayDrag}
                        onPointerUp={(e) => endTrayDrag(e, false)}
                        onPointerCancel={(e) => endTrayDrag(e, true)}
                        onClick={() => {
                          if (suppressNextTrayClick.current) return;
                          actions.addSticker(drawing, readBookPlacementMetrics(bookRef));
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
                {vm.generatedArt.length > 0 && (
                  <section>
                    <p className={s.traySectionTitle}>Criadas no Chat IA</p>
                    <div className={s.trayGrid}>
                      {vm.generatedArt.map((art, i) => {
                        const savedImage =
                          isImageArt(art) && vm.savedGallery.some((g) => g.id === art.id);
                        return (
                          <div key={isImageArt(art) ? art.id : i} className={s.trayItemWrap}>
                            <button
                              type="button"
                              disabled={vm.stickersFull}
                              aria-label={"Colar " + artName(art)}
                              onPointerDown={(e) => startTrayDrag(art, e)}
                              onPointerMove={moveTrayDrag}
                              onPointerUp={(e) => endTrayDrag(e, false)}
                              onPointerCancel={(e) => endTrayDrag(e, true)}
                              onClick={() => {
                                if (suppressNextTrayClick.current) return;
                                actions.addSticker(art, readBookPlacementMetrics(bookRef));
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
                                onClick={() => void handleRemoveFromGallery(art)}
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
