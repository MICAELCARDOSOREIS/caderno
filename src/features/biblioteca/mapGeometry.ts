import type { Concept, Diagram } from "@/shared/lib/studio";

export const MAP_NODE_WIDTH = 232;
export const MAP_NODE_MIN_HEIGHT = 116;
export const MAP_HEADER_HEIGHT = 48;

export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

export type RoutedEdge = {
  path: string;
  arrow: string;
  labelX: number;
  labelY: number;
  textAnchor: "start" | "middle" | "end";
};

function round(n: number) {
  return Math.round(n * 10) / 10;
}

function chevron(x: number, y: number, angle: number, size = 9) {
  const spread = 0.52;
  const x1 = round(x - size * Math.cos(angle - spread));
  const y1 = round(y - size * Math.sin(angle - spread));
  const x2 = round(x - size * Math.cos(angle + spread));
  const y2 = round(y - size * Math.sin(angle + spread));
  return `M${x1} ${y1} L${round(x)} ${round(y)} L${x2} ${y2}`;
}

/**
 * Calcula a curva cúbica, a ponta da seta alinhada à tangente final e a posição do rótulo
 * entre dois cartões de conceito, escolhendo o corredor livre (horizontal ou vertical)
 * e separando visualmente pares bidirecionais para evitar sobreposição.
 */
export function routeMapEdge(a: Box, b: Box, hasReverse: boolean): RoutedEdge {
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  const dx = bx - ax;
  const dy = by - ay;
  const gapX = Math.abs(dx) - (a.w + b.w) / 2;
  const gapY = Math.abs(dy) - (a.h + b.h) / 2;
  const horizontal = gapX >= gapY;

  if (horizontal) {
    const dir = dx >= 0 ? 1 : -1;
    const lane = hasReverse ? (dir > 0 ? -18 : 18) : 0;
    const x1 = dir > 0 ? a.x + a.w : a.x;
    const y1 = ay + lane;
    const x2 = dir > 0 ? b.x : b.x + b.w;
    const y2 = by + lane;
    const span = Math.abs(x2 - x1);
    const pull = span > 20 ? Math.min(160, span * 0.48) : 34;
    const bow = hasReverse ? (dir > 0 ? -22 : 22) : 0;
    const cx1 = x1 + dir * pull;
    const cy1 = y1 + bow;
    const cx2 = x2 - dir * pull;
    const cy2 = y2 + bow;
    const mx = (x1 + 3 * cx1 + 3 * cx2 + x2) / 8;
    const my = (y1 + 3 * cy1 + 3 * cy2 + y2) / 8;
    const angle = Math.atan2(y2 - cy2, x2 - cx2);
    return {
      path: `M${round(x1)} ${round(y1)} C${round(cx1)} ${round(cy1)},${round(cx2)} ${round(cy2)},${round(x2)} ${round(y2)}`,
      arrow: chevron(x2, y2, angle),
      labelX: round(mx),
      labelY: round(hasReverse ? my + (dir > 0 ? -10 : 15) : my - 8),
      textAnchor: "middle",
    };
  }

  const dir = dy >= 0 ? 1 : -1;
  const lane = hasReverse ? (dir > 0 ? -26 : 26) : 0;
  const x1 = ax + lane;
  const y1 = dir > 0 ? a.y + a.h : a.y;
  const x2 = bx + lane;
  const y2 = dir > 0 ? b.y : b.y + b.h;
  const span = Math.abs(y2 - y1);
  const pull = span > 20 ? Math.min(150, span * 0.48) : 32;
  const bow = hasReverse ? (dir > 0 ? -22 : 22) : 0;
  const cx1 = x1 + bow;
  const cy1 = y1 + dir * pull;
  const cx2 = x2 + bow;
  const cy2 = y2 - dir * pull;
  const mx = (x1 + 3 * cx1 + 3 * cx2 + x2) / 8;
  const my = (y1 + 3 * cy1 + 3 * cy2 + y2) / 8;
  const angle = Math.atan2(y2 - cy2, x2 - cx2);
  return {
    path: `M${round(x1)} ${round(y1)} C${round(cx1)} ${round(cy1)},${round(cx2)} ${round(cy2)},${round(x2)} ${round(y2)}`,
    arrow: chevron(x2, y2, angle),
    labelX: round(hasReverse ? mx + (dir > 0 ? -10 : 10) : mx),
    labelY: round(my + 4),
    textAnchor: hasReverse ? (dir > 0 ? "end" : "start") : "middle",
  };
}

export function getMapBounds(nodes: Concept[], origin: Point, heights?: Map<string, number>): Box {
  if (!nodes.length) return { x: origin.x, y: origin.y, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const node of nodes) {
    const x = origin.x + node.x;
    const y = origin.y + node.y;
    const h = heights?.get(node.id) ?? MAP_NODE_MIN_HEIGHT;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + MAP_NODE_WIDTH);
    bottom = Math.max(bottom, y + h);
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function nextConceptPosition(diagram: Diagram, reference?: Concept): Point {
  let x = (reference?.x ?? 140) + MAP_NODE_WIDTH + 78;
  const y = reference?.y ?? 100;
  while (diagram.nodes.some(n => Math.abs(n.x - x) < MAP_NODE_WIDTH + 24 && Math.abs(n.y - y) < MAP_NODE_MIN_HEIGHT + 16)) {
    x += MAP_NODE_WIDTH + 68;
  }
  return { x: Math.round(x), y: Math.round(y) };
}
