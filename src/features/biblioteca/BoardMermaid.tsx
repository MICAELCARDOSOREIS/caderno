"use client";

import { useMemo, useRef, useState } from "react";
import { Code2, Download, Ellipsis, GitBranch, Lock } from "lucide-react";
import type { MermaidDiagram } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import { parseMermaid, type MermaidNode } from "./mermaidParser";
import type { Point } from "./mapGeometry";
import s from "./board.module.css";

export type MermaidLibraryItem = LibraryItem & { studio: MermaidDiagram };

export function isMermaidItem(item: LibraryItem): item is MermaidLibraryItem {
  return item.studio?.kind === "mermaid";
}

function nodeToneColor(tone: MermaidNode["tone"]) {
  return tone === "done" ? "var(--ink)" : `var(--role-${tone})`;
}

export function mermaidSize(item: MermaidLibraryItem, editing: boolean) {
  const parsed = parseMermaid(item.studio.code);
  const w = Math.max(420, Math.min(760, parsed.width + 24));
  const h = Math.max(240, Math.min(540, parsed.height + 56)) + (editing ? 168 : 0);
  return { w, h };
}

type Props = {
  item: MermaidLibraryItem;
  point: Point;
  tool: "select" | "marquee" | "pan" | "link" | "pen" | "highlighter";
  selected: boolean;
  onSelect: (additive: boolean) => void;
  onActivateLink: () => void;
  onRename: (title: string) => void;
  onChangeCode: (code: string) => void;
  onMoveKey: (dx: number, dy: number) => void;
  onOptions: () => void;
};

export function BoardMermaid({
  item,
  point,
  tool,
  selected,
  onSelect,
  onActivateLink,
  onRename,
  onChangeCode,
  onMoveKey,
  onOptions,
}: Props) {
  const [editing, setEditing] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const locked = Boolean(item.layout?.locked);
  const parsed = useMemo(() => parseMermaid(item.studio.code), [item.studio.code]);
  const nodeById = useMemo(() => new Map(parsed.nodes.map(n => [n.id, n])), [parsed.nodes]);
  const dims = mermaidSize(item, editing);

  async function handleExportSvg() {
    if (!svgRef.current) return;
    const { exportDiagram } = await import("@/shared/ui/studio/export");
    await exportDiagram(svgRef.current, [0, 0, parsed.width, parsed.height], item.title || "diagrama", "SVG");
  }

  return (
    <article
      className={s.mermaidCard}
      data-card={item.id}
      data-mermaid={item.id}
      data-selected={selected}
      data-locked={locked}
      aria-label={`Diagrama Mermaid: ${item.title || "Sem título"}`}
      style={{ left: point.x, top: point.y, width: dims.w }}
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
        className={s.mermaidHead}
        data-grip=""
        onClick={e => {
          if ((e.target as HTMLElement).closest("input,button")) return;
          if (tool === "link") onActivateLink();
          else if (tool === "select") onSelect(e.shiftKey);
        }}
      >
        <GitBranch size={15} aria-hidden="true" className={s.mermaidIcon} />
        <input
          aria-label="Título do diagrama Mermaid"
          value={item.title}
          maxLength={120}
          readOnly={locked}
          placeholder="Diagrama Mermaid"
          onChange={e => {
            if (!locked) onRename(e.target.value);
          }}
          onBlur={() => {
            if (!locked && !item.title.trim()) onRename("Diagrama Mermaid");
          }}
        />
        {locked && <Lock size={13} aria-label="Diagrama travado" />}
        <button
          type="button"
          aria-label="Editar código Mermaid"
          aria-pressed={editing}
          title="Editar código Mermaid"
          disabled={locked}
          onClick={() => setEditing(open => !open)}
        >
          <Code2 size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Exportar diagrama em SVG"
          title="Exportar SVG"
          onClick={handleExportSvg}
        >
          <Download size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          data-options=""
          aria-label={`Mais opções de ${item.title || "Diagrama Mermaid"}`}
          onClick={onOptions}
        >
          <Ellipsis size={16} aria-hidden="true" />
        </button>
      </header>

      <div
        className={s.mermaidCanvas}
        onClick={e => {
          if (tool === "link") {
            e.stopPropagation();
            onActivateLink();
          }
        }}
      >
        {parsed.error ? (
          <p className={s.mermaidError} role="status">
            {parsed.error}
          </p>
        ) : (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${parsed.width} ${parsed.height}`}
            className={s.mermaidSvg}
            role="img"
            aria-label={`Visualização de ${item.title || "Diagrama Mermaid"}`}
          >
            <defs>
              <marker
                id={`arrow-${item.id}`}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="currentColor" />
              </marker>
            </defs>

            {parsed.kind === "sequence" && parsed.participants && (
              <g>
                {parsed.participants.map(p => (
                  <g key={p.id}>
                    <line
                      x1={p.x}
                      y1={56}
                      x2={p.x}
                      y2={parsed.height - 20}
                      stroke="var(--line)"
                      strokeWidth="1.5"
                      strokeDasharray="5 5"
                    />
                    <rect
                      x={p.x - 58}
                      y={18}
                      width={116}
                      height={36}
                      rx={9}
                      fill="var(--paper)"
                      stroke="var(--role-work)"
                      strokeWidth="1.8"
                    />
                    <text
                      x={p.x}
                      y={40}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="600"
                      fill="var(--ink)"
                    >
                      {p.label}
                    </text>
                  </g>
                ))}
                {parsed.messages?.map(m => {
                  const fromP = parsed.participants?.find(p => p.id === m.from);
                  const toP = parsed.participants?.find(p => p.id === m.to);
                  if (!fromP || !toP) return null;
                  const midX = (fromP.x + toP.x) / 2;
                  return (
                    <g key={m.id} color="var(--ink)">
                      <line
                        x1={fromP.x}
                        y1={m.y}
                        x2={toP.x}
                        y2={m.y}
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeDasharray={m.dashed ? "5 4" : undefined}
                        markerEnd={`url(#arrow-${item.id})`}
                      />
                      {m.label && (
                        <text
                          x={midX}
                          y={m.y - 7}
                          textAnchor="middle"
                          fontSize="11.5"
                          fill="var(--muted)"
                        >
                          {m.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {parsed.kind !== "sequence" && (
              <g>
                {parsed.edges.map(edge => {
                  const a = nodeById.get(edge.from);
                  const b = nodeById.get(edge.to);
                  if (!a || !b) return null;
                  const horizontal = parsed.direction === "LR";
                  const x1 = horizontal ? a.x + a.w : a.x + a.w / 2;
                  const y1 = horizontal ? a.y + a.h / 2 : a.y + a.h;
                  const x2 = horizontal ? b.x : b.x + b.w / 2;
                  const y2 = horizontal ? b.y + b.h / 2 : b.y;
                  const mx = (x1 + x2) / 2;
                  const my = (y1 + y2) / 2;
                  const pathD = horizontal
                    ? `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
                    : `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
                  return (
                    <g key={edge.id} color="var(--muted)">
                      <path
                        d={pathD}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={edge.thick ? 2.6 : 1.7}
                        strokeDasharray={edge.dashed ? "5 4" : undefined}
                        markerEnd={parsed.kind === "mindmap" ? undefined : `url(#arrow-${item.id})`}
                      />
                      {edge.label && (
                        <text
                          x={mx}
                          y={my - 5}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill="var(--ink)"
                          stroke="var(--paper)"
                          strokeWidth="4"
                          paintOrder="stroke"
                        >
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {parsed.nodes.map(node => {
                  const stroke = nodeToneColor(node.tone);
                  const cx = node.x + node.w / 2;
                  const cy = node.y + node.h / 2;
                  return (
                    <g key={node.id}>
                      {node.shape === "diamond" ? (
                        <polygon
                          points={`${cx},${node.y} ${node.x + node.w},${cy} ${cx},${node.y + node.h} ${node.x},${cy}`}
                          fill="var(--paper)"
                          stroke={stroke}
                          strokeWidth="2"
                        />
                      ) : node.shape === "circle" ? (
                        <ellipse
                          cx={cx}
                          cy={cy}
                          rx={node.w / 2}
                          ry={node.h / 2}
                          fill="var(--paper)"
                          stroke={stroke}
                          strokeWidth="2"
                        />
                      ) : (
                        <rect
                          x={node.x}
                          y={node.y}
                          width={node.w}
                          height={node.h}
                          rx={node.shape === "round" ? 22 : 10}
                          fill="var(--paper)"
                          stroke={stroke}
                          strokeWidth="1.8"
                        />
                      )}
                      <text
                        x={cx}
                        y={cy + 4}
                        textAnchor="middle"
                        fontSize="12.5"
                        fontWeight="600"
                        fill="var(--ink)"
                      >
                        {node.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
          </svg>
        )}
      </div>

      {editing && !locked && (
        <div className={s.mermaidEditor} data-editor="">
          <textarea
            aria-label="Código Mermaid"
            rows={6}
            spellCheck={false}
            value={item.studio.code}
            onChange={e => onChangeCode(e.target.value)}
            placeholder="flowchart LR&#10;  A[Início] --> B[Fim]"
          />
          <small>Suporta flowchart/graph, sequenceDiagram e mindmap.</small>
        </div>
      )}
    </article>
  );
}
