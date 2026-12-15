import { useLayoutEffect, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";

type Link = { from: string; to: string };
type Patch = { id: string; before: Partial<LibraryItem>; after: Partial<LibraryItem> };
type Entry = { patches: Patch[]; links: Link[] };
const fields = ["layout", "position", "sheetWidth", "mark", "trashed", "archived", "studio", "title", "content"] as const;

function layoutDataChanged(a: LibraryItem["layout"], b: LibraryItem["layout"]) {
  if (a === b) return false;
  return (
    a?.group !== b?.group ||
    a?.locked !== b?.locked ||
    a?.votes !== b?.votes ||
    a?.frame?.w !== b?.frame?.w ||
    a?.frame?.h !== b?.frame?.h
  );
}

// Um render pode incluir todo um grupo. Guardamos somente os campos alterados nesse quadro.
export function useBoardHistory(boardId: string) {
  const { state, updateLibraryItem, toggleLink } = useCaderno();
  const previous = useRef(state);
  const replay = useRef(false);
  const [history, setHistory] = useState<{ undo: Entry[]; redo: Entry[] }>({ undo: [], redo: [] });

  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = state;
    if (replay.current) { replay.current = false; return; }
    if (old.library === state.library && old.links === state.links) return;
    const items = state.library.filter(i => i.id === boardId || i.boardId === boardId);
    const ids = new Set(items.map(i => "lib:" + i.id));
    const prior = new Map(old.library.map(i => [i.id, i]));
    const patches: Patch[] = [];
    for (const item of items) {
      const last = prior.get(item.id);
      if (last === item) continue;
      if (!last) {
        patches.push({ id: item.id, before: { trashed: true }, after: { trashed: false } });
        continue;
      }
      const patch: Patch = { id: item.id, before: {}, after: {} };
      for (const key of fields) {
        if (last[key] === item[key]) continue;
        // Preferências de grade/snap/minimapa não devem poluir a pilha de Desfazer.
        if (key === "layout" && !layoutDataChanged(last.layout, item.layout)) continue;
        // O editor de documentos tem salvamento e histórico próprios.
        if ((key === "title" || key === "content") && !item.sticky && !item.studio) continue;
        Object.assign(patch.before, { [key]: last[key] });
        Object.assign(patch.after, { [key]: item[key] });
      }
      if (Object.keys(patch.after).length) patches.push(patch);
    }
    const links = new Map<string, Link>();
    if (old.links !== state.links) {
      for (const link of [...old.links ?? [], ...state.links ?? []]) {
        if (!ids.has(link.from) || !ids.has(link.to)) continue;
        const key = JSON.stringify([link.from, link.to].sort());
        if (!links.delete(key)) links.set(key, link);
      }
    }
    if (patches.length || links.size) {
      const entry = { patches, links: [...links.values()] };
      setHistory(h => ({ undo: [...h.undo.slice(-49), entry], redo: [] }));
    }
  }, [state, boardId]);

  function restore(action: "undo" | "redo") {
    const entry = history[action].at(-1);
    if (!entry) return;
    replay.current = true;
    const currentBoardLayout = state.library.find(i => i.id === boardId)?.layout;
    for (const patch of entry.patches) {
      const target = action === "undo" ? patch.before : patch.after;
      if (patch.id === boardId && "layout" in target && currentBoardLayout) {
        const merged = { ...(target.layout ?? {}) };
        if (currentBoardLayout.grid !== undefined) merged.grid = currentBoardLayout.grid;
        if (currentBoardLayout.snap !== undefined) merged.snap = currentBoardLayout.snap;
        if (currentBoardLayout.mini !== undefined) merged.mini = currentBoardLayout.mini;
        updateLibraryItem(patch.id, {
          ...target,
          layout: Object.keys(merged).length ? merged : undefined,
        });
      } else {
        updateLibraryItem(patch.id, target);
      }
    }
    for (const link of entry.links) toggleLink(link.from, link.to);
    const other = action === "undo" ? "redo" : "undo";
    setHistory({ ...history, [action]: history[action].slice(0, -1), [other]: [...history[other], entry] });
  }
  return { restore, canUndo: !!history.undo.length, canRedo: !!history.redo.length };
}
