"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { getTodayISO } from "@/shared/lib/date";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { diaryUseCases as defaultDiaryUseCases } from "../di/container";
import {
  DIARY_SCALES,
  FIRST_SHEET_INDEX,
  SCALE_STORAGE_KEY,
  type DiaryDeepLink,
  type DiaryEntry,
  type DiaryJournalMode,
  type DiaryScale,
  type DiaryVolumeSummary,
  type Journal,
  type Sheet,
  type Sticker,
} from "../model/diaryTypes";
import type { IDiaryUseCases } from "../usecase/IDiaryUseCases";

export interface DiarioViewModelState {
  active: string;
  volumeKey: string;
  today: string;
  date: string;
  page: number;
  backCover: number;
  writing: boolean;
  flap: boolean;
  trayOpen: boolean;
  search: string;
  scale: DiaryScale;
  canShrink: boolean;
  canGrow: boolean;
  journals: Journal[];
  selectedJournal: Journal | undefined;
  atJournalLimit: boolean;
  hasEntries: boolean;
  diary: Record<string, DiaryEntry>;
  pages: Sheet[];
  coverStickers: Sticker[] | undefined;
  summary: DiaryVolumeSummary;
  formattedDate: string;
  weekdayLabel: string;
  monthYearLabel: string;
  initialDate?: string;
  initialSheet: number;
  error: string | null;
}

export interface DiarioViewModelActions {
  selectVolume: (id: string) => void;
  setDate: (date: string) => void;
  setPage: (page: number) => void;
  turn: (next: number, limit?: number) => void;
  writeDate: (key: string, sheetIndex?: number) => void;
  setFlap: (open: boolean) => void;
  setTrayOpen: (open: boolean) => void;
  setSearch: (term: string) => void;
  shrinkScale: () => void;
  growScale: () => void;
  resetScale: () => void;
  isDuplicateJournalName: (name: string, mode: DiaryJournalMode) => boolean;
  createJournal: (name: string) => string | null;
  renameJournal: (journalId: string, name: string) => boolean;
  removeJournal: (journalId: string) => void;
  buildExportMarkdownPayload: () => { filename: string; content: string } | null;
  saveCoverStickers: (stickers?: Sticker[]) => void;
  insertWeeklyReview: () => void;
  formatCivilDate: (key: string) => string;
  clearError: () => void;
}

function readSavedScale(useCases: IDiaryUseCases): DiaryScale {
  if (typeof window === "undefined") return 1;
  try {
    return useCases.parseSavedScale(window.localStorage.getItem(SCALE_STORAGE_KEY));
  } catch {
    return 1;
  }
}

function getDomainErrorMessage(err: unknown, fallback: string): string {
  return err instanceof DomainError ? err.message : fallback;
}

/**
 * ViewModel principal da feature Diário.
 * Gerencia volume ativo, navegação por páginas, escala visual, mural anual, busca e estante.
 */
export function useDiarioViewModel(
  useCases: IDiaryUseCases = defaultDiaryUseCases,
): [DiarioViewModelState, DiarioViewModelActions] {
  const { state, updateJournals, deleteJournal, writeDiary, writeCoverStickers } = useCaderno();

  const [active, setActive] = useState("principal");
  const [deepLink, setDeepLink] = useState<DiaryDeepLink | null>(null);
  const [scale, setScale] = useState<DiaryScale>(1);
  const [error, setError] = useState<string | null>(null);
  const appliedDeepLink = useRef(false);

  const today = getTodayISO();
  const journals = useMemo(() => state.journals ?? [], [state.journals]);

  useEffect(() => {
    setScale(readSavedScale(useCases));
  }, [useCases]);

  const updateScale = useCallback((next: DiaryScale) => {
    setScale(next);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(SCALE_STORAGE_KEY, String(next));
    } catch {
      // Armazenamento indisponível
    }
  }, []);

  useEffect(() => {
    if (appliedDeepLink.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const resolution = useCases.resolveDeepLink({
      paramJournal: params.get("diario"),
      paramDate: params.get("data"),
      paramSheet: params.get("folha"),
      journals,
      today,
    });
    if (!resolution.ready) return;

    if (resolution.journalId) {
      setActive(resolution.journalId);
    }
    if (resolution.deepLink) {
      setDeepLink(resolution.deepLink);
    }
    appliedDeepLink.current = true;
    if (params.get("diario") || params.get("data")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [journals, today, useCases]);

  const selectedJournal = useMemo(
    () => journals.find((item) => item.id === active),
    [journals, active],
  );

  const diary = useMemo(
    () => selectedJournal?.entries ?? (active === "principal" ? (state.diary ?? {}) : {}),
    [selectedJournal, active, state.diary],
  );

  const [date, setDate] = useState(deepLink?.date || today);
  const pages = useMemo(() => useCases.getSheets(diary[date]), [useCases, diary, date]);
  const backCover = FIRST_SHEET_INDEX + pages.length;

  const [position, setPosition] = useState(() =>
    deepLink?.date
      ? Math.min(FIRST_SHEET_INDEX + (deepLink.sheet ?? 0), backCover - 1)
      : 0,
  );
  const page = Math.min(position, backCover);
  const writing = page >= FIRST_SHEET_INDEX && page < backCover;

  const [flap, setFlap] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [search, setSearch] = useState("");
  const pendingTurn = useRef<number | undefined>(undefined);

  useEffect(() => () => clearTimeout(pendingTurn.current), []);

  // Sincroniza data/página quando um deep link é resolvido após a carga inicial.
  const lastAppliedDeepLinkRef = useRef<DiaryDeepLink | null>(null);
  useEffect(() => {
    if (!deepLink || lastAppliedDeepLinkRef.current === deepLink) return;
    lastAppliedDeepLinkRef.current = deepLink;
    const targetPages = useCases.getSheets(diary[deepLink.date]);
    const targetBackCover = FIRST_SHEET_INDEX + targetPages.length;
    setDate(deepLink.date);
    setPosition(Math.min(FIRST_SHEET_INDEX + deepLink.sheet, targetBackCover - 1));
    setFlap(false);
  }, [deepLink, diary, useCases]);

  const selectVolume = useCallback(
    (id: string) => {
      appliedDeepLink.current = true;
      clearTimeout(pendingTurn.current);
      setDeepLink(null);
      setActive(id);
      setDate(today);
      setPosition(0);
      setFlap(false);
      setTrayOpen(false);
      setSearch("");
      setError(null);
    },
    [today],
  );

  const turn = useCallback(
    (next: number, limit = backCover) => {
      clearTimeout(pendingTurn.current);
      setFlap(false);
      const target = useCases.clampPageIndex(next, limit);
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (flap && !reduced) {
        pendingTurn.current = window.setTimeout(() => setPosition(target), 680);
      } else {
        setPosition(target);
      }
    },
    [flap, backCover, useCases],
  );

  const writeDate = useCallback(
    (key: string, sheetIndex = 0) => {
      setDate(key);
      turn(FIRST_SHEET_INDEX + sheetIndex, FIRST_SHEET_INDEX + useCases.getSheets(diary[key]).length);
    },
    [diary, turn, useCases],
  );

  const shrinkScale = useCallback(() => {
    updateScale(useCases.getNextScale(scale, "shrink"));
  }, [scale, updateScale, useCases]);

  const growScale = useCallback(() => {
    updateScale(useCases.getNextScale(scale, "grow"));
  }, [scale, updateScale, useCases]);

  const resetScale = useCallback(() => {
    updateScale(useCases.getNextScale(scale, "reset"));
  }, [scale, updateScale, useCases]);

  const isDuplicateJournalName = useCallback(
    (name: string, mode: DiaryJournalMode) =>
      useCases.isDuplicateJournalName(name, journals, active, mode),
    [useCases, journals, active],
  );

  const createJournal = useCallback(
    (name: string): string | null => {
      try {
        setError(null);
        useCases.assertCanCreateJournal(journals);
        const title = useCases.validateJournalName(name, journals, active, "new");
        const id = crypto.randomUUID();
        updateJournals((list) => [...list, { id, name: title, entries: {} }]);
        selectVolume(id);
        return id;
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível criar o diário."));
        return null;
      }
    },
    [useCases, journals, active, updateJournals, selectVolume],
  );

  const renameJournal = useCallback(
    (journalId: string, name: string): boolean => {
      try {
        setError(null);
        const title = useCases.validateJournalName(name, journals, journalId, "rename");
        updateJournals((list) =>
          list.map((item) => (item.id === journalId ? { ...item, name: title } : item)),
        );
        return true;
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível renomear o diário."));
        return false;
      }
    },
    [useCases, journals, updateJournals],
  );

  const removeJournal = useCallback(
    (journalId: string) => {
      try {
        setError(null);
        deleteJournal(journalId);
        selectVolume("principal");
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível excluir o diário."));
      }
    },
    [deleteJournal, selectVolume],
  );

  const summary = useMemo(
    () =>
      useCases.buildVolumeSummary({
        diary,
        today,
        search,
        userName: state.user.name,
        volumeName: selectedJournal?.name,
      }),
    [useCases, diary, today, search, state.user.name, selectedJournal?.name],
  );

  const hasEntries = summary.writtenDates.length > 0;

  const buildExportMarkdownPayload = useCallback(() => {
    if (!hasEntries) return null;
    const content = useCases.buildDiaryMarkdown(summary.volumeTitle, diary);
    const filename = `${useCases.slugifyVolume(summary.volumeTitle)}-${today}.md`;
    return { filename, content };
  }, [hasEntries, useCases, summary.volumeTitle, diary, today]);

  const saveCoverStickers = useCallback(
    (stickers?: Sticker[]) => {
      try {
        setError(null);
        const validated = useCases.validateCoverStickers(stickers);
        writeCoverStickers(active, validated);
      } catch (err) {
        setError(getDomainErrorMessage(err, "Não foi possível atualizar as figurinhas da capa."));
      }
    },
    [useCases, writeCoverStickers, active],
  );

  const formatCivilDate = useCallback(
    (key: string) => useCases.formatCivilDate(key),
    [useCases],
  );

  const insertWeeklyReview = useCallback(() => {
    const reviewText = useCases.buildWeeklyReviewSummary({
      todayISO: today,
      tasks: state.tasks,
      habits: state.habits,
      goals: state.goals,
      focusSessions: state.focus.sessions ?? [],
    });
    const existing = useCases.getSheets(diary[today]);
    const hasOnlyEmptyFirst =
      existing.length === 1 && !existing[0].title.trim() && !existing[0].text.trim();
    const targetSheet: Sheet = {
      title: `Revisão semanal (${useCases.formatCivilDate(today)})`,
      text: reviewText,
    };
    let nextPages: Sheet[];
    let targetIndex: number;
    if (hasOnlyEmptyFirst) {
      nextPages = [targetSheet];
      targetIndex = 0;
    } else if (existing.length <= 5) {
      nextPages = [...existing, targetSheet];
      targetIndex = nextPages.length - 1;
    } else {
      targetIndex = existing.length - 1;
      const last = existing[targetIndex];
      const merged: Sheet = {
        ...last,
        text: [last.text.trim(), `--- ${targetSheet.title} ---\n${reviewText}`]
          .filter(Boolean)
          .join("\n\n"),
      };
      nextPages = existing.map((sheet, idx) => (idx === targetIndex ? merged : sheet));
    }
    const entryToPersist = useCases.buildPersistedEntry(
      nextPages,
      targetIndex,
      nextPages[targetIndex],
    );
    writeDiary(active, today, entryToPersist);
    writeDate(today, targetIndex);
  }, [
    active,
    diary,
    state.focus.sessions,
    state.goals,
    state.habits,
    state.tasks,
    today,
    useCases,
    writeDate,
    writeDiary,
  ]);

  const clearError = useCallback(() => setError(null), []);

  const scaleIndex = DIARY_SCALES.indexOf(scale);
  const safeScaleIndex = scaleIndex === -1 ? 2 : scaleIndex;
  const coverStickers = active === "principal" ? state.coverStickers : selectedJournal?.coverStickers;
  const atJournalLimit = !useCases.canCreateJournal(journals);
  const volumeKey = `${active}:${deepLink?.date ?? ""}:${deepLink?.sheet ?? ""}`;

  return [
    {
      active,
      volumeKey,
      today,
      date,
      page,
      backCover,
      writing,
      flap,
      trayOpen,
      search,
      scale,
      canShrink: safeScaleIndex > 0,
      canGrow: safeScaleIndex < DIARY_SCALES.length - 1,
      journals,
      selectedJournal,
      atJournalLimit,
      hasEntries,
      diary,
      pages,
      coverStickers,
      summary,
      formattedDate: useCases.formatCivilDate(date),
      weekdayLabel: useCases.formatWeekday(date),
      monthYearLabel: useCases.formatMonthYear(date),
      initialDate: deepLink?.date,
      initialSheet: deepLink?.sheet ?? 0,
      error,
    },
    {
      selectVolume,
      setDate,
      setPage: setPosition,
      turn,
      writeDate,
      setFlap,
      setTrayOpen,
      setSearch,
      shrinkScale,
      growScale,
      resetScale,
      isDuplicateJournalName,
      createJournal,
      renameJournal,
      removeJournal,
      buildExportMarkdownPayload,
      saveCoverStickers,
      insertWeeklyReview,
      formatCivilDate,
      clearError,
    },
  ];
}
