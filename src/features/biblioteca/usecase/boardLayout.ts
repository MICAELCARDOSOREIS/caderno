import type { InkStroke, Sketch } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import {
  DEFAULT_BOARD_MARK,
  FRAME_MAX_H,
  FRAME_MAX_W,
  FRAME_MIN_H,
  FRAME_MIN_W,
  SHEET_HEADER,
  SHEET_WIDTH,
} from "../model/boardConstants";
import type {
  BoardAlignment,
  BoardDistributeAxis,
  BoardObject,
  Box,
  Camera,
  Guides,
  KanbanLibraryItem,
  MapLibraryItem,
  MermaidLibraryItem,
  Point,
  SketchLibraryItem,
  TableLibraryItem,
  TimelineLibraryItem,
} from "../model/libraryTypes";
import { parseMermaid } from "./mermaidParser";

export type { BoardObject, Camera, Guides };

export const sheetWidth = SHEET_WIDTH;
export const sheetHeader = SHEET_HEADER;

export const limitWidth = (width: number) =>
  Math.round(Math.max(280, Math.min(1600, width)));

export function isBoardDocument(item: LibraryItem): boolean {
  return (
    item.type === "Documento" &&
    !item.block &&
    !item.sticky &&
    !item.studio &&
    !(item.fileId && /\.pdf$/i.test(item.fileName || ""))
  );
}

export function limitFrameSize(w: number, h: number) {
  return {
    w: Math.round(Math.max(FRAME_MIN_W, Math.min(FRAME_MAX_W, w))),
    h: Math.round(Math.max(FRAME_MIN_H, Math.min(FRAME_MAX_H, h))),
  };
}

export function isBoardFrame(item: LibraryItem): boolean {
  return Boolean(item.layout?.frame);
}

export function isMapItem(item: LibraryItem): item is MapLibraryItem {
  return item.studio?.kind === "map";
}

export function isSketchItem(item: LibraryItem): item is SketchLibraryItem {
  return item.studio?.kind === "sketch";
}

export function isMermaidItem(item: LibraryItem): item is MermaidLibraryItem {
  return item.studio?.kind === "mermaid";
}

export function isTableItem(item: LibraryItem): item is TableLibraryItem {
  return item.studio?.kind === "table";
}

export function isKanbanItem(item: LibraryItem): item is KanbanLibraryItem {
  return item.studio?.kind === "kanban";
}

export function isTimelineItem(item: LibraryItem): item is TimelineLibraryItem {
  return item.studio?.kind === "timeline";
}

export function markSize(mark = DEFAULT_BOARD_MARK) {
  switch (mark.kind) {
    case "nota":
      return { w: 190, h: 190 };
    case "texto":
      return { w: 240, h: 100 };
    case "losango":
      return { w: 220, h: 160 };
    case "seta":
      return { w: 210, h: 74 };
    default:
      return { w: 210, h: 120 };
  }
}

export function mermaidSize(item: MermaidLibraryItem, editing: boolean) {
  const parsed = parseMermaid(item.studio.code);
  const w = Math.max(420, Math.min(760, parsed.width + 24));
  const h = Math.max(240, Math.min(540, parsed.height + 56)) + (editing ? 168 : 0);
  return { w, h };
}

export function tableSize(item: TableLibraryItem) {
  const cols = item.studio.columns.length;
  const rows = item.studio.rows.length;
  return {
    w: Math.max(460, Math.min(880, cols * 168 + 44)),
    h: Math.max(180, 96 + rows * 38),
  };
}

export function kanbanSize(item: KanbanLibraryItem) {
  const cols = item.studio.columns.length;
  const maxCards = Math.max(1, ...item.studio.columns.map((c) => c.cards.length));
  return {
    w: Math.max(640, Math.min(1180, cols * 224 + 28)),
    h: Math.max(240, 128 + maxCards * 62),
  };
}

export function timelineSize(item: TimelineLibraryItem) {
  const count = Math.max(2, item.studio.milestones.length);
  return {
    w: Math.max(580, Math.min(1100, count * 204 + 32)),
    h: 214,
  };
}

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

export function createSketchFromStroke(
  rawPoints: Point[],
  tool: InkStroke["tool"],
  tone: InkStroke["tone"],
  strokeWidth: number,
): { position: Point; studio: Sketch } | null {
  if (rawPoints.length < 2) return null;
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

  const localPoints: [number, number][] = filtered.map((p) => [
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

export function strokeColor(tone: InkStroke["tone"]): string {
  return tone === "done" ? "var(--ink)" : `var(--role-${tone})`;
}

export function layoutCards(
  items: LibraryItem[],
  columns: number,
  searching: boolean,
  reservedBoxes: Box[],
  sizes: Map<string, { w: number; h: number }>,
) {
  const placed = new Map<string, Point>();
  const occupied = [...reservedBoxes];
  const baseY = reservedBoxes.length ? Math.max(...reservedBoxes.map((b) => b.y + b.h)) + 64 : 0;
  for (const item of items) {
    if (searching || !item.position) continue;
    placed.set(item.id, item.position);
    occupied.push({ ...item.position, ...sizes.get(item.id)! });
  }
  let slot = 0;
  for (const item of items) {
    if (placed.has(item.id)) continue;
    const { w, h } = sizes.get(item.id)!;
    let box: Box;
    do {
      box = { x: (slot % columns) * 304, y: baseY + Math.floor(slot / columns) * 234, w, h };
      slot++;
    } while (
      occupied.some(
        (b) =>
          box.x < b.x + b.w + 24 &&
          box.x + w + 24 > b.x &&
          box.y < b.y + b.h + 24 &&
          box.y + h + 24 > b.y,
      )
    );
    placed.set(item.id, { x: box.x, y: box.y });
    occupied.push(box);
  }
  return placed;
}

export function gridStep(zoom: number): number {
  return 20 * 2 ** Math.ceil(Math.log2(14 / (20 * zoom)));
}

export function enclosing(boxes: Box[]): Box {
  if (!boxes.length) return { x: 0, y: 0, w: 1, h: 1 };
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
}

export function intersects(a: Box, b: Box, gap = 0): boolean {
  return (
    a.x < b.x + b.w + gap &&
    a.x + a.w + gap > b.x &&
    a.y < b.y + b.h + gap &&
    a.y + a.h + gap > b.y
  );
}

export function containsBox(outer: Box, inner: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

// Ao mover uma moldura, seus itens acompanham. Dentro dela ainda podem ser reposicionados.
export function expandSelection(objects: BoardObject[], ids: string[], frames = false) {
  const selected = new Set(ids);
  let length = -1;
  while (length !== selected.size) {
    length = selected.size;
    const members = objects.filter((o) => selected.has(o.item.id));
    const groups = new Set(members.map((o) => o.item.layout?.group).filter(Boolean));
    const areas = frames ? members.filter((o) => o.item.layout?.frame) : [];
    for (const o of objects) {
      if (groups.has(o.item.layout?.group) || areas.some((a) => containsBox(a.box, o.box))) {
        selected.add(o.item.id);
      }
    }
  }
  return objects.filter((o) => selected.has(o.item.id));
}

export function alignDrag(box: Box, others: Box[], delta: Point, zoom: number) {
  const guides: Guides = {};
  const next = { ...delta };
  for (const axis of ["x", "y"] as const) {
    const dim = axis === "x" ? "w" : "h";
    let best = 6 / zoom;
    for (const other of others) {
      for (const ratio of [0, 0.5, 1]) {
        const target = other[axis] + other[dim] * ratio;
        const distance = target - (box[axis] + box[dim] * ratio + delta[axis]);
        if (Math.abs(distance) < best) {
          best = Math.abs(distance);
          guides[axis] = target;
          next[axis] = delta[axis] + distance;
        }
      }
    }
    if (guides[axis] === undefined) {
      const step = gridStep(zoom);
      next[axis] = Math.round((box[axis] + delta[axis]) / step) * step - box[axis];
    }
  }
  return { delta: next, guides };
}

export function arrange(objects: BoardObject[]) {
  const remaining = new Set(objects.map((o) => o.item.id));
  const units: { members: BoardObject[]; box: Box }[] = [];
  const fixed: Box[] = [];
  const ordered = [...objects].sort(
    (a, b) =>
      Number(!!b.item.layout?.frame) - Number(!!a.item.layout?.frame) ||
      (a.item.layout?.frame
        ? b.box.w * b.box.h - a.box.w * a.box.h
        : a.box.y - b.box.y || a.box.x - b.box.x),
  );
  for (const o of ordered) {
    if (!remaining.has(o.item.id)) continue;
    const members = expandSelection(objects, [o.item.id], true).filter((m) =>
      remaining.has(m.item.id),
    );
    members.forEach((m) => remaining.delete(m.item.id));
    const box = enclosing(members.map((m) => m.box));
    if (members.some((m) => m.item.layout?.locked)) fixed.push(box);
    else units.push({ members, box });
  }
  const positions = new Map<string, Point>();
  const columns = Math.ceil(Math.sqrt(units.length));
  const gap = 48;
  let x = 0;
  let y = 0;
  let bottom = 0;
  units.forEach(({ members, box }, index) => {
    if (index && index % columns === 0) {
      x = 0;
      y = bottom + gap;
    }
    for (const obstacle of fixed.sort((a, b) => a.x - b.x)) {
      if (intersects({ ...box, x, y }, obstacle, gap)) x = obstacle.x + obstacle.w + gap;
    }
    for (const { item, origin } of members) {
      positions.set(item.id, { x: origin.x + x - box.x, y: origin.y + y - box.y });
    }
    bottom = Math.max(bottom, y + box.h);
    x += box.w + gap;
  });
  return positions;
}

/** Alinha os objetos selecionados desbloqueados conforme o eixo/borda escolhido. */
export function alignObjects(
  objects: BoardObject[],
  alignment: BoardAlignment,
): Array<{ id: string; position: Point }> {
  const movable = objects.filter((o) => !o.item.layout?.locked);
  if (movable.length < 2) return [];

  const bounds = enclosing(movable.map((o) => o.box));
  const centerX = bounds.x + bounds.w / 2;
  const centerY = bounds.y + bounds.h / 2;

  return movable.map(({ item, box, origin }) => {
    let nextX = origin.x;
    let nextY = origin.y;

    switch (alignment) {
      case "left":
        nextX = origin.x + (bounds.x - box.x);
        break;
      case "center":
        nextX = origin.x + (centerX - (box.x + box.w / 2));
        break;
      case "right":
        nextX = origin.x + (bounds.x + bounds.w - (box.x + box.w));
        break;
      case "top":
        nextY = origin.y + (bounds.y - box.y);
        break;
      case "middle":
        nextY = origin.y + (centerY - (box.y + box.h / 2));
        break;
      case "bottom":
        nextY = origin.y + (bounds.y + bounds.h - (box.y + box.h));
        break;
    }

    return {
      id: item.id,
      position: { x: Math.round(nextX), y: Math.round(nextY) },
    };
  });
}

/** Distribui uniformemente 3+ objetos desbloqueados ao longo do eixo horizontal ou vertical. */
export function distributeObjects(
  objects: BoardObject[],
  axis: BoardDistributeAxis,
): Array<{ id: string; position: Point }> {
  const movable = objects.filter((o) => !o.item.layout?.locked);
  if (movable.length < 3) return [];

  const sorted = [...movable].sort((a, b) =>
    axis === "horizontal"
      ? a.box.x - b.box.x || a.box.y - b.box.y
      : a.box.y - b.box.y || a.box.x - b.box.x,
  );

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const totalSpan =
    axis === "horizontal"
      ? last.box.x + last.box.w - first.box.x
      : last.box.y + last.box.h - first.box.y;
  const occupiedSpan = sorted.reduce(
    (sum, o) => sum + (axis === "horizontal" ? o.box.w : o.box.h),
    0,
  );
  const gap = Math.max(24, (totalSpan - occupiedSpan) / (sorted.length - 1));

  let cursor = axis === "horizontal" ? first.box.x : first.box.y;
  return sorted.map(({ item, box, origin }) => {
    const pos =
      axis === "horizontal"
        ? { x: Math.round(origin.x + (cursor - box.x)), y: Math.round(origin.y) }
        : { x: Math.round(origin.x), y: Math.round(origin.y + (cursor - box.y)) };
    cursor += (axis === "horizontal" ? box.w : box.h) + gap;
    return { id: item.id, position: pos };
  });
}

/** Calcula caminho Bézier ancorado nas bordas mais próximas de dois blocos. */
export function computeLinkGeometry(
  boxA: Box,
  boxB: Box,
): { path: string; midX: number; midY: number } {
  const cxA = boxA.x + boxA.w / 2;
  const cyA = boxA.y + boxA.h / 2;
  const cxB = boxB.x + boxB.w / 2;
  const cyB = boxB.y + boxB.h / 2;
  const dx = cxB - cxA;
  const dy = cyB - cyA;

  if (Math.abs(dx) >= Math.abs(dy)) {
    const forward = dx >= 0;
    const x1 = forward ? boxA.x + boxA.w : boxA.x;
    const y1 = cyA;
    const x2 = forward ? boxB.x : boxB.x + boxB.w;
    const y2 = cyB;
    const midX = (x1 + x2) / 2;
    return {
      path: `M${x1} ${y1} C${midX} ${y1},${midX} ${y2},${x2} ${y2}`,
      midX,
      midY: (y1 + y2) / 2,
    };
  }

  const down = dy >= 0;
  const x1 = cxA;
  const y1 = down ? boxA.y + boxA.h : boxA.y;
  const x2 = cxB;
  const y2 = down ? boxB.y : boxB.y + boxB.h;
  const midY = (y1 + y2) / 2;
  return {
    path: `M${x1} ${y1} C${x1} ${midY},${x2} ${midY},${x2} ${y2}`,
    midX: (x1 + x2) / 2,
    midY,
  };
}
