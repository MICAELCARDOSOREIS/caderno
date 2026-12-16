import { z } from "zod";
import { boardLayoutSchema, boardMarkSchema, studioSchema } from "@/shared/lib/studio";
import { readingStates, type LibraryItem, type ReviewCard } from "@/shared/types/domain";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import type { ReaderOutlineItem } from "../model/libraryTypes";

export function fileUrl(id: string): string {
  return "/api/library/files?id=" + encodeURIComponent(id);
}

export function normalize(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function matches(item: LibraryItem, query: string): boolean {
  if (!query.trim()) return true;
  const text = normalize(
    [
      item.title,
      item.boardDocument?.title,
      ...(item.boardDocument?.pages ?? []),
      item.subtitle,
      item.type,
      item.content,
      item.notes,
      item.url,
      item.author,
      item.collection,
      item.fileName,
      ...(item.tags ?? []),
      ...(item.highlights ?? []),
    ].join(" "),
  );
  return normalize(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

export function duplicate(a: Partial<LibraryItem>, b: Partial<LibraryItem>): boolean {
  return Boolean(
    (a.url && a.url === b.url) ||
      (a.fileId && a.fileId === b.fileId) ||
      (a.title && b.title && normalize(a.title) === normalize(b.title)),
  );
}

export function percent(item: LibraryItem): number {
  return item.reading === "Concluído"
    ? 100
    : Math.min(100, Math.floor(((item.page || 0) * 100) / (item.pages || 100)));
}

export function readerLabel(item: LibraryItem): string | undefined {
  if (item.trashed) return undefined;
  if (item.studio) return "Abrir no quadro";
  if (item.fileId && /\.pdf$/i.test(item.fileName || "")) return "Ler PDF";
  if (
    item.fileId ||
    item.content?.trim() ||
    (item.type === "Documento" && item.content !== undefined)
  ) {
    return "Ler documento";
  }
  return undefined;
}

export function buildReaderRoute(item: LibraryItem, channel: string): string | undefined {
  if (item.studio && !item.trashed) {
    return "/biblioteca?" + new URLSearchParams({ quadro: item.boardId || item.id, ler: item.id });
  }
  if (readerLabel(item)) {
    return `/biblioteca/ler/${encodeURIComponent(item.id)}#${channel}`;
  }
  return undefined;
}

export function blocksOf(text: string): string[] {
  const blocks: string[] = [];
  let fence = "";
  let block = "";
  for (const line of text.split(/\r?\n/)) {
    const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
    if (marker && (!fence || marker === fence)) fence = fence ? "" : marker;
    if (!fence && !line.trim()) {
      if (block) blocks.push(block);
      block = "";
    } else {
      block += (block ? "\n" : "") + line;
    }
  }
  if (block) blocks.push(block);
  return blocks;
}

export function parseCards(text: string): { question: string; answer: string }[] {
  return text
    .split("\n")
    .flatMap((line) => {
      const [question, ...rest] = line.split("|");
      const answer = rest.join("|").trim();
      return question.trim() && answer ? [{ question: question.trim(), answer }] : [];
    })
    .slice(0, 30);
}

export type ReviewDifficulty = "hard" | "good" | "easy";

export function grade(card: ReviewCard, correct: boolean, today: string): ReviewCard {
  const step = correct ? Math.min(card.step + 1, 5) : 0;
  const date = new Date(today + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + [1, 1, 3, 7, 14, 30][step]);
  return { ...card, step, due: date.toISOString().slice(0, 10) };
}

export function gradeDifficulty(
  card: ReviewCard,
  rating: ReviewDifficulty,
  today: string,
): ReviewCard {
  if (rating === "hard") return grade(card, false, today);
  if (rating === "good") return grade(card, true, today);
  const step = Math.min(card.step + 2, 5);
  const date = new Date(today + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + [1, 1, 3, 7, 14, 30][step]);
  return { ...card, step, due: date.toISOString().slice(0, 10) };
}

export function getDueReviewCards(
  items: LibraryItem[],
  today: string,
): Array<{ item: LibraryItem; card: ReviewCard }> {
  return items
    .flatMap((item) =>
      item.archived || item.trashed
        ? []
        : (item.reviews ?? [])
            .filter((card) => card.due <= today)
            .map((card) => ({ item, card })),
    )
    .sort((a, b) => a.card.due.localeCompare(b.card.due));
}

export function excerpts(items: LibraryItem[], query: string): string {
  if (!items.length) return "";
  const words = normalize(query)
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const max = Math.floor(18000 / items.length);
  return items
    .map((i, n) => {
      const body = [
        i.subtitle,
        i.author,
        i.tags?.join(" "),
        i.content,
        i.notes,
        ...(i.highlights ?? []),
      ]
        .filter(Boolean)
        .join("\n");
      const pieces = body.match(/[\s\S]{1,800}/g) ?? [];
      const ranked = pieces
        .map((text, index) => ({
          text,
          index,
          score: words.filter((w) => normalize(text).includes(w)).length,
        }))
        .sort((a, b) => b.score - a.score);
      const selected = ranked
        .slice(0, Math.ceil(max / 800))
        .sort((a, b) => a.index - b.index);
      return (
        "[" +
        (n + 1) +
        "] " +
        i.title +
        "\n" +
        selected.map((p) => p.text).join("\n")
      ).slice(0, max);
    })
    .join("\n\n");
}

export function extractOutline(draft: string): ReaderOutlineItem[] {
  if (!draft) return [];
  const items: ReaderOutlineItem[] = [];
  let offset = 0;
  for (const line of draft.split(/\r?\n/)) {
    const match = line.match(/^(#{1,3})\s+(.*)$/);
    if (match) {
      items.push({
        level: match[1].length,
        text: match[2].replace(/\*\*/g, "").trim(),
        offset,
      });
    }
    offset += line.length + 1;
  }
  return items;
}

export async function pdfDocument(bytes: ArrayBuffer) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/api/library/worker";
  return pdf.getDocument({
    data: bytes,
    maxImageSize: 16000000,
  }).promise;
}

export async function docxText(bytes: ArrayBuffer): Promise<string> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const part = unzipSync(new Uint8Array(bytes), {
    filter: (e) => e.name === "word/document.xml" && e.originalSize < 8000000,
  })["word/document.xml"];
  if (!part) throw new ValidationError("DOCX inválido ou muito grande.");
  const xml = new DOMParser().parseFromString(strFromU8(part), "application/xml");
  const content = Array.from(xml.getElementsByTagNameNS("*", "p"), (p) => p.textContent).join("\n");
  if (!content.trim()) throw new ValidationError("DOCX sem texto legível.");
  return content;
}

export const catalog = z
  .array(
    z.object({
      id: z.string().min(1).optional(),
      boardId: z.string().min(1).optional(),
      layout: boardLayoutSchema.optional(),
      mark: boardMarkSchema.optional(),
      sticky: z.boolean().optional(),
      position: z.object({ x: z.number(), y: z.number() }).optional(),
      sheetWidth: z.number().min(280).max(1600).optional(),
      title: z.string().trim().min(1),
      studio: studioSchema.optional(),
      subtitle: z.string(),
      type: z.enum(["Livro", "Documento", "Link"]),
      url: z
        .string()
        .regex(/^https?:\/\//i)
        .optional(),
      content: z.string().optional(),
      tags: z.array(z.string()).optional(),
      collection: z.string().optional(),
      reading: z.enum(readingStates).optional(),
      author: z.string().optional(),
      year: z.number().int().optional(),
      cover: z
        .string()
        .regex(/^https:\/\//i)
        .optional(),
      notes: z.string().optional(),
      highlights: z.array(z.string()).optional(),
      rating: z.number().int().min(0).max(5).optional(),
      page: z.number().int().nonnegative().optional(),
      pages: z.number().int().positive().optional(),
      favorite: z.boolean().optional(),
      pinned: z.boolean().optional(),
      archived: z.boolean().optional(),
      fileName: z.string().optional(),
      fileId: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
      related: z.array(z.string()).optional(),
      versions: z
        .array(z.object({ savedAt: z.number(), title: z.string(), content: z.string() }))
        .max(5)
        .optional(),
      bookmarks: z.array(z.number().int().positive()).optional(),
      stickyNotes: z
        .array(
          z.object({
            id: z.string(),
            text: z.string(),
            createdAt: z.string(),
            quote: z.string().optional(),
            color: z.enum(["focus", "habit", "personal", "work"]),
            x: z.number().optional(),
            y: z.number().optional(),
          }),
        )
        .optional(),
      truncated: z.boolean().optional(),
    }),
  )
  .max(1000);
