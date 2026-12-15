"use client";

import { useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { useFocusTimer } from "@/shared/lib/focus-clock";
import { getTodayISO } from "@/shared/lib/date";
import { connections, records } from "@/shared/lib/knowledge";
import type { LibraryItem } from "@/shared/types/domain";
import { libraryUseCases as defaultLibraryUseCases } from "../di/container";
import type { ILibraryUseCases } from "../usecase/LibraryUseCases";
import { blocksOf, grade, parseCards, readerLabel, type ReviewDifficulty } from "../usecase/libraryCatalog";

export function useReviewsViewModel(
  libraryUseCases: ILibraryUseCases = defaultLibraryUseCases,
) {
  const { state, updateLibraryItem } = useCaderno();
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const today = getTodayISO();

  const queue = state.library
    .flatMap((item) =>
      item.archived || item.trashed
        ? []
        : (item.reviews ?? []).map((card) => ({ card, item })),
    )
    .sort((a, b) => a.card.due.localeCompare(b.card.due));

  const pending = queue.filter(({ card }) => card.due <= today);
  const head = queue[0];

  function reset() {
    setAnswer("");
    setRevealed(false);
  }

  function rate(correct: boolean) {
    rateDifficulty(correct ? "good" : "hard");
  }

  function rateDifficulty(rating: ReviewDifficulty) {
    if (!head) return;
    const { item, card } = head;
    updateLibraryItem(item.id, {
      reviews: item.reviews?.map((c) =>
        c.id === card.id ? libraryUseCases.gradeReviewByDifficulty(c, rating, today) : c,
      ),
    });
    setReviewedCount((prev) => prev + 1);
    reset();
  }

  function saveCardsForItem(item: LibraryItem, text: string) {
    const existing = state.library.find((entry) => entry.id === item.id)?.reviews ?? [];
    const seen = new Set(existing.map((c) => c.question));
    const parsed = parseCards(text);
    const cards = parsed.filter((c) => {
      if (seen.has(c.question)) return false;
      seen.add(c.question);
      return true;
    });
    if (!cards.length) return;
    const reviews = cards.map((c) => ({
      ...c,
      id: crypto.randomUUID(),
      step: 0,
      due: getTodayISO(),
    }));
    updateLibraryItem(item.id, { reviews: [...existing, ...reviews] });
  }

  function countNewCards(item: LibraryItem, text: string) {
    const existing = state.library.find((entry) => entry.id === item.id)?.reviews ?? [];
    const seen = new Set(existing.map((c) => c.question));
    const parsed = parseCards(text);
    const fresh = parsed.filter((c) => {
      if (seen.has(c.question)) return false;
      seen.add(c.question);
      return true;
    });
    return { totalParsed: parsed.length, freshCount: fresh.length };
  }

  return {
    open,
    setOpen,
    answer,
    setAnswer,
    revealed,
    setRevealed,
    queue,
    pending,
    head,
    reviewedCount,
    reset,
    rate,
    rateDifficulty,
    saveCardsForItem,
    countNewCards,
    grade,
  };
}

export function useOrganizeViewModel(item: LibraryItem, draft: string) {
  const { state, updateLibraryItem } = useCaderno();
  const [open, setOpen] = useState(false);
  const [folder, setFolder] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<string[]>([]);
  const [moved, setMoved] = useState(false);
  const [drag, setDrag] = useState<number>();

  const others = state.library.filter((i) => i.id !== item.id && readerLabel(i));
  const incoming = others.filter((i) => i.related?.includes(item.id));
  const folderNames = Array.from(
    new Set(state.library.map((i) => i.collection).filter(Boolean)),
  );

  function openModal() {
    setFolder(item.collection ?? "");
    setLinks(item.related ?? []);
    setBlocks(blocksOf(draft));
    setMoved(false);
    setOpen(true);
  }

  function moveBlock(from: number, to: number) {
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= blocks.length ||
      to >= blocks.length
    ) {
      return;
    }
    const next = [...blocks];
    next.splice(to, 0, ...next.splice(from, 1));
    setMoved(true);
    setBlocks(next);
  }

  function applyOrganization(onDraftChange: (next: string) => void) {
    const collection = folder
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean)
      .join("/");
    updateLibraryItem(item.id, { collection, related: links });
    if (moved) onDraftChange(blocks.join("\n\n"));
    setOpen(false);
  }

  return {
    open,
    setOpen,
    folder,
    setFolder,
    links,
    setLinks,
    blocks,
    drag,
    setDrag,
    others,
    incoming,
    folderNames,
    openModal,
    moveBlock,
    applyOrganization,
  };
}

export function useReaderHistoryViewModel(item: LibraryItem) {
  const { state, updateLibraryItem, refreshBookmark } = useCaderno();
  return { state, updateLibraryItem, refreshBookmark, item };
}

export function useReadingViewModel(item: LibraryItem) {
  const {
    state,
    updateLibraryItem,
    addTask,
    addIdea,
    addHabit,
    toggleHabit,
    incrementGoal,
    updateFocusPriority,
  } = useCaderno();
  const clock = useFocusTimer();

  return {
    state,
    clock,
    updateLibraryItem,
    addTask,
    addIdea,
    addHabit,
    toggleHabit,
    incrementGoal,
    updateFocusPriority,
    item,
  };
}

export function useKnowledgeViewModel() {
  const { state, toggleLink } = useCaderno();
  const nodes = useMemo(() => records(state), [state]);
  const [key, setKey] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const center = nodes.find((n) => n.key === key) || nodes[0];
  const matchesList = center
    ? connections(nodes, state.links, center).filter((l) =>
        (l.node.kind + " " + l.node.name).toLowerCase().includes(query.toLowerCase()),
      )
    : [];

  function choose(nextKey: string) {
    setKey(nextKey);
    setQuery("");
    setPage(0);
  }

  return {
    nodes,
    center,
    query,
    setQuery: (q: string) => {
      setQuery(q);
      setPage(0);
    },
    page,
    setPage,
    matchesList,
    choose,
    toggleLink,
  };
}
