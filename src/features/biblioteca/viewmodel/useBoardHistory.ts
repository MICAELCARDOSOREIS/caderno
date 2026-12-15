"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { boardUseCases as defaultBoardUseCases } from "../di/container";
import type { BoardHistoryState } from "../model/libraryTypes";
import type { IBoardUseCases } from "../usecase/BoardUseCases";

type Link = { from: string; to: string };
type Patch = { id: string; before: Partial<LibraryItem>; after: Partial<LibraryItem> };
const fields = [
  "layout",
  "position",
  "sheetWidth",
  "mark",
  "block",
  "trashed",
  "archived",
  "studio",
  "title",
  "content",
] as const;

function layoutDataChanged(a: LibraryItem["layout"], b: LibraryItem["layout"]) {
  if (a === b) return false;
  return (
    a?.section!==b?.section || a?.sections!==b?.sections ||
    a?.scale !== b?.scale || a?.angle !== b?.angle || a?.layer !== b?.layer ||
    a?.group !== b?.group ||
    a?.locked !== b?.locked ||
    a?.votes !== b?.votes ||
    a?.frame?.w !== b?.frame?.w ||
    a?.frame?.h !== b?.frame?.h
  );
}

// Um render pode incluir todo um grupo. Guardamos somente os campos alterados nesse quadro.
export function useBoardHistory(
  boardId: string,
  boardUseCases: IBoardUseCases = defaultBoardUseCases,
) {
  const { state, updateLibraryItem, toggleLink } = useCaderno();
  const previous = useRef(state);
  const replay = useRef(false);
  const storageKey = boardUseCases.boardHistoryStorageKey(state.user.email, boardId);
  const [stored, setStored] = useState(() => {
    if (typeof window === "undefined") {
      return { history: { undo: [], redo: [] } as BoardHistoryState, message: "" };
    }
    try {
      return boardUseCases.readBoardHistory(window.localStorage, storageKey, boardId);
    } catch {
      return {
        history: { undo: [], redo: [] } as BoardHistoryState,
        message: "Não foi possível ler o histórico local deste quadro.",
      };
    }
  });
  const historyRef = useRef(stored.history);
  const activeKey = useRef(storageKey);
  const history = stored.history;

  const commitHistory = useCallback(
    (next: BoardHistoryState) => {
      historyRef.current = next;
      let message = "";
      if (typeof window !== "undefined") {
        try {
          message = boardUseCases.writeBoardHistory(
            window.localStorage,
            storageKey,
            boardId,
            next,
          );
        } catch {
          message =
            "Não foi possível salvar o histórico no armazenamento local deste navegador.";
        }
      }
      setStored({ history: next, message });
    },
    [boardId, boardUseCases, storageKey],
  );

  useLayoutEffect(() => {
    if (activeKey.current === storageKey) return;
    activeKey.current = storageKey;
    const next =
      typeof window === "undefined"
        ? { history: { undo: [], redo: [] }, message: "" }
        : (() => {
            try {
              return boardUseCases.readBoardHistory(window.localStorage, storageKey, boardId);
            } catch {
              return {
                history: { undo: [], redo: [] },
                message: "Não foi possível ler o histórico local deste quadro.",
              };
            }
          })();
    historyRef.current = next.history;
    setStored(next);
    previous.current = state;
  }, [boardId, boardUseCases, state, storageKey]);

  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = state;
    if (replay.current) {
      replay.current = false;
      return;
    }
    if (old.library === state.library && old.links === state.links) return;
    const items = state.library.filter((i) => i.id === boardId || i.boardId === boardId);
    const ids = new Set(items.map((i) => "lib:" + i.id));
    const prior = new Map(old.library.map((i) => [i.id, i]));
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
        if ((key === "title" || key === "content") && !item.sticky && !item.studio && !item.block) continue;
        Object.assign(patch.before, { [key]: last[key] });
        Object.assign(patch.after, { [key]: item[key] });
      }
      if (Object.keys(patch.after).length) patches.push(patch);
    }
    const links = new Map<string, Link>();
    if (old.links !== state.links) {
      for (const link of [...(old.links ?? []), ...(state.links ?? [])]) {
        if (!ids.has(link.from) || !ids.has(link.to)) continue;
        const key = JSON.stringify([link.from, link.to].sort());
        if (!links.delete(key)) links.set(key, link);
      }
    }
    if (patches.length || links.size) {
      const entry = { patches, links: [...links.values()] };
      const current = historyRef.current;
      commitHistory({ undo: [...current.undo.slice(-49), entry], redo: [] });
    }
  }, [state, boardId, commitHistory]);

  function restore(action: "undo" | "redo") {
    const currentHistory = historyRef.current;
    const entry = currentHistory[action].at(-1);
    if (!entry) return;
    replay.current = true;
    const currentBoardLayout = state.library.find((i) => i.id === boardId)?.layout;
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
    commitHistory({
      ...currentHistory,
      [action]: currentHistory[action].slice(0, -1),
      [other]: [...currentHistory[other], entry],
    });
  }

  return {
    restore,
    entries:history.undo,
    canUndo: !!history.undo.length,
    canRedo: !!history.redo.length,
    persistenceMessage: stored.message,
  };
}
