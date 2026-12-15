"use client";

import type { CSSProperties } from "react";
import { Ellipsis, Frame, Lock, Scaling } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import type { Point } from "./mapGeometry";
import s from "./board.module.css";

export const FRAME_MIN_W = 280;
export const FRAME_MIN_H = 200;
export const FRAME_MAX_W = 2400;
export const FRAME_MAX_H = 1800;

export function limitFrameSize(w: number, h: number) {
  return {
    w: Math.round(Math.max(FRAME_MIN_W, Math.min(FRAME_MAX_W, w))),
    h: Math.round(Math.max(FRAME_MIN_H, Math.min(FRAME_MAX_H, h))),
  };
}

export function isBoardFrame(item: LibraryItem) {
  return Boolean(item.layout?.frame);
}

type Props = {
  item: LibraryItem;
  point: Point;
  width: number;
  height: number;
  memberCount: number;
  tool: "select" | "marquee" | "pan" | "link";
  selected: boolean;
  onSelect: (additive: boolean) => void;
  onActivateLink: () => void;
  onRename: (title: string) => void;
  onResize: (size: { w: number; h: number }) => void;
  onMoveKey: (dx: number, dy: number) => void;
  onOptions: () => void;
};

export function BoardFrame({
  item,
  point,
  width,
  height,
  memberCount,
  tool,
  selected,
  onSelect,
  onActivateLink,
  onRename,
  onResize,
  onMoveKey,
  onOptions,
}: Props) {
  const locked = Boolean(item.layout?.locked);
  const tone = item.mark?.tone ?? "done";
  const countLabel =
    memberCount === 0 ? "vazia" : memberCount === 1 ? "1 item" : `${memberCount} itens`;

  const style = {
    left: point.x,
    top: point.y,
    width,
    height,
    "--tone": `var(--role-${tone})`,
  } as CSSProperties;

  return (
    <section
      className={s.frame}
      data-card={item.id}
      data-frame={item.id}
      data-selected={selected}
      data-locked={locked}
      aria-label={`Moldura: ${item.title || "Sem título"}`}
      style={style}
      onKeyDown={e => {
        if (!e.shiftKey || locked || tool !== "select") return;
        if ((e.target as HTMLElement).closest("input,textarea,select")) return;
        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
        if (!dx && !dy) return;
        e.preventDefault();
        onMoveKey(dx * 20, dy * 20);
      }}
    >
      <header
        className={s.frameHead}
        data-grip=""
        onClick={e => {
          if (tool === "pan") return;
          if ((e.target as HTMLElement).closest("input,button")) return;
          if (tool === "link") onActivateLink();
          else onSelect(e.shiftKey);
        }}
      >
        <Frame size={14} aria-hidden="true" className={s.frameIcon} />
        {tool === "link" ? (
          <span className={s.frameTitleLabel}>{item.title || "Moldura"}</span>
        ) : (
          <input
            aria-label="Título da moldura"
            value={item.title}
            maxLength={120}
            readOnly={locked}
            placeholder="Nome da moldura"
            onFocus={() => {
              if (!selected) onSelect(false);
            }}
            onChange={e => {
              if (!locked) onRename(e.target.value);
            }}
            onBlur={() => {
              if (!locked && !item.title.trim()) onRename("Moldura");
            }}
          />
        )}
        <span className={s.frameCount}>{countLabel}</span>
        {locked && <Lock size={13} aria-label="Moldura travada" className={s.frameLock} />}
        <button
          type="button"
          data-options=""
          aria-label={`Mais opções de ${item.title || "Moldura"}`}
          onClick={onOptions}
        >
          <Ellipsis size={16} aria-hidden="true" />
        </button>
      </header>

      <div
        className={s.frameBody}
        onClick={e => {
          if (tool === "link") {
            e.stopPropagation();
            onActivateLink();
          }
        }}
      />

      {!locked && tool !== "pan" && tool !== "link" && (
        <button
          type="button"
          className={s.resizeFrame}
          data-frame-resize=""
          aria-label={`Redimensionar moldura ${item.title || "Sem título"}`}
          title="Arraste ou use as setas para redimensionar"
          onKeyDown={e => {
            const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
            const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
            if (!dx && !dy) return;
            e.preventDefault();
            onResize(limitFrameSize(width + dx * 40, height + dy * 40));
          }}
        >
          <Scaling size={15} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
