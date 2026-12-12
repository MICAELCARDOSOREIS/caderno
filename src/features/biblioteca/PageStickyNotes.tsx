"use client";

import React, { useRef, useState } from "react";
import { GripVertical, X } from "lucide-react";
import type { StickyNoteItem } from "@/shared/types/domain";

interface StickyPalette {
  paperGradient: string;
  stripBg: string;
  textColor: string;
  quoteBorder: string;
  foldColor: string;
}

const STICKY_PALETTES: Record<StickyNoteItem["color"], StickyPalette> = {
  focus: {
    paperGradient: "linear-gradient(165deg, #FEF9C3 0%, #FEF08A 60%, #FDE047 100%)",
    stripBg: "rgba(202, 138, 4, 0.16)",
    textColor: "#3B2F0B",
    quoteBorder: "rgba(161, 98, 7, 0.45)",
    foldColor: "#EAB308",
  },
  habit: {
    paperGradient: "linear-gradient(165deg, #E0F2FE 0%, #BAE6FD 60%, #7DD3FC 100%)",
    stripBg: "rgba(2, 132, 199, 0.14)",
    textColor: "#0C2A3E",
    quoteBorder: "rgba(3, 105, 161, 0.4)",
    foldColor: "#38BDF8",
  },
  personal: {
    paperGradient: "linear-gradient(165deg, #F3E8FF 0%, #E9D5FF 60%, #D8B4FE 100%)",
    stripBg: "rgba(147, 51, 234, 0.14)",
    textColor: "#2E1065",
    quoteBorder: "rgba(126, 34, 206, 0.4)",
    foldColor: "#C084FC",
  },
  work: {
    paperGradient: "linear-gradient(165deg, #DBEAFE 0%, #BFDBFE 60%, #93C5FD 100%)",
    stripBg: "rgba(37, 99, 235, 0.14)",
    textColor: "#172554",
    quoteBorder: "rgba(29, 78, 216, 0.4)",
    foldColor: "#60A5FA",
  },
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
  const dragState = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (notes.length === 0) return null;

  return (
    <div
      aria-label="Post-its colados na folha"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {notes.map((note, idx) => {
        const defaultX = 68;
        const defaultY = 12 + idx * 18;
        const isDragging = draggingId === note.id;
        const posX = isDragging && dragPos ? dragPos.x : (note.x ?? defaultX);
        const posY = isDragging && dragPos ? dragPos.y : (note.y ?? Math.min(82, defaultY));
        const palette = STICKY_PALETTES[note.color] ?? STICKY_PALETTES.focus;
        const tiltClass = isDragging
          ? "rotate-0 scale-[1.03]"
          : idx % 2 === 0
            ? "-rotate-1 hover:rotate-0"
            : "rotate-1 hover:rotate-0";

        return (
          <div
            key={note.id}
            style={{
              left: `${posX}%`,
              top: `${posY}%`,
              background: palette.paperGradient,
              color: palette.textColor,
              boxShadow: isDragging
                ? "0 20px 30px -8px rgba(0,0,0,0.32), 0 8px 12px -6px rgba(0,0,0,0.18)"
                : "2px 8px 14px -4px rgba(0,0,0,0.22), 0 2px 4px rgba(0,0,0,0.10), inset 0 -1px 0 rgba(0,0,0,0.06)",
            }}
            className={`pointer-events-auto absolute w-52 rounded-[2px] text-xs transition-transform duration-150 ${tiltClass} ${
              isDragging ? "z-30" : ""
            }`}
          >
            {/* Faixa adesiva superior do Post-it */}
            <div
              onPointerDown={(e) => {
                const container = containerRef.current;
                if (!container) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragState.current = {
                  id: note.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: posX,
                  origY: posY,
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
                const deltaYPercent = ((e.clientY - dragState.current.startY) / rect.height) * 100;

                const nextX = Math.max(2, Math.min(76, dragState.current.origX + deltaXPercent));
                const nextY = Math.max(2, Math.min(84, dragState.current.origY + deltaYPercent));
                setDragPos({ x: nextX, y: nextY });
              }}
              onPointerUp={() => {
                if (!dragState.current || dragState.current.id !== note.id) return;
                const finalX = dragPos?.x ?? dragState.current.origX;
                const finalY = dragPos?.y ?? dragState.current.origY;
                dragState.current = null;
                setDraggingId(null);
                setDragPos(null);
                onMoveNote(note.id, Math.round(finalX * 10) / 10, Math.round(finalY * 10) / 10);
              }}
              style={{ backgroundColor: palette.stripBg }}
              className="flex cursor-grab items-center justify-between px-2 py-1 active:cursor-grabbing"
            >
              <span className="inline-flex items-center opacity-45" aria-hidden>
                <GripVertical size={12} />
              </span>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onRemoveNote(note.id)}
                aria-label="Remover post-it da folha"
                className="rounded-[2px] p-0.5 opacity-55 transition-opacity hover:bg-black/10 hover:opacity-100 cursor-pointer"
              >
                <X size={12} aria-hidden />
              </button>
            </div>

            {/* Corpo da nota */}
            <div className="px-3 pt-2 pb-4">
              {note.quote ? (
                <p
                  style={{ borderLeftColor: palette.quoteBorder }}
                  className="mb-1.5 border-l-2 pl-2 text-[11px] italic opacity-80 line-clamp-2"
                >
                  “{note.quote}”
                </p>
              ) : null}
              <p className="whitespace-pre-wrap text-[12.5px] font-medium leading-snug">
                {note.text}
              </p>
            </div>

            {/* Dobra 3D no canto inferior direito */}
            <span
              aria-hidden
              style={{
                borderStyle: "solid",
                borderWidth: "0 0 14px 14px",
                borderColor: `transparent transparent rgba(255,255,255,0.65) ${palette.foldColor}`,
                boxShadow: "-1px -1px 2px rgba(0,0,0,0.12)",
              }}
              className="pointer-events-none absolute right-0 bottom-0 h-0 w-0"
            />
          </div>
        );
      })}
    </div>
  );
}
