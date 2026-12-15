"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { diaryUseCases as defaultDiaryUseCases } from "../di/container";
import {
  EMPTY_SHEET,
  type Art,
  type DiaryEntry,
  type ImageArt,
  type Sheet,
  type Sticker,
  type StickerPlacementMetrics,
  type StickerPositionPatch,
} from "../model/diaryTypes";
import type { IDiaryUseCases } from "../usecase/IDiaryUseCases";
import { MAX_EXTRA_SHEETS_PER_DAY, MAX_STICKERS_PER_SHEET } from "@/shared/types/diary";

export interface DiaryStickersSurface {
  sheet: Sheet;
  onChange: (sheet: Sheet) => void;
}

export interface UseDiaryStickersViewModelParams {
  journalId: string;
  date: string;
  entry?: DiaryEntry;
  index: number;
  select: (i: number) => void;
  surface?: DiaryStickersSurface;
  autoLoadInTest?: boolean;
}

export interface DiaryStickersViewModelState {
  pages: Sheet[];
  draft: Sheet;
  original: Sheet;
  dirty: boolean;
  wordCount: number;
  stickers: Sticker[];
  stickersFull: boolean;
  sheetsFull: boolean;
  trayOpen: boolean;
  activeStickerIndex: number;
  chosenSticker: Sticker | undefined;
  savedGallery: ImageArt[];
  galleryLoaded: boolean;
  loadingGallery: boolean;
  generatedArt: Art[];
  syncStatus: string;
  error: string | null;
}

export interface DiaryStickersViewModelActions {
  setTrayOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  setActiveStickerIndex: (index: number) => void;
  updateTitle: (title: string) => void;
  updateText: (text: string) => void;
  saveNow: (force?: boolean) => void;
  goToSheet: (targetIndex: number) => void;
  removeSheet: () => void;
  addSticker: (art: Art, metrics?: StickerPlacementMetrics) => void;
  updateSticker: (
    stickerIndex: number,
    patch: StickerPositionPatch,
    metrics?: StickerPlacementMetrics,
  ) => void;
  removeSticker: (stickerIndex: number) => void;
  loadGallery: () => Promise<void>;
  removeStickerFromGallery: (art: ImageArt) => Promise<boolean>;
  countStickerUsage: (stickerId: string) => number;
  clearError: () => void;
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel do editor de folha pautada e camada de figurinhas do Diário.
 * Gerencia rascunho, salvamento com debounce, navegação entre folhas e galeria de figurinhas.
 */
export function useDiaryStickersViewModel(
  params: UseDiaryStickersViewModelParams,
  useCases: IDiaryUseCases = defaultDiaryUseCases,
): [DiaryStickersViewModelState, DiaryStickersViewModelActions] {
  const { journalId, date, entry, index, select, surface, autoLoadInTest = false } = params;
  const { state, writeDiary, deleteDiarySheet, syncStatus } = useCaderno();

  const isSurface = Boolean(surface);
  const pages = useMemo(() => useCases.getSheets(entry), [useCases, entry]);
  const original = isSurface ? (surface?.sheet ?? EMPTY_SHEET) : (pages[index] ?? EMPTY_SHEET);

  const [draft, setDraft] = useState<Sheet>(original);
  const [trayOpen, setTrayOpen] = useState(false);
  const [activeStickerIndex, setActiveStickerIndex] = useState(-1);
  const [savedGallery, setSavedGallery] = useState<ImageArt[]>([]);
  const [galleryLoaded, setGalleryLoaded] = useState(false);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const lastOriginalRef = useRef<Sheet>(original);
  const skipUnmountFlushRef = useRef(false);

  const stickers = draft.stickers ?? [];
  const stickersFull = stickers.length >= MAX_STICKERS_PER_SHEET;
  const sheetsFull = pages.length > MAX_EXTRA_SHEETS_PER_DAY;
  const dirty = !useCases.sameSheet(draft, original);
  const wordCount = useCases.countWords(draft.text);

  // Sincroniza rascunho se o estado externo mudar (ex.: Desfazer exclusão ou Reverter erro de sincronização).
  useEffect(() => {
    const prevOriginal = lastOriginalRef.current;
    if (useCases.sameSheet(original, prevOriginal)) return;
    lastOriginalRef.current = original;
    setDraft((curr) => (useCases.sameSheet(curr, prevOriginal) ? original : curr));
  }, [original, useCases]);

  const latestRef = useRef({ dirty, draft, entry, journalId, date, index, writeDiary });
  latestRef.current = { dirty, draft, entry, journalId, date, index, writeDiary };

  // Garante flush de edições pendentes ao trocar de folha, data, diário ou rota antes dos 900 ms.
  useEffect(() => {
    return () => {
      if (isSurface || skipUnmountFlushRef.current) return;
      const cur = latestRef.current;
      if (!cur.dirty) return;
      try {
        const persisted = useCases.buildPersistedEntry(
          useCases.getSheets(cur.entry),
          cur.index,
          cur.draft,
        );
        cur.writeDiary(cur.journalId, cur.date, persisted);
      } catch {
        // Ignora erro de validação no flush de desmontagem.
      }
    };
  }, [isSurface, useCases]);

  const updateDraft = useCallback(
    (next: Sheet | ((prev: Sheet) => Sheet)) => {
      skipUnmountFlushRef.current = false;
      if (isSurface) {
        setDraft((prev) => {
          const resolved = typeof next === "function" ? next(prev) : next;
          surface?.onChange(resolved);
          return resolved;
        });
      } else {
        setDraft(next);
      }
    },
    [isSurface, surface],
  );

  const persistCurrentDraft = useCallback(
    (force = false) => {
      if (isSurface) return;
      if (!force && !dirty) return;
      try {
        setError(null);
        skipUnmountFlushRef.current = true;
        const nextEntry = useCases.buildPersistedEntry(pages, index, draft);
        writeDiary(journalId, date, nextEntry);
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível salvar a folha."));
      }
    },
    [isSurface, dirty, useCases, pages, index, draft, writeDiary, journalId, date],
  );

  useEffect(() => {
    if (isSurface || !dirty) return;
    const timer = window.setTimeout(() => {
      try {
        skipUnmountFlushRef.current = true;
        const nextEntry = useCases.buildPersistedEntry(useCases.getSheets(entry), index, draft);
        writeDiary(journalId, date, nextEntry);
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível salvar a folha."));
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [dirty, entry, draft, journalId, date, index, writeDiary, isSurface, useCases]);

  const updateTitle = useCallback(
    (title: string) => {
      updateDraft((prev) => ({ ...prev, title }));
    },
    [updateDraft],
  );

  const updateText = useCallback(
    (text: string) => {
      updateDraft((prev) => ({ ...prev, text }));
    },
    [updateDraft],
  );

  const goToSheet = useCallback(
    (targetIndex: number) => {
      try {
        setError(null);
        const nav = useCases.prepareSheetNavigation(pages, index, draft, targetIndex, entry);
        skipUnmountFlushRef.current = true;
        if (nav.entryToPersist) {
          writeDiary(journalId, date, nav.entryToPersist);
        }
        select(nav.nextIndex);
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível abrir a folha."));
      }
    },
    [useCases, pages, index, draft, entry, writeDiary, journalId, date, select],
  );

  const removeSheet = useCallback(() => {
    try {
      setError(null);
      skipUnmountFlushRef.current = true;
      const { nextIndex, nextSheet } = useCases.computeSheetRemoval(pages, index);
      deleteDiarySheet(journalId, date, index);
      lastOriginalRef.current = nextSheet;
      setDraft(nextSheet);
      setActiveStickerIndex(-1);
      select(nextIndex);
    } catch (err) {
      setError(getDomainErrorMessage(err, "Não foi possível excluir a folha."));
    }
  }, [useCases, pages, index, deleteDiarySheet, journalId, date, select]);

  const addSticker = useCallback(
    (art: Art, metrics?: StickerPlacementMetrics) => {
      try {
        setError(null);
        updateDraft((prev) => ({
          ...prev,
          stickers: useCases.addStickerToSheet(prev.stickers ?? [], art, metrics),
        }));
        setActiveStickerIndex(-1);
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível colar a figurinha."));
      }
    },
    [useCases, updateDraft],
  );

  const updateSticker = useCallback(
    (
      stickerIndex: number,
      patch: StickerPositionPatch,
      metrics?: StickerPlacementMetrics,
    ) => {
      updateDraft((prev) => ({
        ...prev,
        stickers: useCases.updateStickerInSheet(
          prev.stickers ?? [],
          stickerIndex,
          patch,
          metrics,
        ),
      }));
    },
    [useCases, updateDraft],
  );

  const removeSticker = useCallback(
    (stickerIndex: number) => {
      updateDraft((prev) => ({
        ...prev,
        stickers: useCases.removeStickerFromSheet(prev.stickers ?? [], stickerIndex),
      }));
      setActiveStickerIndex(-1);
    },
    [useCases, updateDraft],
  );

  const loadGallery = useCallback(async () => {
    try {
      setLoadingGallery(true);
      setError(null);
      const list = await useCases.listSavedStickers();
      setSavedGallery(list);
      setGalleryLoaded(true);
    } catch (err) {
      setError(getDomainErrorMessage(err, "Não foi possível carregar as figurinhas."));
    } finally {
      setLoadingGallery(false);
    }
  }, [useCases]);

  useEffect(() => {
    if (!trayOpen) return;
    if (process.env.NODE_ENV === "test" && !autoLoadInTest) return;
    let cancelled = false;
    setLoadingGallery(true);
    useCases
      .listSavedStickers()
      .then((list) => {
        if (!cancelled) {
          setSavedGallery(list);
          setGalleryLoaded(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getDomainErrorMessage(err, "Não foi possível carregar as figurinhas."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingGallery(false);
      });
    return () => {
      cancelled = true;
    };
  }, [trayOpen, autoLoadInTest, useCases]);

  const removeStickerFromGallery = useCallback(
    async (art: ImageArt): Promise<boolean> => {
      try {
        setError(null);
        await useCases.deleteSavedSticker(art.id);
        setSavedGallery((prev) => prev.filter((item) => item.id !== art.id));
        setDeletedIds((prev) => (prev.includes(art.id) ? prev : [...prev, art.id]));
        return true;
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível remover a figurinha da galeria."));
        return false;
      }
    },
    [useCases],
  );

  const countStickerUsage = useCallback(
    (stickerId: string) => useCases.countStickerUsage(state.diary, state.journals, stickerId),
    [useCases, state.diary, state.journals],
  );

  const generatedArt = useMemo<Art[]>(() => {
    if (!trayOpen) return [];
    return useCases.collectAvailableGeneratedArt({
      savedGallery,
      galleryLoaded,
      deletedIds,
      conversations: state.conversations,
    });
  }, [trayOpen, useCases, savedGallery, galleryLoaded, deletedIds, state.conversations]);

  const clearError = useCallback(() => setError(null), []);

  return [
    {
      pages,
      draft,
      original,
      dirty,
      wordCount,
      stickers,
      stickersFull,
      sheetsFull,
      trayOpen,
      activeStickerIndex,
      chosenSticker: stickers[activeStickerIndex],
      savedGallery,
      galleryLoaded,
      loadingGallery,
      generatedArt,
      syncStatus,
      error,
    },
    {
      setTrayOpen,
      setActiveStickerIndex,
      updateTitle,
      updateText,
      saveNow: persistCurrentDraft,
      goToSheet,
      removeSheet,
      addSticker,
      updateSticker,
      removeSticker,
      loadGallery,
      removeStickerFromGallery,
      countStickerUsage,
      clearError,
    },
  ];
}
