"use client";

import { memo, type RefObject } from "react";
import type { Concept, Diagram } from "@/shared/lib/studio";
import s from "./boardStyles";
import {
  MAP_BODY_Y,
  MAP_CIRCLE_Y,
  MAP_HEADER_HEIGHT,
  MAP_INKS,
  MAP_NODE_WIDTH,
} from "../model/boardConstants";
import type { Box, Point } from "../model/libraryTypes";
import {
  bodyArrow,
  cardHeight,
  conceptCard,
  lines,
  routeMapEdge,
} from "../viewmodel/boardPresentation";

type Props = {
  svgRef: RefObject<SVGSVGElement | null>;
  map: Diagram;
  nodes: Concept[];
  visibleEdges: Diagram["edges"];
  bounds: Box;
  origin: Point;
  cards: boolean;
  selectedNodeId: string;
};

export const BoardMapEdges = memo(function BoardMapEdges({
  svgRef,
  map,
  nodes,
  visibleEdges,
  bounds,
  origin,
  cards,
  selectedNodeId,
}: Props) {
  const box = (node: Concept) => conceptCard(node, node === nodes[0]);

  return (
    <svg
      ref={svgRef}
      className={s.mapEdges}
      width={bounds.w}
      height={bounds.h}
      style={{ top: MAP_HEADER_HEIGHT + 10 }}
      viewBox={`${bounds.x - origin.x - MAP_NODE_WIDTH / 2} ${
        bounds.y - origin.y - (cards ? 34 : MAP_CIRCLE_Y)
      } ${bounds.w} ${bounds.h}`}
      fontFamily="Arial, sans-serif"
      aria-hidden="true"
    >
      {visibleEdges.map((edge) => {
        const a = nodes.find((n) => n.id === edge.from);
        const b = nodes.find((n) => n.id === edge.to);
        if (!a || !b) return null;
        if (cards) {
          const reverse = visibleEdges.some((e) => e.from === b.id && e.to === a.id);
          const route = routeMapEdge(box(a), box(b), reverse);
          const color = MAP_INKS[b.color];
          return (
            <g key={edge.id} fill="none">
              <path
                d={route.path}
                stroke={color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={b.color === "vermelho" ? "8 7" : undefined}
              />
              {reverse && <path d={route.arrow} stroke={color} strokeWidth="2" />}
              <text
                x={route.labelX}
                y={route.labelY}
                textAnchor={route.textAnchor}
                fontSize="16"
                fill={color}
                stroke="#fcfaf5"
                strokeWidth="5"
                paintOrder="stroke"
              >
                {edge.label}
              </text>
            </g>
          );
        }
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) >= 320) {
          const nodeBox = (n: Concept) => ({
            x: n.x - MAP_NODE_WIDTH / 2,
            y: n.y - MAP_CIRCLE_Y,
            w: MAP_NODE_WIDTH,
            h: MAP_BODY_Y + cardHeight(n),
          });
          const route = routeMapEdge(
            nodeBox(a),
            nodeBox(b),
            map.edges.some((other) => other.from === b.id && other.to === a.id),
          );
          const ink = MAP_INKS[a.color];
          return (
            <g key={edge.id} stroke={ink} strokeWidth="2.3" fill="none">
              <path d={route.path} />
              <path d={route.arrow} />
              <text
                x={route.labelX}
                y={route.labelY}
                fill={ink}
                stroke="#fcfaf5"
                strokeWidth="5"
                paintOrder="stroke"
                textAnchor={route.textAnchor}
                fontSize="17"
              >
                {edge.label}
              </text>
            </g>
          );
        }
        if (d < 146) return null;
        const bend = map.edges.some((e) => e.from === edge.to && e.to === edge.from) ? -74 : 0;
        const color = MAP_INKS[a.x > b.x ? a.color : b.color];
        const angle = Math.atan2(dy, dx);
        const offset = bend ? -26 : 0;
        const start = bend ? 65 : 72;
        return (
          <g key={edge.id} stroke={color} strokeWidth="2.4" fill="none">
            <g transform={`translate(${a.x} ${a.y}) rotate(${(angle * 180) / Math.PI})`}>
              <path d={`M ${start} ${offset} Q ${d / 2} ${bend} ${d - start} ${offset}`} />
              <path
                transform={`translate(${d - start} ${offset}) rotate(${
                  (Math.atan2(offset - bend, d / 2 - start) * 180) / Math.PI
                })`}
                d="M-11 -6 L0 0 L-11 6"
              />
            </g>
            <text
              x={(a.x + b.x) / 2 - (dy / d) * bend * 0.87}
              y={(a.y + b.y) / 2 + (dx / d) * bend * 0.87 - (!bend ? 12 : dx < 0 ? -8 : 6)}
              fill={color}
              stroke="#fcfaf5"
              strokeWidth="5"
              paintOrder="stroke"
              fontSize="17"
              fontWeight="600"
              textAnchor="middle"
            >
              {edge.label}
            </text>
          </g>
        );
      })}
      {nodes.map((n) => {
        if (cards) {
          const root = n === nodes[0];
          const { x, y, w, h, title, body, titleHeight } = box(n);
          const ink = root ? "#22211f" : MAP_INKS[n.color];
          const pad = (h - titleHeight - body.length * 19) / 2;
          return (
            <g
              key={n.id}
              data-node={n.id}
              transform={`translate(${x} ${y})`}
              fill={ink}
              textAnchor="middle"
            >
              <rect
                width={w}
                height={h}
                rx="14"
                fill="white"
                stroke={ink}
                strokeWidth={root ? 2.8 : 2.2}
              />
              {!root && <rect width={w} height={h} rx="14" opacity=".07" />}
              {selectedNodeId === n.id && (
                <rect
                  data-control=""
                  x="-5"
                  y="-5"
                  width={w + 10}
                  height={h + 10}
                  rx="18"
                  fill="none"
                  stroke={ink}
                  strokeDasharray="5 5"
                />
              )}
              {title.map((line, i) => (
                <text
                  key={i}
                  x={w / 2}
                  y={pad + 23 + i * 30}
                  className={s.handwriting}
                  fontFamily="Kalam, cursive"
                  fontSize={Math.min(
                    root ? 26 : 23,
                    ((w - 18) / Math.max(1, line.length)) * 1.55,
                  )}
                >
                  {line}
                </text>
              ))}
              {body.map((line, i) => (
                <text
                  key={i}
                  x={w / 2}
                  y={pad + titleHeight + 15 + i * 19}
                  fontSize="14"
                  textLength={line.length > 20 ? w - 20 : undefined}
                  lengthAdjust="spacingAndGlyphs"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        }
        const ink = MAP_INKS[n.color];
        const words = lines(n.title, 12);
        const body = lines(n.text, 22);
        const fontSize = Math.min(
          29,
          90 / Math.max(1, words.length),
          230 / Math.max(1, ...words.map((w) => w.length)),
        );
        return (
          <g
            data-node={n.id}
            key={n.id}
            transform={`translate(${n.x} ${n.y})`}
            fill={ink}
            textAnchor="middle"
          >
            <circle r="69" fill="#fcfaf5" stroke={ink} strokeWidth="2.8" />
            {selectedNodeId === n.id && (
              <circle data-control="" r="76" strokeDasharray="4 6" fill="none" stroke={ink} />
            )}
            {words.map((word, i) => (
              <text
                key={i}
                fontFamily="Kalam, cursive"
                className={s.handwriting}
                fontSize={fontSize}
                y={(i - (words.length - 1) / 2) * fontSize + fontSize * 0.35}
              >
                {word}
              </text>
            ))}
            <path d={bodyArrow(n)} stroke={ink} fill="none" strokeWidth="2.3" />
            <g transform={`translate(${n.bodyOffset?.x ?? 0} ${n.bodyOffset?.y ?? 0})`}>
              <rect
                x="-115"
                y="120"
                width="230"
                height={cardHeight(n)}
                rx="14"
                fill="#fcfaf5"
                stroke={ink}
                strokeWidth="2"
              />
              {!body.length && (
                <text data-control="" fontSize="16" opacity=".7" y={186}>
                  Escreva uma explicação…
                </text>
              )}
              {body.map((line, i) => (
                <text
                  key={i}
                  fontSize="17"
                  y={126 + cardHeight(n) / 2 + (i - (body.length - 1) / 2) * 24}
                  textLength={line.length > 18 ? 201 : undefined}
                  lengthAdjust="spacingAndGlyphs"
                >
                  {line}
                </text>
              ))}
            </g>
          </g>
        );
      })}
    </svg>
  );
});
