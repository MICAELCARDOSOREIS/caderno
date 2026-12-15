import type { LibraryItem } from "@/shared/types/domain";
import type { Box, Point } from "./mapGeometry";

export type BoardObject = { item: LibraryItem; box: Box; origin: Point };
export type Camera = Point & { zoom: number };
export type Guides = { x?: number; y?: number };

export function gridStep(zoom: number) {
  return 20 * 2 ** Math.ceil(Math.log2(14 / (20 * zoom)));
}

export function enclosing(boxes: Box[]): Box {
  if (!boxes.length) return { x: 0, y: 0, w: 1, h: 1 };
  const x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y));
  return { x, y, w: Math.max(...boxes.map(b => b.x + b.w)) - x, h: Math.max(...boxes.map(b => b.y + b.h)) - y };
}

export function intersects(a: Box, b: Box, gap = 0) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

function contains(a: Box, b: Box) {
  return b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
}

// Ao mover uma moldura, seus itens acompanham. Dentro dela ainda podem ser reposicionados.
export function expandSelection(objects: BoardObject[], ids: string[], frames = false) {
  const selected = new Set(ids);
  let length = -1;
  while (length !== selected.size) {
    length = selected.size;
    const members = objects.filter(o => selected.has(o.item.id));
    const groups = new Set(members.map(o => o.item.layout?.group).filter(Boolean));
    const areas = frames ? members.filter(o => o.item.layout?.frame) : [];
    for (const o of objects) {
      if (groups.has(o.item.layout?.group) || areas.some(a => contains(a.box, o.box))) selected.add(o.item.id);
    }
  }
  return objects.filter(o => selected.has(o.item.id));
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
  const remaining = new Set(objects.map(o => o.item.id));
  const units: { members: BoardObject[]; box: Box }[] = [];
  const fixed: Box[] = [];
  const ordered = [...objects].sort((a, b) =>
    Number(!!b.item.layout?.frame) - Number(!!a.item.layout?.frame) ||
    (a.item.layout?.frame ? b.box.w*b.box.h-a.box.w*a.box.h : a.box.y-b.box.y || a.box.x-b.box.x));
  for (const o of ordered) {
    if (!remaining.has(o.item.id)) continue;
    const members = expandSelection(objects, [o.item.id], true).filter(m => remaining.has(m.item.id));
    members.forEach(m => remaining.delete(m.item.id));
    const box = enclosing(members.map(m => m.box));
    if (members.some(m => m.item.layout?.locked)) fixed.push(box);
    else units.push({ members, box });
  }
  const positions = new Map<string, Point>();
  const columns = Math.ceil(Math.sqrt(units.length));
  const gap = 48;
  let x = 0, y = 0, bottom = 0;
  units.forEach(({ members, box }, index) => {
    if (index && index % columns === 0) { x = 0; y = bottom + gap; }
    for (const obstacle of fixed.sort((a,b) => a.x-b.x)) {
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
