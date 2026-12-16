import { z } from "zod";

export const MAX_STICKERS_PER_SHEET = 30;
export const MAX_EXTRA_SHEETS_PER_DAY = 20;
export const MAX_JOURNALS = 30;

export const STICKER_STYLES = ["die-cut", "selo", "poster"] as const;
export type StickerStyle = (typeof STICKER_STYLES)[number];
export const stickerStyleSchema = z.enum(STICKER_STYLES);

export const STICKER_STYLE_LABELS: Record<StickerStyle, string> = {
  "die-cut": "Adesivo die-cut",
  selo: "Selo picotado",
  poster: "Pôster retrô",
};

export const isoDateSchema = z.iso.date();

// Legado vetorial mantido para compatibilidade com backups e conversas anteriores.
export const drawingSchema = z.object({
  label: z.string().trim().min(1).max(60),
  paths: z.array(z.object({
    d: z.string().max(600).regex(/^[Mm][MmLlHhVvCcSsQqTtAaZz0-9., +\-]+$/),
    fill: z.string().regex(/^#[0-9a-f]{6}$/i),
  })).min(1).max(40),
});
export type Drawing = z.infer<typeof drawingSchema>;

// Figurinha raster transparente armazenada por conta e SHA-256 no SQLite (ADR-006 / ADR-007).
export const imageArtSchema = z.object({
  kind: z.literal("image"),
  id: z.string().regex(/^[0-9a-f]{64}$/),
  label: z.string().trim().min(1).max(60),
  style: stickerStyleSchema.optional(),
});
export type ImageArt = z.infer<typeof imageArtSchema>;

export const artSchema = z.union([z.number().int().min(0).max(3), drawingSchema, imageArtSchema]);
export type Art = z.infer<typeof artSchema>;

export function isImageArt(art: Art): art is ImageArt {
  return typeof art === "object" && art !== null && "kind" in art && art.kind === "image";
}

export function isDrawingArt(art: Art): art is Drawing {
  return typeof art === "object" && art !== null && "paths" in art;
}

export function stickerImageUrl(
  id: string,
  options?: { format?: "webp" | "png"; download?: boolean },
): string {
  const params = new URLSearchParams();
  if (options?.format === "png") params.set("format", "png");
  if (options?.download) params.set("download", "1");
  const query = params.toString();
  return `/api/diario/figuras/${encodeURIComponent(id)}${query ? `?${query}` : ""}`;
}
const stickerSchema = z.object({
  art: artSchema,
  // O canto da figura pode ultrapassar o papel em até metade do tamanho máximo.
  x: z.number().min(-27.5).max(100),
  y: z.number().min(-50).max(100),
  size: z.number().min(14).max(55), angle: z.number().min(-180).max(180),
});
export type Sticker = z.infer<typeof stickerSchema>;
const sheet = z.object({
  title: z.string().max(100), text: z.string().max(30000),
  stickers: z.array(stickerSchema).max(MAX_STICKERS_PER_SHEET).optional(),
});
export type Sheet = z.infer<typeof sheet>;
export const diarySchema = z.record(
  isoDateSchema,
  sheet.extend({ more: z.array(sheet).max(MAX_EXTRA_SHEETS_PER_DAY).optional() }),
).optional();
export type DiaryEntry = NonNullable<z.infer<typeof diarySchema>>[string];

export function sheets(entry?: DiaryEntry): Sheet[] {
  const { more = [], ...first } = entry ?? { title: "", text: "" };
  return [first, ...more];
}
export function combine(pages: Sheet[]): DiaryEntry {
  if (!pages.length) return { title: "", text: "" };
  return pages.length > 1 ? { ...pages[0], more: pages.slice(1) } : pages[0];
}
export function sheetHasContent(page?: Sheet): boolean {
  if (!page) return false;
  return page.title.trim().length > 0 || page.text.trim().length > 0 || (page.stickers?.length ?? 0) > 0;
}
export function entryHasContent(entry?: DiaryEntry): boolean {
  return !!entry && sheets(entry).some(sheetHasContent);
}
export function sticker(art: Art, index: number): Sticker {
  const col = index % 3;
  const row = Math.floor(index / 3) % 4;
  return {
    art,
    x: col === 0 ? 78 : col === 1 ? 64 : 54,
    y: 12 + row * 18 + (col === 1 ? 4 : 0),
    size: 32,
    angle: index % 2 ? -7 : 6,
  };
}

export const journalsSchema = z.array(z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(36),
  entries: diarySchema.unwrap(),
  coverStickers: z.array(stickerSchema).max(MAX_STICKERS_PER_SHEET).optional(),
})).max(MAX_JOURNALS).refine(items => new Set(items.map(item => item.id)).size === items.length).optional();

export type Journal = NonNullable<z.infer<typeof journalsSchema>>[number];
