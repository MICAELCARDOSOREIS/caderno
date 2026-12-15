import type {
  AgendaTask,
  FocusSessionRecord,
  GoalItem,
  HabitItem,
} from "@/shared/types/domain";
import { QuotaExceededError, ValidationError } from "@/shared/model/errors/DomainErrors";
import {
  MAX_EXTRA_SHEETS_PER_DAY,
  MAX_JOURNALS,
  MAX_STICKERS_PER_SHEET,
  combine,
  entryHasContent,
  isImageArt,
  isoDateSchema,
  sheetHasContent,
  sheets,
  sticker,
} from "@/shared/types/diary";
import {
  clampStickerPlacement,
  normalizeAngle as normalizeStickerAngle,
  pageLeft as computePageLeft,
  rotationFactor as computeRotationFactor,
} from "../model/diaryGeometry";
import {
  DIARY_PROMPTS,
  DIARY_SCALES,
  EMPTY_SHEET,
  WALL_MONTHS,
  type Art,
  type DiaryConversationArtSource,
  type DiaryDeepLinkResolution,
  type DiaryEntry,
  type DiaryJournalMode,
  type DiaryScale,
  type DiaryVolumeSummary,
  type ImageArt,
  type Journal,
  type Sheet,
  type SheetSearchMatch,
  type Sticker,
  type StickerPlacementMetrics,
  type StickerPositionPatch,
  type WallCell,
  type YearWall,
} from "../model/diaryTypes";
import type { IDiaryStickersDataSource } from "../model/IDiaryStickersDataSource";
import type { IDiaryUseCases } from "./IDiaryUseCases";

// Aritmética e formatação de datas civis YYYY-MM-DD sempre em UTC para evitar desvios por fuso horário.
const civilDate = (key: string) => new Date(`${key}T12:00:00Z`);
const mediumDateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" });
const weekdayFmt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });
const monthYearFmt = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const monthCodeFmt = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR");
}

/**
 * Gera slug seguro para nome de arquivo ao exportar um volume do diário em Markdown.
 */
export function slugifyVolume(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "meu-diario"
  );
}

/**
 * Serializa um volume do diário em Markdown, ordenando das datas mais recentes para as mais antigas.
 */
export function buildDiaryMarkdown(volumeTitle: string, entries: Record<string, DiaryEntry>): string {
  const dates = Object.keys(entries)
    .filter((key) => entryHasContent(entries[key]))
    .sort()
    .reverse();
  const lines = [`# ${volumeTitle}`, ""];
  for (const key of dates) {
    const pages = sheets(entries[key]).filter(sheetHasContent);
    if (!pages.length) continue;
    lines.push(`## ${key.split("-").reverse().join("/")}`, "");
    pages.forEach((page, index) => {
      if (pages.length > 1) lines.push(`### Folha ${index + 1}`, "");
      const hasTitle = Boolean(page.title.trim());
      const hasText = Boolean(page.text.trim());
      if (hasTitle) lines.push(`**${page.title.trim()}**`, "");
      if (hasText) lines.push(page.text.trim(), "");
      const stickerCount = page.stickers?.length ?? 0;
      if (!hasTitle && !hasText && stickerCount > 0) {
        lines.push(`*(${stickerCount} ${stickerCount === 1 ? "figurinha colada" : "figurinhas coladas"})*`, "");
      }
    });
  }
  return lines.join("\n").trimEnd() + "\n";
}

/**
 * Casos de uso da feature Diário (puro, sem React/Next/fetch).
 */
export class DiaryUseCases implements IDiaryUseCases {
  constructor(private readonly stickersDataSource: IDiaryStickersDataSource) {}

  async listSavedStickers(): Promise<ImageArt[]> {
    return this.stickersDataSource.listStickers();
  }

  async deleteSavedSticker(id: string): Promise<void> {
    if (!id || !id.trim()) {
      throw new ValidationError("Identificador da figurinha inválido.");
    }
    await this.stickersDataSource.deleteSticker(id.trim());
  }

  isDuplicateJournalName(
    name: string,
    journals: Journal[],
    activeJournalId: string,
    mode: DiaryJournalMode,
  ): boolean {
    const title = name.trim();
    if (!title) return false;
    return [
      "Meu diário",
      ...journals
        .filter((item) => mode !== "rename" || item.id !== activeJournalId)
        .map((item) => item.name),
    ].some((other) => other.localeCompare(title, "pt-BR", { sensitivity: "base" }) === 0);
  }

  validateJournalName(
    name: string,
    journals: Journal[],
    activeJournalId: string,
    mode: DiaryJournalMode,
  ): string {
    const title = name.trim();
    if (!title) {
      throw new ValidationError("Informe um nome para o diário.");
    }
    if (title.length > 36) {
      throw new ValidationError("O nome do diário pode ter no máximo 36 caracteres.");
    }
    if (this.isDuplicateJournalName(title, journals, activeJournalId, mode)) {
      throw new ValidationError("Já existe um diário com esse nome.");
    }
    return title;
  }

  canCreateJournal(journals: Journal[]): boolean {
    return journals.length < MAX_JOURNALS;
  }

  assertCanCreateJournal(journals: Journal[]): void {
    if (!this.canCreateJournal(journals)) {
      throw new QuotaExceededError(
        `Limite de ${MAX_JOURNALS} diários adicionais atingido.`,
      );
    }
  }

  slugifyVolume(value: string): string {
    return slugifyVolume(value);
  }

  buildDiaryMarkdown(volumeTitle: string, entries: Record<string, DiaryEntry>): string {
    return buildDiaryMarkdown(volumeTitle, entries);
  }

  getSheets(entry?: DiaryEntry): Sheet[] {
    return sheets(entry);
  }

  sameSheet(a: Sheet, b: Sheet): boolean {
    return a.title === b.title && a.text === b.text && a.stickers === b.stickers;
  }

  countWords(text: string): number {
    return text.match(/\S+/g)?.length ?? 0;
  }

  validateSheetDraft(draft: Sheet): Sheet {
    if (draft.title.length > 100) {
      throw new ValidationError("O título do dia pode ter no máximo 100 caracteres.");
    }
    if (draft.text.length > 30000) {
      throw new ValidationError("O texto da folha atingiu o limite de 30.000 caracteres.");
    }
    if ((draft.stickers?.length ?? 0) > MAX_STICKERS_PER_SHEET) {
      throw new QuotaExceededError(
        `Limite de ${MAX_STICKERS_PER_SHEET} figuras por folha atingido.`,
      );
    }
    return draft;
  }

  buildPersistedEntry(pages: Sheet[], index: number, draft: Sheet): DiaryEntry | null {
    const validated = this.validateSheetDraft(draft);
    const nextPages = pages.slice();
    nextPages[index] = validated;
    if (nextPages.length === 1 && !sheetHasContent(nextPages[0])) {
      return null;
    }
    return combine(nextPages);
  }

  prepareSheetNavigation(
    pages: Sheet[],
    index: number,
    draft: Sheet,
    targetIndex: number,
    persistedEntry?: DiaryEntry,
  ): {
    nextPages: Sheet[];
    entryToPersist?: DiaryEntry;
    nextIndex: number;
  } {
    if (targetIndex < 0 || targetIndex > pages.length) {
      throw new ValidationError("Folha de destino fora do intervalo permitido.");
    }
    const sheetsFull = pages.length > MAX_EXTRA_SHEETS_PER_DAY;
    if (targetIndex === pages.length && sheetsFull) {
      throw new QuotaExceededError("Limite de folhas por data atingido.");
    }

    const validated = this.validateSheetDraft(draft);
    const nextPages = pages.slice();
    nextPages[index] = validated;
    if (targetIndex === nextPages.length) {
      nextPages.push(EMPTY_SHEET);
    }

    const original = pages[index] ?? EMPTY_SHEET;
    const dirty = !this.sameSheet(validated, original);
    const shouldPersist = dirty || targetIndex >= sheets(persistedEntry).length;

    return {
      nextPages,
      entryToPersist: shouldPersist ? combine(nextPages) : undefined,
      nextIndex: targetIndex,
    };
  }

  computeSheetRemoval(
    pages: Sheet[],
    index: number,
  ): {
    nextIndex: number;
    nextSheet: Sheet;
  } {
    const remaining = pages.filter((_, i) => i !== index);
    const nextIndex = Math.max(0, index - 1);
    return {
      nextIndex,
      nextSheet: remaining[nextIndex] ?? EMPTY_SHEET,
    };
  }

  validateCoverStickers(stickers?: Sticker[]): Sticker[] | undefined {
    if (!stickers) return undefined;
    if (stickers.length > MAX_STICKERS_PER_SHEET) {
      throw new QuotaExceededError(
        `Limite de ${MAX_STICKERS_PER_SHEET} figuras na capa atingido.`,
      );
    }
    return stickers;
  }

  clampPageIndex(target: number, limit: number): number {
    return Math.max(0, Math.min(limit, target));
  }

  getNextScale(current: number, direction: "shrink" | "grow" | "reset"): DiaryScale {
    if (direction === "reset") return 1;
    const idx = DIARY_SCALES.indexOf(current as DiaryScale);
    const safeIndex = idx === -1 ? DIARY_SCALES.length - 1 : idx;
    if (direction === "shrink") {
      return DIARY_SCALES[Math.max(0, safeIndex - 1)];
    }
    return DIARY_SCALES[Math.min(DIARY_SCALES.length - 1, safeIndex + 1)];
  }

  parseSavedScale(raw: string | null): DiaryScale {
    if (!raw) return 1;
    const parsed = Number(raw);
    return DIARY_SCALES.includes(parsed as DiaryScale) ? (parsed as DiaryScale) : 1;
  }

  resolveDeepLink(params: {
    paramJournal: string | null;
    paramDate: string | null;
    paramSheet: string | null;
    journals?: Journal[];
    today: string;
  }): DiaryDeepLinkResolution {
    const { paramJournal, paramDate, paramSheet, journals, today } = params;
    if (!paramJournal && !paramDate) {
      return { ready: true };
    }

    const journalReady =
      !paramJournal ||
      paramJournal === "principal" ||
      Boolean(journals?.some((j) => j.id === paramJournal));
    if (!journalReady) {
      return { ready: false };
    }

    const parsedSheet = Number(paramSheet);
    const deepLink =
      paramDate && isoDateSchema.safeParse(paramDate).success && paramDate <= today
        ? {
            date: paramDate,
            sheet: Number.isInteger(parsedSheet) && parsedSheet >= 0 ? parsedSheet : 0,
          }
        : undefined;

    return {
      ready: true,
      journalId: paramJournal ?? undefined,
      deepLink,
    };
  }

  pageLeft(x: number, size: number, side?: "left" | "right"): number {
    return computePageLeft(x, size, side);
  }

  rotationFactor(degrees: number): number {
    return computeRotationFactor(degrees);
  }

  normalizeAngle(value: number): number {
    return normalizeStickerAngle(value);
  }

  positionSticker(item: Sticker, metrics?: StickerPlacementMetrics): Sticker {
    return clampStickerPlacement(item, metrics);
  }

  addStickerToSheet(
    stickers: Sticker[],
    art: Art,
    metrics?: StickerPlacementMetrics,
  ): Sticker[] {
    if (stickers.length >= MAX_STICKERS_PER_SHEET) {
      throw new QuotaExceededError(
        `Esta folha atingiu o limite de ${MAX_STICKERS_PER_SHEET} figuras.`,
      );
    }
    const nextSticker = this.positionSticker(sticker(art, stickers.length), metrics);
    return [...stickers, nextSticker];
  }

  updateStickerInSheet(
    stickers: Sticker[],
    index: number,
    patch: StickerPositionPatch,
    metrics?: StickerPlacementMetrics,
  ): Sticker[] {
    const current = stickers[index];
    if (!current) return stickers;
    const next = this.positionSticker({ ...current, ...patch }, metrics);
    return stickers.map((item, k) => (k === index ? next : item));
  }

  removeStickerFromSheet(stickers: Sticker[], index: number): Sticker[] | undefined {
    const next = stickers.filter((_, i) => i !== index);
    return next.length > 0 ? next : undefined;
  }

  countStickerUsage(
    diary: Record<string, DiaryEntry> | undefined,
    journals: Journal[] | undefined,
    stickerId: string,
  ): number {
    let count = 0;
    const scan = (entries?: Record<string, DiaryEntry>) => {
      if (!entries) return;
      for (const entry of Object.values(entries)) {
        for (const page of sheets(entry)) {
          if (page.stickers?.some((item) => isImageArt(item.art) && item.art.id === stickerId)) {
            count++;
          }
        }
      }
    };
    scan(diary);
    for (const journal of journals ?? []) {
      scan(journal.entries);
    }
    return count;
  }

  collectAvailableGeneratedArt(params: {
    savedGallery: ImageArt[];
    galleryLoaded: boolean;
    deletedIds: string[];
    conversations: DiaryConversationArtSource[];
  }): Art[] {
    const { savedGallery, galleryLoaded, deletedIds, conversations } = params;
    const seen = new Set<string>();
    const savedIds = new Set(savedGallery.map((item) => item.id));
    const removedIds = new Set(deletedIds);
    const list: Art[] = [];

    for (const art of savedGallery) {
      if (removedIds.has(art.id)) continue;
      const signature = `img:${art.id}`;
      if (!seen.has(signature)) {
        seen.add(signature);
        list.push(art);
      }
    }

    for (const chat of conversations) {
      for (const message of chat.messages) {
        if (typeof message.art === "object" && message.art) {
          if (isImageArt(message.art)) {
            if (removedIds.has(message.art.id)) continue;
            if (galleryLoaded && !savedIds.has(message.art.id)) continue;
          }
          const signature = isImageArt(message.art)
            ? `img:${message.art.id}`
            : JSON.stringify(message.art);
          if (!seen.has(signature)) {
            seen.add(signature);
            list.push(message.art);
          }
        }
      }
    }

    return list;
  }

  formatCivilDate(key: string): string {
    return mediumDateFmt.format(civilDate(key));
  }

  formatWeekday(key: string): string {
    return weekdayFmt.format(civilDate(key));
  }

  formatMonthYear(key: string): string {
    return monthYearFmt.format(civilDate(key));
  }

  buildYearWall(year: number, diary: Record<string, DiaryEntry>, today: string): YearWall {
    const scores = new Map<string, { score: number; words: number }>();
    let maxScore = 0;

    for (let m = 0; m < 12; m++) {
      const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
      for (let d = 1; d <= daysInMonth; d++) {
        const key = `${year}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const entry = diary[key];
        if (!entryHasContent(entry)) continue;
        const list = sheets(entry);
        const wordCount = list.reduce((sum, sheet) => sum + this.countWords(sheet.text), 0);
        const stickerCount = list.reduce((sum, sheet) => sum + (sheet.stickers?.length ?? 0), 0);
        const hasTitle = list.some((sheet) => sheet.title.trim().length > 0);
        const score = Math.max(
          1,
          wordCount + (list.length - 1) * 40 + stickerCount * 15 + (hasTitle ? 10 : 0),
        );
        scores.set(key, { score, words: wordCount });
        if (score > maxScore) maxScore = score;
      }
    }

    const months = WALL_MONTHS.map((label, m) => {
      const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
      const cells: (WallCell | null)[] = Array.from({ length: 31 }, (_, idx) => {
        const dayNum = idx + 1;
        if (dayNum > daysInMonth) return null;
        const key = `${year}-${String(m + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
        const info = scores.get(key);
        const future = key > today;
        let level: 0 | 1 | 2 | 3 | 4 = 0;
        if (info && maxScore > 0) {
          const ratio = info.score / maxScore;
          if (ratio >= 0.75) level = 4;
          else if (ratio >= 0.45) level = 3;
          else if (ratio >= 0.2) level = 2;
          else level = 1;
        }
        const dateLabel = this.formatCivilDate(key);
        const title = info
          ? `${dateLabel} — ${
              info.words > 0
                ? `${info.words} ${info.words === 1 ? "palavra" : "palavras"}`
                : "com registro"
            }`
          : future
            ? `${dateLabel} — dia futuro`
            : `${dateLabel} — sem registro`;
        return { key, level, future, title };
      });
      return { label, days: cells };
    });

    return { year, months, writtenDays: scores.size };
  }

  buildVolumeSummary(params: {
    diary: Record<string, DiaryEntry>;
    today: string;
    search: string;
    userName: string;
    volumeName?: string;
  }): DiaryVolumeSummary {
    const { diary, today, search, userName, volumeName } = params;

    const writtenDates = Object.keys(diary)
      .filter((key) => entryHasContent(diary[key]))
      .sort()
      .reverse();

    const allSheets: SheetSearchMatch[] = Object.keys(diary)
      .sort()
      .reverse()
      .flatMap((key) =>
        sheets(diary[key])
          .map((sheet, i) => ({
            key,
            i,
            sheet,
            formatted: this.formatCivilDate(key),
          }))
          .filter(({ sheet }) => sheetHasContent(sheet)),
      );

    const term = normalizeSearch(search.trim());
    const matches = term
      ? allSheets.filter(({ formatted, sheet }) =>
          normalizeSearch([formatted, sheet.title, sheet.text].join(" ")).includes(term),
        )
      : allSheets;

    const words = allSheets.reduce((sum, { sheet }) => sum + this.countWords(sheet.text), 0);

    const base = civilDate(today);
    const days35 = Array.from({ length: 35 }, (_, i) => {
      const day = new Date(base.getTime());
      day.setUTCDate(day.getUTCDate() + i - 34);
      return day.toISOString().slice(0, 10);
    });

    const writtenInWindow = days35.filter((key) => entryHasContent(diary[key])).length;
    const currentYear = Number(today.slice(0, 4));
    const yearWall = this.buildYearWall(currentYear, diary, today);

    const cleanUserName = userName || "Você";
    const initials = cleanUserName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

    const volumeTitle = volumeName ?? "Meu diário";
    const readingPages = Math.max(1, Math.round(words / 250));
    const readingMinutes = Math.max(1, Math.round(words / 200));
    const currentMonthLabel = monthCodeFmt.format(civilDate(today)).replace(".", "").toUpperCase();
    const writtenThisMonth = writtenDates.filter(
      (key) => key.slice(0, 7) === today.slice(0, 7),
    ).length;
    const dailyPrompt = DIARY_PROMPTS[civilDate(today).getUTCDay()];
    const firstWrittenDateFormatted = writtenDates.length
      ? this.formatCivilDate(writtenDates[writtenDates.length - 1])
      : null;

    return {
      writtenDates,
      allSheets,
      matches,
      words,
      readingPages,
      readingMinutes,
      days35,
      writtenInWindow,
      yearWall,
      userName: cleanUserName,
      initials,
      volumeTitle,
      currentMonthLabel,
      writtenThisMonth,
      dailyPrompt,
      firstWrittenDateFormatted,
    };
  }

  buildWeeklyReviewSummary(params: {
    todayISO: string;
    tasks: AgendaTask[];
    habits: HabitItem[];
    goals: GoalItem[];
    focusSessions: FocusSessionRecord[];
  }): string {
    const end = civilDate(params.todayISO);
    const start = new Date(end.getTime());
    start.setUTCDate(start.getUTCDate() - 6);
    const startISO = start.toISOString().slice(0, 10);

    const tasksInWeek = params.tasks.filter(
      (t) => t.date >= startISO && t.date <= params.todayISO,
    );
    const completedTasks = tasksInWeek.filter((t) => t.completed);
    const focusMinutes = params.focusSessions
      .filter((s) => s.date >= startISO && s.date <= params.todayISO)
      .reduce((acc, s) => acc + s.minutes, 0);
    const habitsDone = params.habits.filter((h) => h.completedToday).length;

    const lines = [
      `Período: ${this.formatCivilDate(startISO)} até ${this.formatCivilDate(params.todayISO)}`,
      `• Tarefas concluídas na semana: ${completedTasks.length}/${tasksInWeek.length}`,
      `• Minutos de foco acumulados: ${focusMinutes} min`,
      `• Hábitos ativos concluídos hoje: ${habitsDone}/${params.habits.length}`,
    ];

    if (params.goals.length > 0) {
      lines.push("", "Metas:");
      for (const goal of params.goals.slice(0, 6)) {
        lines.push(`• ${goal.title}: ${goal.current}/${goal.target} ${goal.unitLabel}`);
      }
    }

    lines.push("", "Reflexão:", "• O que funcionou melhor nesta semana?", "• Qual será a prioridade nº 1 da próxima semana?");
    return lines.join("\n");
  }
}
