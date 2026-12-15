"use client";

import type { CSSProperties } from "react";
import { Check, Ellipsis, Highlighter, Lock, PenTool, X } from "lucide-react";
import type { BoardMark, InkStroke, Sketch } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import type { Point } from "./mapGeometry";
import s from "./board.module.css";

export type SketchLibraryItem = LibraryItem & { studio: Sketch };

export function isSketchItem(item: LibraryItem): item is SketchLibraryItem {
  return item.studio?.kind === "sketch";
}

const TONES: Record<BoardMark["tone"], string> = {
  done: "Grafite",
  work: "Azul",
  focus: "Âmbar",
  personal: "Violeta",
  habit: "Celeste",
  urgent: "Carmesim",
};

/** Converte lista de pontos em curva SVG suave usando pontos médios quadráticos. */
export function pointsToPath(points: [number, number][]): string {
  if (!points.length) return "";
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`;
  }
  const [x0, y0] = points[0];
  let d = `M ${x0} ${y0}`;
  if (points.length === 2) {
    const [x1, y1] = points[1];
    return `${d} L ${x1} ${y1}`;
  }
  for (let i = 1; i < points.length - 1; i++) {
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    const mx = Math.round(((cx + nx) / 2) * 10) / 10;
    const my = Math.round(((cy + ny) / 2) * 10) / 10;
    d += ` Q ${cx} ${cy} ${mx} ${my}`;
  }
  const [lx, ly] = points[points.length - 1];
  return `${d} L ${lx} ${ly}`;
}

/** Normaliza um traço em coordenadas do mundo para um objeto Sketch posicionável. */
export function createSketchFromStroke(
  rawPoints: Point[],
  tool: InkStroke["tool"],
  tone: InkStroke["tone"],
  strokeWidth: number,
): { position: Point; studio: Sketch } | null {
  if (rawPoints.length < 2) return null;
  // Simplificação leve para manter o JSON compacto
  const filtered: Point[] = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length; i++) {
    const prev = filtered[filtered.length - 1];
    const cur = rawPoints[i];
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) >= 2 || i === rawPoints.length - 1) {
      filtered.push(cur);
    }
  }
  if (filtered.length < 2) return null;

  const pad = Math.max(10, Math.ceil(strokeWidth));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of filtered) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }

  const originX = Math.round(minX - pad);
  const originY = Math.round(minY - pad);
  const w = Math.max(24, Math.round(maxX - minX + pad * 2));
  const h = Math.max(24, Math.round(maxY - minY + pad * 2));

  const localPoints: [number, number][] = filtered.map(p => [
    Math.round((p.x - originX) * 10) / 10,
    Math.round((p.y - originY) * 10) / 10,
  ]);

  return {
    position: { x: originX, y: originY },
    studio: {
      kind: "sketch",
      w,
      h,
      strokes: [
        {
          id: crypto.randomUUID(),
          tool,
          tone,
          width: strokeWidth,
          points: localPoints,
        },
      ],
    },
  };
}

export function strokeColor(tone: InkStroke["tone"]) {
  return tone === "done" ? "var(--ink)" : `var(--role-${tone})`;
}

type Props = {
  item: SketchLibraryItem;
  point: Point;
  tool: "select" | "marquee" | "pan" | "link" | "pen" | "highlighter";
  selected: boolean;
  onSelect: (additive: boolean) => void;
  onActivateLink: () => void;
  onMoveKey: (dx: number, dy: number) => void;
  onOptions: () => void;
};

export function BoardSketch({
  item,
  point,
  tool,
  selected,
  onSelect,
  onActivateLink,
  onMoveKey,
  onOptions,
}: Props) {
  const locked = Boolean(item.layout?.locked);
  const { w, h, strokes } = item.studio;

  const style = {
    left: point.x,
    top: point.y,
    width: w,
    height: h,
  } as CSSProperties;

  return (
    <article
      className={s.sketch}
      data-card={item.id}
      data-sketch={item.id}
      data-selected={selected}
      data-locked={locked}
      aria-label={`Desenho: ${item.title || "Traço livre"}`}
      style={style}
      tabIndex={tool === "select" ? 0 : -1}
      onClick={e => {
        if ((e.target as HTMLElement).closest("button")) return;
        if (tool === "link") onActivateLink();
        else if (tool === "select") onSelect(e.shiftKey);
      }}
      onKeyDown={e => {
        if (!e.shiftKey || locked || tool !== "select") return;
        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
        if (!dx && !dy) return;
        e.preventDefault();
        onMoveKey(dx * 20, dy * 20);
      }}
    >
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className={s.sketchSvg}
        aria-hidden="true"
      >
        {strokes.map(st => (
          <path
            key={st.id}
            d={pointsToPath(st.points)}
            fill="none"
            stroke={strokeColor(st.tone)}
            strokeWidth={st.width}
            strokeOpacity={st.tool === "highlighter" ? 0.34 : 0.94}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>

      {tool === "select" && (
        <div className={s.sketchControls}>
          {locked && <Lock size={12} aria-label="Desenho travado" />}
          <button
            type="button"
            data-options=""
            aria-label={`Mais opções de ${item.title || "Desenho"}`}
            onClick={onOptions}
          >
            <Ellipsis size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </article>
  );
}

type DrawBarProps = {
  tool: "pen" | "highlighter";
  tone: BoardMark["tone"];
  strokeWidth: number;
  onToolChange: (tool: "pen" | "highlighter") => void;
  onToneChange: (tone: BoardMark["tone"]) => void;
  onWidthChange: (width: number) => void;
  onClose: () => void;
};

export function DrawOptionsBar({
  tool,
  tone,
  strokeWidth,
  onToolChange,
  onToneChange,
  onWidthChange,
  onClose,
}: DrawBarProps) {
  const widths = tool === "highlighter" ? [14, 20, 28] : [2.5, 4.5, 7];

  return (
    <aside className={s.drawBar} role="toolbar" aria-label="Opções de desenho">
      <button
        type="button"
        aria-label="Modo caneta"
        title="Caneta"
        aria-pressed={tool === "pen"}
        onClick={() => onToolChange("pen")}
      >
        <PenTool size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Modo marca-texto"
        title="Marca-texto"
        aria-pressed={tool === "highlighter"}
        onClick={() => onToolChange("highlighter")}
      >
        <Highlighter size={15} aria-hidden="true" />
      </button>

      <i aria-hidden="true" />

      {widths.map((w, idx) => (
        <button
          key={w}
          type="button"
          aria-label={`Espessura ${idx === 0 ? "fina" : idx === 1 ? "média" : "grossa"}`}
          aria-pressed={strokeWidth === w}
          onClick={() => onWidthChange(w)}
        >
          <span
            className={s.widthDot}
            style={{ width: 5 + idx * 3, height: 5 + idx * 3 }}
            aria-hidden="true"
          />
        </button>
      ))}

      <i aria-hidden="true" />

      <div className={s.toneStrip} role="group" aria-label="Cor do traço">
        {(Object.keys(TONES) as BoardMark["tone"][]).map(t => (
          <button
            key={t}
            type="button"
            className={s.toneDot}
            aria-label={`Cor do traço: ${TONES[t]}`}
            title={TONES[t]}
            aria-pressed={tone === t}
            style={{ background: t === "done" ? "var(--ink)" : `var(--role-${t})` }}
            onClick={() => onToneChange(t)}
          >
            {tone === t && <Check size={11} strokeWidth={3} color="#ffffff" aria-hidden="true" />}
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-label="Sair do modo desenho"
        title="Voltar para selecionar (Esc)"
        onClick={onClose}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </aside>
  );
}
