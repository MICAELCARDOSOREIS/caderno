"use client";

import React, { useRef, useState } from "react";
import { GripVertical, Maximize2, Minimize2, X } from "lucide-react";
import type { StickyNoteItem } from "@/shared/types/domain";
import styles from "../sticky.module.css";

const margin = 7;
const accents = {
  focus: "var(--role-focus)",
  habit: "var(--role-habit)",
  personal: "var(--role-personal)",
  work: "var(--role-work)",
};

interface PageStickyNotesProps {
  notes: StickyNoteItem[];
  containerRef: React.RefObject<HTMLDivElement | null>;
  onMoveNote: (id: string, x: number, y: number) => void;
  onRemoveNote: (id: string) => void;
}

export function PageStickyNotes({
  notes,
  containerRef,
  onMoveNote,
  onRemoveNote,
}: PageStickyNotesProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const dragState = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    maxX: number;
    maxY: number;
    moved: boolean;
  } | null>(null);

  if (notes.length === 0) return null;

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      aria-label="Post-its colados na folha"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden [container-type:size]"
    >
      {notes.map((note, idx) => {
        const defaultX = 68;
        const defaultY = 12 + idx * 18;
        const isDragging = draggingId === note.id;
        const isCollapsed = Boolean(collapsedIds[note.id]);
        const posX = isDragging && dragPos ? dragPos.x : (note.x ?? defaultX);
        const posY = isDragging && dragPos ? dragPos.y : (note.y ?? Math.min(82, defaultY));
        const accent = accents[note.color] ?? accents.focus;
        const paper =
          note.color === "focus"
            ? `oklch(from ${accent} 0.92 0.125 calc(h + 24))`
            : `color-mix(in srgb, ${accent} 52%, white)`;
        const isLongText = note.text.length > 130;

        return (
          <div
            key={note.id}
            data-sticky
            data-folded={isCollapsed}
            data-dragging={isDragging}
            style={
              {
                "--paper": paper,
                "--accent": accent,
                left: `clamp(${margin}px, ${posX}%, 100% - var(--width) - ${margin}px)`,
                top: 0,
                translate: `0 clamp(${margin}px, ${posY}cqh, 100cqh - 100% - ${margin}px)`,
              } as React.CSSProperties
            }
            className={styles.note}
          >
            <div className={styles.sheet}>
              <div
                onPointerDown={(e) => {
                  const container = containerRef.current;
                  const sheet = e.currentTarget.closest<HTMLElement>("[data-sticky]");
                  if (!container?.clientWidth || !container.clientHeight || !sheet) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const maxX =
                    (100 * (container.clientWidth - sheet.offsetWidth - margin)) /
                    container.clientWidth;
                  const maxY =
                    (100 * (container.clientHeight - sheet.offsetHeight - margin)) /
                    container.clientHeight;
                  dragState.current = {
                    id: note.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: (sheet.offsetLeft / container.clientWidth) * 100,
                    origY: Math.max((100 * margin) / container.clientHeight, Math.min(posY, maxY)),
                    maxX,
                    maxY,
                    moved: false,
                  };
                  setDraggingId(note.id);
                  setDragPos({ x: posX, y: posY });
                }}
                onPointerMove={(e) => {
                  if (!dragState.current || dragState.current.id !== note.id) return;
                  const container = containerRef.current;
                  if (!container) return;
                  const rect = container.getBoundingClientRect();
                  if (rect.width <= 0 || rect.height <= 0) return;

                  const deltaXPercent = ((e.clientX - dragState.current.startX) / rect.width) * 100;
                  const deltaYPercent =
                    ((e.clientY - dragState.current.startY) / rect.height) * 100;

                  const nextX = Math.max(
                    (100 * margin) / rect.width,
                    Math.min(dragState.current.maxX, dragState.current.origX + deltaXPercent),
                  );
                  const nextY = Math.max(
                    (100 * margin) / rect.height,
                    Math.min(dragState.current.maxY, dragState.current.origY + deltaYPercent),
                  );
                  dragState.current.moved = true;
                  setDragPos({ x: nextX, y: nextY });
                }}
                onPointerCancel={() => {
                  dragState.current = null;
                  setDraggingId(null);
                  setDragPos(null);
                }}
                onPointerUp={() => {
                  if (!dragState.current || dragState.current.id !== note.id) return;
                  const { moved } = dragState.current;
                  const finalX = dragPos?.x ?? dragState.current.origX;
                  const finalY = dragPos?.y ?? dragState.current.origY;
                  dragState.current = null;
                  setDraggingId(null);
                  setDragPos(null);
                  if (moved) {
                    onMoveNote(
                      note.id,
                      Math.round(finalX * 10) / 10,
                      Math.round(finalY * 10) / 10,
                    );
                  }
                }}
                className={styles.grip}
              >
                <span className="inline-flex items-center" aria-hidden>
                  <GripVertical size={12} />
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => toggleCollapse(note.id)}
                    aria-label={isCollapsed ? "Expandir post-it" : "Diminuir post-it"}
                    className="grid size-7 place-items-center rounded-md opacity-80 transition-colors hover:bg-black/10 focus-visible:outline-offset-0"
                  >
                    {isCollapsed ? (
                      <Maximize2 size={11} aria-hidden />
                    ) : (
                      <Minimize2 size={11} aria-hidden />
                    )}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onRemoveNote(note.id)}
                    aria-label="Remover post-it da folha"
                    className="grid size-7 place-items-center rounded-md opacity-80 transition-colors hover:bg-black/10 focus-visible:outline-offset-0"
                  >
                    <X size={12} aria-hidden />
                  </button>
                </div>
              </div>

              {isCollapsed ? (
                <button
                  type="button"
                  onClick={() => toggleCollapse(note.id)}
                  className="cursor-pointer truncate px-2.5 pb-2 pt-0.5 text-left text-[11px] font-medium opacity-85 hover:opacity-100"
                >
                  {note.text}
                </button>
              ) : (
                <div className={styles.body}>
                  {note.quote ? (
                    <p
                      style={{ borderLeftColor: accent }}
                      className="mb-1.5 line-clamp-2 border-l-2 pl-2 text-[10.5px] italic opacity-80 break-words [overflow-wrap:anywhere]"
                    >
                      “{note.quote}”
                    </p>
                  ) : null}
                  <p className={styles.ink} data-long={isLongText}>
                    {note.text}
                  </p>
                </div>
              )}
            </div>
            {!isCollapsed && <span aria-hidden className={styles.curl} />}
          </div>
        );
      })}
    </div>
  );
}
