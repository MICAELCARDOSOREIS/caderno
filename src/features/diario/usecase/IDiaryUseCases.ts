import type {
  AgendaTask,
  FocusSessionRecord,
  GoalItem,
  HabitItem,
} from "@/shared/types/domain";
import type {
  Art,
  DiaryConversationArtSource,
  DiaryDeepLinkResolution,
  DiaryEntry,
  DiaryJournalMode,
  DiaryScale,
  DiaryVolumeSummary,
  ImageArt,
  Journal,
  Sheet,
  Sticker,
  StickerPlacementMetrics,
  StickerPositionPatch,
  YearWall,
} from "../model/diaryTypes";

/**
 * Contrato dos casos de uso puros e de orquestração da feature Diário.
 */
export interface IDiaryUseCases {
  // DataSource de figurinhas
  listSavedStickers(): Promise<ImageArt[]>;
  deleteSavedSticker(id: string): Promise<void>;

  // Regras de volumes / estante
  isDuplicateJournalName(
    name: string,
    journals: Journal[],
    activeJournalId: string,
    mode: DiaryJournalMode,
  ): boolean;
  validateJournalName(
    name: string,
    journals: Journal[],
    activeJournalId: string,
    mode: DiaryJournalMode,
  ): string;
  canCreateJournal(journals: Journal[]): boolean;
  assertCanCreateJournal(journals: Journal[]): void;
  slugifyVolume(value: string): string;
  buildDiaryMarkdown(volumeTitle: string, entries: Record<string, DiaryEntry>): string;

  // Regras de folhas e entradas
  getSheets(entry?: DiaryEntry): Sheet[];
  sameSheet(a: Sheet, b: Sheet): boolean;
  countWords(text: string): number;
  buildPersistedEntry(pages: Sheet[], index: number, draft: Sheet): DiaryEntry | null;
  validateSheetDraft(draft: Sheet): Sheet;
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
  };
  computeSheetRemoval(
    pages: Sheet[],
    index: number,
  ): {
    nextIndex: number;
    nextSheet: Sheet;
  };
  validateCoverStickers(stickers?: Sticker[]): Sticker[] | undefined;

  // Navegação, escala e deep link
  clampPageIndex(target: number, limit: number): number;
  getNextScale(current: number, direction: "shrink" | "grow" | "reset"): DiaryScale;
  parseSavedScale(raw: string | null): DiaryScale;
  resolveDeepLink(params: {
    paramJournal: string | null;
    paramDate: string | null;
    paramSheet: string | null;
    journals?: Journal[];
    today: string;
  }): DiaryDeepLinkResolution;

  // Regras de figurinhas e geometria
  pageLeft(x: number, size: number, side?: "left" | "right"): number;
  rotationFactor(degrees: number): number;
  normalizeAngle(value: number): number;
  positionSticker(item: Sticker, metrics?: StickerPlacementMetrics): Sticker;
  addStickerToSheet(
    stickers: Sticker[],
    art: Art,
    metrics?: StickerPlacementMetrics,
  ): Sticker[];
  updateStickerInSheet(
    stickers: Sticker[],
    index: number,
    patch: StickerPositionPatch,
    metrics?: StickerPlacementMetrics,
  ): Sticker[];
  removeStickerFromSheet(stickers: Sticker[], index: number): Sticker[] | undefined;
  countStickerUsage(
    diary: Record<string, DiaryEntry> | undefined,
    journals: Journal[] | undefined,
    stickerId: string,
  ): number;
  collectAvailableGeneratedArt(params: {
    savedGallery: ImageArt[];
    galleryLoaded: boolean;
    deletedIds: string[];
    conversations: DiaryConversationArtSource[];
  }): Art[];

  // Estatísticas, busca, ritmo e mural anual
  formatCivilDate(key: string): string;
  formatWeekday(key: string): string;
  formatMonthYear(key: string): string;
  buildYearWall(year: number, diary: Record<string, DiaryEntry>, today: string): YearWall;
  buildVolumeSummary(params: {
    diary: Record<string, DiaryEntry>;
    today: string;
    search: string;
    userName: string;
    volumeName?: string;
  }): DiaryVolumeSummary;
  buildWeeklyReviewSummary(params: {
    todayISO: string;
    tasks: AgendaTask[];
    habits: HabitItem[];
    goals: GoalItem[];
    focusSessions: FocusSessionRecord[];
  }): string;
}
