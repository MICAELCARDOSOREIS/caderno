import type { Concept, Diagram } from "@/shared/lib/studio";
import {
  MAP_BODY_Y,
  MAP_CIRCLE_Y,
  MAP_HEADER_HEIGHT,
  MAP_NODE_MIN_HEIGHT,
  MAP_NODE_WIDTH,
} from "../model/boardConstants";
import type { Box, Point, RoutedEdge } from "../model/libraryTypes";

export {
  MAP_BODY_Y,
  MAP_CIRCLE_Y,
  MAP_HEADER_HEIGHT,
  MAP_NODE_MIN_HEIGHT,
  MAP_NODE_WIDTH,
};
export type { Box, Point, RoutedEdge };

export function lines(text: string, limit: number): string[] {
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      if (line && (line + " " + word).length > limit) {
        result.push(line);
        line = "";
      }
      if (line) line += " ";
      for (const letter of word) {
        if (line.length >= limit) {
          result.push(line);
          line = "";
        }
        line += letter;
      }
    }
    if (line) result.push(line);
  }
  return result;
}

export const cardHeight = (n: Concept): number =>
  Math.max(122, lines(n.text, 22).length * 24 + 32);

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

function chevron(x: number, y: number, angle: number, size = 9): string {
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

export function moveConcept(node: Concept, point: Point, body: boolean): Concept {
  return body ? { ...node, bodyOffset: point } : { ...node, ...point };
}

export function bodyArrow(node: Concept): string {
  const { x, y } = node.bodyOffset ?? { x: 0, y: 0 };
  const halfHeight = cardHeight(node) / 2;
  const cy = y + MAP_BODY_Y - MAP_CIRCLE_Y + halfHeight;
  const distance = Math.hypot(x, cy);
  if (!distance) return "";
  const end = distance * (1 - 1 / Math.max(Math.abs(x) / 115, Math.abs(cy) / halfHeight)) - 10;
  if (end <= 79) return "";
  const ux = x / distance;
  const uy = cy / distance;
  return `M${79 * ux} ${79 * uy} L${end * ux} ${end * uy} ${chevron(end * ux, end * uy, Math.atan2(cy, x), 12)}`;
}

export function conceptCard(node: Concept, root: boolean) {
  const title = lines(node.title, 15);
  const body = lines(node.text, 24);
  const w = root ? 228 : 196;
  const titleHeight = Math.max(1, title.length) * 30;
  const h = titleHeight + body.length * 19 + (root ? 44 : 32);
  return { x: node.x - w / 2, y: node.y - 34, w, h, title, body, titleHeight };
}

export function getMapBounds(nodes: Concept[], origin: Point, cards = false): Box {
  if (!nodes.length) return { x: origin.x, y: origin.y, w: MAP_NODE_WIDTH, h: MAP_NODE_MIN_HEIGHT };
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const node of nodes) {
    const x = origin.x + node.x;
    const y = origin.y + node.y;
    if (cards) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + MAP_NODE_WIDTH);
      bottom = Math.max(bottom, y + conceptCard(node, node === nodes[0]).h + 36);
      continue;
    }
    const offset = node.bodyOffset ?? { x: 0, y: 0 };
    left = Math.min(left, x, x + offset.x);
    top = Math.min(top, y, y + MAP_BODY_Y + offset.y);
    right = Math.max(right, x + MAP_NODE_WIDTH + Math.max(0, offset.x));
    bottom = Math.max(bottom, y + MAP_CIRCLE_Y + 96, y + MAP_BODY_Y + offset.y + cardHeight(node));
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function nextConceptPosition(diagram: Diagram, reference?: Concept): Point {
  let x = (reference?.x ?? 140) + MAP_NODE_WIDTH + 78;
  let y = reference?.y ?? 100;
  const stepY = diagram.cards ? 116 : MAP_NODE_MIN_HEIGHT + 24;
  let tries = 0;
  while (
    diagram.nodes.some(
      (n) =>
        Math.abs(n.x - x) < MAP_NODE_WIDTH + 24 &&
        Math.abs(n.y - y) < (diagram.cards ? 92 : MAP_NODE_MIN_HEIGHT + 16),
    )
  ) {
    if (tries < 6) {
      y += stepY;
    } else {
      x += MAP_NODE_WIDTH + 68;
      y = reference?.y ?? 100;
    }
    tries++;
  }
  return { x: Math.round(x), y: Math.round(y) };
}

/** Calcula a posição de um ramo irmão (abaixo do nó atual, mantendo o mesmo alinhamento horizontal). */
export function siblingConceptPosition(diagram: Diagram, node: Concept): Point {
  const stepY = diagram.cards ? 116 : MAP_NODE_MIN_HEIGHT + 28;
  const x = node.x;
  let y = node.y + stepY;
  while (
    diagram.nodes.some(
      (n) =>
        Math.abs(n.x - x) < MAP_NODE_WIDTH + 16 &&
        Math.abs(n.y - y) < (diagram.cards ? 92 : MAP_NODE_MIN_HEIGHT + 16),
    )
  ) {
    y += stepY;
  }
  return { x: Math.round(x), y: Math.round(y) };
}

/**
 * Calcula quais nós ficam ocultos por galhos recolhidos (protegido contra ciclos)
 * e quantos descendentes estão recolhidos sob cada nó colapsado.
 */
export function hiddenByCollapse(diagram: Diagram) {
  const childrenOf = new Map<string, string[]>();
  for (const edge of diagram.edges) {
    const list = childrenOf.get(edge.from) ?? [];
    list.push(edge.to);
    childrenOf.set(edge.from, list);
  }

  const rootId = diagram.nodes[0]?.id;
  const hidden = new Set<string>();
  const counts = new Map<string, number>();

  for (const node of diagram.nodes) {
    if (!node.collapsed) continue;
    const visited = new Set<string>([node.id]);
    const queue = [...(childrenOf.get(node.id) ?? [])];
    let count = 0;
    while (queue.length) {
      const id = queue.shift()!;
      if (visited.has(id) || id === rootId) continue;
      visited.add(id);
      hidden.add(id);
      count++;
      for (const next of childrenOf.get(id) ?? []) {
        if (!visited.has(next)) queue.push(next);
      }
    }
    if (count > 0) counts.set(node.id, count);
  }

  return { hidden, counts };
}

/** Abre espaço para as explicações ao sair do estilo compacto. */
export function toggleMapCards(map: Diagram): Diagram {
  if (!map.cards) return { ...map, cards: true };
  const placed: Box[] = [];
  const positions = new Map<string, number>();
  for (const node of [...map.nodes].sort((a, b) => a.y - b.y)) {
    const bounds = getMapBounds([node], { x: 0, y: 0 });
    const top = bounds.y;
    for (const other of placed.sort((a, b) => a.y - b.y)) {
      if (bounds.x >= other.x + other.w || bounds.x + bounds.w <= other.x) continue;
      if (bounds.y < other.y + other.h + 24 && bounds.y + bounds.h > other.y) {
        bounds.y = other.y + other.h + 24;
      }
    }
    positions.set(node.id, node.y + bounds.y - top);
    placed.push(bounds);
  }
  return { ...map, cards: false, nodes: map.nodes.map((n) => ({ ...n, y: positions.get(n.id)! })) };
}
