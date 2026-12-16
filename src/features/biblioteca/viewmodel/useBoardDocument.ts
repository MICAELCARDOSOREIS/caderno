"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { BoardDocument, LibraryItem } from "@/shared/types/domain";

export function useBoardDocument(board: LibraryItem) {
  const { updateLibraryItem, syncStatus } = useCaderno();
  const [draft, setDraft] = useState<BoardDocument>();
  const pending = useRef<BoardDocument | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);

  const commit = useCallback(() => {
    window.clearTimeout(timer.current);
    if (!pending.current) return;
    updateLibraryItem(board.id, { boardDocument: pending.current });
    pending.current = undefined;
  }, [board.id, updateLibraryItem]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (pending.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      commit();
    };
  }, [commit]);

  const doc = draft ?? board.boardDocument;
  function flush() {
    commit();
    setDraft(undefined);
  }

  function change(next: BoardDocument) {
    setDraft(next);
    pending.current = {
      ...next,
      title: next.title.trim() || board.boardDocument?.title || "Sem título",
    };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(commit, 500);
  }

  function create() {
    updateLibraryItem(board.id, {
      boardDocument: { title: "Sem título", pages: [""], width: 520, y: 24 },
    });
  }

  const status = syncStatus === "error" ? "Falha ao salvar"
    : syncStatus === "saving" ? "Salvando…"
    : syncStatus === "saved" ? "Salvo" : "";

  return { doc, change, create, flush, status };
}
