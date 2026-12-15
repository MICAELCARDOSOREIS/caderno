import { alignDrag, arrange, expandSelection, gridStep, intersects, layoutCards, type BoardObject } from "../usecase/boardLayout";
import type { BoardLayout } from "@/shared/lib/studio";

function obj(id: string, x: number, y: number, layout?: BoardLayout): BoardObject {
  return { item: { id, title: id, addedLabel: "", subtitle: "", type: "Documento", layout },
    box: { x, y, w: 150, h: 130, ...layout?.frame }, origin: { x, y } };
}

it("mantém a densidade da malha e exibe guias de alinhamento", () => {
  for (const zoom of [.05, .25, .6, 1, 1.5, 2]) {
    expect(gridStep(zoom) * zoom).toBeGreaterThanOrEqual(14);
    expect(gridStep(zoom) * zoom).toBeLessThan(28);
  }
  const a = obj("a", 0, 0), b = obj("b", 315, 210);
  expect(alignDrag(a.box, [b.box], { x: 312, y: 45 }, 1)).toEqual({ delta: { x: 315, y: 40 }, guides: { x: 315 } });
});

it("organiza grupos e molduras sem mover bloqueados nem separar o conteúdo", () => {
  const objects = [obj("a", 0, 0, { locked: true }), obj("b", 0, 0, { group: "g" }),
    obj("c", 250, 0, { group: "g" }), obj("d", 300, 300, { frame: { w: 600, h: 400 } }), obj("e", 380, 380)];
  expect(expandSelection(objects, ["d"], true)).toHaveLength(2);
  expect(expandSelection(objects, ["e"], true)).toHaveLength(1);
  const result = arrange(objects);
  expect(result.has("a")).toBe(false);
  expect(result.get("c")!.x-result.get("b")!.x).toBe(250);
  expect(result.get("e")!.x-result.get("d")!.x).toBe(80);
  const boxes = objects.slice(0,4).map(o => ({ ...o.box, ...result.get(o.item.id) }));
  boxes.forEach((box,i) => boxes.slice(i+1).forEach(other => expect(intersects(box,other,48)).toBe(false)));
});

it("posiciona 500 cartões sem sobreposição em tempo limitado", () => {
  const items = Array.from({ length: 500 }, (_, index) => ({
    id: `item-${index}`,
    title: `Item ${index}`,
    addedLabel: "",
    subtitle: "",
    type: "Documento" as const,
  }));
  const sizes = new Map(items.map(item => [item.id, { w: 150, h: 130 }]));
  const started = performance.now();
  const positions = layoutCards(items, 4, false, [], sizes);
  const elapsed = performance.now() - started;

  expect(positions.size).toBe(items.length);
  expect(elapsed).toBeLessThan(1500);
  const boxes = items.map(item => ({ ...positions.get(item.id)!, ...sizes.get(item.id)! }));
  boxes.forEach((box, index) => boxes.slice(index + 1).forEach(other => {
    expect(intersects(box, other, 24)).toBe(false);
  }));
});
