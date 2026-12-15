"use client";

import { useEffect, useRef } from "react";
import { Ellipsis, GripHorizontal, Lock, Minus, Plus, Scaling } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import s from "../board.module.css";
import type { BoardEditorSlots, Point } from "../model/libraryTypes";
import { sheetWidth } from "../viewmodel/boardPresentation";
import { Reader } from "./LibraryReader";

type Props = {
  item: LibraryItem;
  boardId: string;
  point: Point;
  width: number;
  height: number;
  tool: "select" | "marquee" | "pan" | "link";
  selected: boolean;
  onSelect?: (additive: boolean) => void;
  onLink: () => void;
  board: BoardEditorSlots;
  onOptions: () => void;
  onHeight: (id: string, height: number) => void;
  onResize: (width: number) => void;
  onMove: (point: Point) => void;
  onEdit: () => void;
};

export function BoardDocument({
  item,
  boardId,
  point,
  width,
  height,
  tool,
  selected,
  onSelect,
  onLink,
  board,
  onOptions,
  onHeight,
  onResize,
  onMove,
  onEdit,
}: Props) {
  const paper = useRef<HTMLDivElement>(null);
  const locked = Boolean(item.layout?.locked);

  useEffect(() => {
    if (!paper.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) =>
      onHeight(item.id, Math.ceil(entry.contentRect.height)),
    );
    observer.observe(paper.current);
    return () => observer.disconnect();
  }, [item.id, onHeight]);

  return (
    <article
      className={s.document}
      data-card={item.id}
      data-main={item.id === boardId}
      data-selected={selected}
      data-locked={locked}
      onPointerDown={onEdit}
      onFocus={onEdit}
      aria-label={"Documento: " + item.title}
      style={{ left: point.x, top: point.y, width }}
    >
      <header
        className={s.documentHead}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          if (tool === "select") onSelect?.(e.shiftKey);
        }}
      >
        <button
          data-grip
          aria-label={"Mover " + item.title}
          title={locked ? "Posição travada" : "Arraste para mover ou use as setas"}
          disabled={locked}
          onKeyDown={(e) => {
            if (locked) return;
            const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
            const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
            if (!dx && !dy) return;
            e.preventDefault();
            onMove({ x: point.x + dx * 20, y: point.y + dy * 20 });
          }}
        >
          {locked ? <Lock size={16} /> : <GripHorizontal size={20} />}
        </button>
        <strong>{item.title}</strong>
        <button
          aria-label={"Diminuir folha de " + item.title}
          disabled={locked || width <= 280}
          onClick={() => onResize(width - 80)}
        >
          <Minus size={16} />
        </button>
        <button
          aria-label={"Aumentar folha de " + item.title}
          disabled={locked || width >= 1600}
          onClick={() => onResize(width + 80)}
        >
          <Plus size={16} />
        </button>
        <button aria-label={"Mais opções de " + item.title} onClick={onOptions}>
          <Ellipsis size={18} />
        </button>
      </header>
      <div className={s.documentBody} style={{ height }} data-editor>
        <div
          ref={paper}
          style={{
            width: sheetWidth,
            transform: `scale(${width / sheetWidth})`,
            transformOrigin: "top left",
          }}
        >
          <Reader item={item} board={board} />
        </div>
      </div>
      {!locked && (
        <button
          className={s.resizeSheet}
          data-resize
          aria-label={"Redimensionar folha de " + item.title}
          onKeyDown={(e) => {
            if (!e.key.startsWith("Arrow")) return;
            e.preventDefault();
            onResize(width + (["ArrowRight", "ArrowDown"].includes(e.key) ? 40 : -40));
          }}
        >
          <Scaling size={18} />
        </button>
      )}
      {tool === "link" && (
        <button className={s.linkSheet} onClick={onLink} aria-label={"Conectar " + item.title} />
      )}
    </article>
  );
}
