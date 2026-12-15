import type { LibraryItem } from "@/shared/types/domain";
import type { BoardMode } from "../model/libraryTypes";
import { isBoardDocument, isBoardFrame, isMapItem, isMermaidItem, isSketchItem } from "./boardLayout";

export function modeForItem(item: LibraryItem): BoardMode {
  if (item.block) return item.block.kind;
  if (isMapItem(item)) return "maps";
  if (isSketchItem(item)) return "drawing";
  if (isBoardFrame(item)) return "documents";
  if (isMermaidItem(item) || (item.mark && item.mark.kind !== "nota")) return "diagrams";
  if (isBoardDocument(item) || item.studio?.kind === "page" || /\.pdf$/i.test(item.fileName ?? "")) {
    return "documents";
  }
  return "planning";
}

export function materialsForMode(
  items: LibraryItem[], mode: BoardMode, links: { from: string; to: string }[] = [],
) {
  const materials = items.filter(item => modeForItem(item) === mode);
  if (mode !== "planning") return materials;
  // Uma nota conectada mantém o material de referência acessível ao lado dela.
  const ids = new Set(materials.map(item => "lib:" + item.id));
  const related = new Set<string>();
  for (const { from, to } of links) {
    if (ids.has(from)) related.add(to);
    if (ids.has(to)) related.add(from);
  }
  return items.filter(item => ids.has("lib:" + item.id) || related.has("lib:" + item.id) || isBoardFrame(item));
}
