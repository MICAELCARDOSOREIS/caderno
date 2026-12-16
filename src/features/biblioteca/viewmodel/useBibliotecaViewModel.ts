"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import {
  boardUseCases as defaultBoardUseCases,
  libraryUseCases as defaultLibraryUseCases,
} from "../di/container";
import type { LibraryFileUsage, LibraryFilter } from "../model/libraryTypes";
import type { IBoardUseCases } from "../usecase/BoardUseCases";
import type { ILibraryUseCases } from "../usecase/LibraryUseCases";
import { buildReaderRoute, readerLabel } from "../usecase/libraryCatalog";

export function useReaderLinks() {
  const { state, updateLibraryItem } = useCaderno();
  const [channel] = useState(() => "leitura-" + crypto.randomUUID());

  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const connection = new BroadcastChannel(channel);
    connection.onmessage = ({ data }) => {
      const item = state.library.find((i) => i.id === data?.id && !i.trashed);
      if (!item) return;
      const page = data.page;
      if (
        data.bookmarks &&
        item.pages &&
        Array.isArray(data.bookmarks) &&
        data.bookmarks.every(
          (n: number) => Number.isInteger(n) && n > 0 && n <= item.pages!,
        )
      ) {
        updateLibraryItem(item.id, { bookmarks: data.bookmarks });
        connection.postMessage({ received: data.token });
        return;
      }
      const progress =
        item.pages && Number.isInteger(page) && page > 0 && page <= item.pages
          ? {
              page,
              reading: page === item.pages ? ("Concluído" as const) : ("Lendo" as const),
            }
          : {};
      updateLibraryItem(item.id, { accessed: Date.now(), ...progress });
    };
    return () => connection.close();
  }, [channel, state.library, updateLibraryItem]);

  return useCallback(
    (item: LibraryItem) => buildReaderRoute(item, channel),
    [channel],
  );
}

export function useBibliotecaViewModel(
  libraryUseCases: ILibraryUseCases = defaultLibraryUseCases,
  boardUseCases: IBoardUseCases = defaultBoardUseCases,
) {
  const {
    state,
    addLibraryItem,
    updateLibraryItem,
    deleteLibraryItem,
    emptyLibraryTrash,
  } = useCaderno();

  const [activeFilter, setActiveFilter] = useState<LibraryFilter>("Todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const [section, setSection] = useState("Ativos");
  const [collection, setCollection] = useState("");
  const [tag, setTag] = useState("");
  const [order, setOrder] = useState("Adicionados");
  const [boardId, setBoardId] = useState("");
  const [readingId, setReadingId] = useState<string | null>("");
  const [grid, setGrid] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [optionsId, setOptionsId] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [study, setStudy] = useState(false);
  const [undo, setUndo] = useState("");
  const [fileUsage, setFileUsage] = useState<LibraryFileUsage | null>(null);
  const [fileUsageError, setFileUsageError] = useState("");
  const [purgingTrash, setPurgingTrash] = useState(false);
  const [purgeMessage, setPurgeMessage] = useState("");

  const all = state.library;
  const readerUrl = useReaderLinks();

  const projection = useMemo(
    () =>
      libraryUseCases.projectCatalog({
        all,
        section,
        collection,
        tag,
        searchQuery,
        activeFilter,
        order,
      }),
    [libraryUseCases, all, section, collection, tag, searchQuery, activeFilter, order],
  );

  const options = all.find((item) => item.id === optionsId);
  const board = projection.roots.get(boardId);
  const readingItem =
    board &&
    projection.active.find(
      (item) =>
        item.id === readingId &&
        (item.id === board.id || item.boardId === board.id) &&
        !item.sticky &&
        !item.studio &&
        readerLabel(item),
    );
  const selectedItem = all.find((i) => i.id === selected && !i.trashed) ?? null;
  const trash = section === "Lixeira";
  const purgeableFileKey = projection.purgeableFileIds.join(",");

  useEffect(() => {
    if (!trash) return;
    if (!state.user.authenticated) {
      setFileUsage(null);
      setFileUsageError("Entre na conta para consultar a cota dos anexos.");
      return;
    }
    const controller = new AbortController();
    setFileUsageError("");
    libraryUseCases
      .getFileUsage(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setFileUsage(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFileUsageError("Não foi possível consultar a cota dos anexos.");
        }
      });
    return () => controller.abort();
  }, [libraryUseCases, purgeableFileKey, state.user.authenticated, state.user.email, trash]);

  useEffect(() => {
    function syncLocation() {
      const params = new URLSearchParams(location.search);
      setBoardId(params.get("quadro") || "");
      setReadingId(params.get("ler") || "");
      setSelected(params.get("item") || "");
      setOptionsId("");
      setAddModalOpen(false);
    }
    syncLocation();
    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, []);

  async function emptyTrash() {
    if (!projection.purgeableItems.length || purgingTrash) return;
    if (projection.purgeableFileIds.length && !state.user.authenticated) {
      setPurgeMessage("Entre na conta para excluir permanentemente os anexos.");
      return;
    }

    setPurgingTrash(true);
    setPurgeMessage("");
    try {
      const boardIds = projection.purgeableItems
        .filter((item) => !item.boardId)
        .map((item) => item.id);
      for (const id of boardIds) {
        let removed = false;
        try {
          removed = boardUseCases.removeBoardHistory(
            window.localStorage,
            boardUseCases.boardHistoryStorageKey(state.user.email, id),
          );
        } catch {
          removed = false;
        }
        if (!removed) {
          throw new Error(
            "Não foi possível limpar o histórico local de um quadro. A lixeira não foi esvaziada.",
          );
        }
      }
      await emptyLibraryTrash();
      setUndo("");
      setPurgeMessage("Lixeira esvaziada. Os quadros e itens vinculados foram removidos.");
      setFileUsage(null);
    } catch (error) {
      setPurgeMessage(
        error instanceof Error ? error.message : "Não foi possível esvaziar a lixeira.",
      );
    } finally {
      setPurgingTrash(false);
    }
  }

  function openItem(id: string) {
    setSelected(id);
    updateLibraryItem(id, { accessed: Date.now() });
  }

  function navigateBoard(id: string, reading = "", replace = false) {
    const params = new URLSearchParams();
    if (id) params.set("quadro", id);
    if (reading) params.set("ler", reading);
    const url = id ? "/biblioteca?" + params : "/biblioteca";
    if (replace) window.history.replaceState(null, "", url);
    else
      window.history.pushState(
        reading && boardId === id ? { fromLibraryBoard: true } : null,
        "",
        url,
      );
    setBoardId(id);
    setReadingId(reading);
    if (reading || (id && !replace)) {
      updateLibraryItem(reading || id, { accessed: Date.now() });
    }
    document.querySelector("main")?.scrollIntoView?.();
  }

  function resetFilters() {
    setSection("Ativos");
    setCollection("");
    setTag("");
    setActiveFilter("Todos");
    setSearchQuery("");
    setChecked([]);
    setSelecting(false);
    setOrder("Adicionados");
  }

  function createBoard(title: string) {
    if (!title.trim()) return;
    resetFilters();
    const id = addLibraryItem({ title: title.trim(), type: "Documento", subtitle: "", isBoard: true });
    navigateBoard(id);
  }

  function duplicateItem(item: LibraryItem) {
    const children = projection.children.get(item.id) ?? [];
    const copyTitle = ("Cópia de " + item.title).slice(0, 180);
    const id = addLibraryItem({
      ...item, title: copyTitle, favorite: false, pinned: false, archived: false,
      accessed: undefined, layout: item.layout && { ...item.layout, linkMeta: undefined },
    });
    const ids = new Map([[item.id, id]]);
    for (const child of children) {
      ids.set(child.id, addLibraryItem({ ...child, boardId: id, accessed: undefined }));
    }
    for (const source of [item, ...children]) {
      if (source.related?.length) {
        updateLibraryItem(ids.get(source.id)!, { related: source.related.map(ref => ids.get(ref) ?? ref) });
      }
    }
    setOptionsId("");
    resetFilters();
  }

  function addItem(input: Omit<LibraryItem, "id" | "addedLabel">) {
    if (!board) resetFilters();
    addLibraryItem({ ...input, boardId: board?.id });
  }

  function toggleFavorite(item: LibraryItem) {
    updateLibraryItem(item.id, { favorite: !item.favorite });
  }

  function restoreFromTrash(id: string) {
    updateLibraryItem(id, { trashed: false });
    setUndo("");
  }

  function togglePin(item: LibraryItem) {
    updateLibraryItem(item.id, { pinned: !item.pinned });
    setOptionsId("");
  }

  function toggleArchive(item: LibraryItem) {
    if (item.id === board?.id) navigateBoard("");
    updateLibraryItem(item.id, { archived: !item.archived });
    setOptionsId("");
  }

  function moveToTrash(item: LibraryItem) {
    if (item.id === board?.id) navigateBoard("");
    deleteLibraryItem(item.id);
    setUndo(item.id);
    setOptionsId("");
  }

  const sources = projection.filteredItems.filter((i) => checked.includes(i.id));
  const filterLabels = [
    section !== "Ativos" && section,
    collection,
    tag && "#" + tag,
  ].filter(Boolean);
  const clear =
    section === "Ativos" &&
    !collection &&
    !tag &&
    !searchQuery &&
    activeFilter === "Todos";
  const itemsCountLabel =
    projection.filteredItems.length === 1
      ? "1 item"
      : `${projection.filteredItems.length} itens`;

  return [
    {
      all,
      activeFilter,
      searchQuery,
      addModalOpen,
      selected,
      section,
      collection,
      tag,
      order,
      boardId,
      readingId,
      grid,
      checked,
      optionsId,
      filtersOpen,
      selecting,
      study,
      undo,
      fileUsage,
      fileUsageError,
      purgingTrash,
      purgeMessage,
      options,
      board,
      readingItem,
      selectedItem,
      trash,
      sources,
      filterLabels,
      clear,
      itemsCountLabel,
      ...projection,
    },
    {
      readerUrl,
      setActiveFilter: (filter: LibraryFilter) => {
        setActiveFilter(filter);
        setChecked([]);
      },
      setSearchQuery: (q: string) => {
        setSearchQuery(q);
        setChecked([]);
      },
      setAddModalOpen,
      setSelected,
      setSection: (nextSection: string) => {
        setChecked([]);
        setSelecting(false);
        setSection(nextSection);
      },
      setCollection,
      setTag,
      setOrder,
      setReadingId,
      setGrid,
      setChecked,
      setOptionsId,
      setFiltersOpen,
      setSelecting,
      setStudy,
      setUndo,
      emptyTrash,
      openItem,
      navigateBoard,
      resetFilters,
      createBoard,
      duplicateItem,
      addItem,
      toggleFavorite,
      restoreFromTrash,
      togglePin,
      toggleArchive,
      moveToTrash,
      updateLibraryItem,
    },
  ] as const;
}
