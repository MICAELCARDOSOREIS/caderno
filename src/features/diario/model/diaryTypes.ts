import type {
  Art,
  DiaryEntry,
  Drawing,
  ImageArt,
  Journal,
  Sheet,
  Sticker,
} from "@/shared/types/diary";

export const DIARY_SECTIONS = ["Capa", "Perfil e índice", "Minha escrita"] as const;
export const FIRST_SHEET_INDEX = DIARY_SECTIONS.length;

export const SCALE_STORAGE_KEY = "caderno-diary-scale";
export const DIARY_SCALES = [1, 1.15, 1.3] as const;
export type DiaryScale = (typeof DIARY_SCALES)[number];

export const DIARY_PROMPTS = [
  "O que você quer levar para a próxima semana?",
  "O que valeu a pena começar?",
  "Que detalhe mudou o seu dia?",
  "Quando você se sentiu em paz?",
  "O que você aprendeu sobre si?",
  "O que merece ser celebrado?",
  "Que momento você viveria de novo?",
] as const;

export const WALL_MONTHS = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
] as const;

export const EMPTY_SHEET: Sheet = { title: "", text: "" };

export const PRESET_DRAWINGS: Drawing[] = [
  {
    label: "Selo dourado",
    paths: [
      {
        d: "M50 8 L61 16 L75 14 L80 27 L92 35 L88 49 L94 62 L83 72 L83 85 L70 88 L60 96 L50 90 L40 96 L30 88 L17 85 L17 72 L6 62 L12 49 L8 35 L20 27 L25 14 L39 16 Z",
        fill: "#e89b54",
      },
      {
        d: "M50 22 L58 39 L76 41 L62 54 L66 72 L50 63 L34 72 L38 54 L24 41 L42 39 Z",
        fill: "#fff7e6",
      },
    ],
  },
];

export type WallCell = {
  key: string;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
  title: string;
};

export type YearWallMonth = {
  label: (typeof WALL_MONTHS)[number];
  days: (WallCell | null)[];
};

export type YearWall = {
  year: number;
  months: YearWallMonth[];
  writtenDays: number;
};

export type SheetSearchMatch = {
  key: string;
  i: number;
  sheet: Sheet;
  formatted: string;
};

export type DiaryDeepLink = {
  date: string;
  sheet: number;
};

export type DiaryDeepLinkResolution = {
  ready: boolean;
  journalId?: string;
  deepLink?: DiaryDeepLink;
};

export type DiaryVolumeSummary = {
  writtenDates: string[];
  allSheets: SheetSearchMatch[];
  matches: SheetSearchMatch[];
  words: number;
  readingPages: number;
  readingMinutes: number;
  days35: string[];
  writtenInWindow: number;
  yearWall: YearWall;
  userName: string;
  initials: string;
  volumeTitle: string;
  currentMonthLabel: string;
  writtenThisMonth: number;
  dailyPrompt: string;
  firstWrittenDateFormatted: string | null;
};

export type StickerPositionPatch = Partial<{
  x: number;
  y: number;
  angle: number;
  size: number;
}>;

export type StickerPlacementMetrics = {
  center?: { x: number; y: number };
  cols?: number;
  bookWidth?: number;
  bookHeight?: number;
};

export type DiaryConversationArtSource = {
  messages: Array<{ art?: Art }>;
};

export type DiaryJournalMode = "new" | "rename";

export type { Art, DiaryEntry, Drawing, ImageArt, Journal, Sheet, Sticker };
