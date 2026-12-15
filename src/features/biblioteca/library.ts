import { boardLayoutSchema, boardMarkSchema, studioSchema } from "@/shared/lib/studio";
import { z } from "zod";
import { readingStates, type LibraryItem } from "@/shared/types/domain";

export function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}
export function matches(item: LibraryItem, query: string) {
  if (!query.trim()) return true;
  const text = normalize(
    [
      item.title,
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
export function duplicate(a: Partial<LibraryItem>, b: Partial<LibraryItem>) {
  return Boolean(
    (a.url && a.url === b.url) ||
    (a.fileId && a.fileId === b.fileId) ||
    (a.title && b.title && normalize(a.title) === normalize(b.title)),
  );
}
export function percent(item: LibraryItem) {
  return item.reading === "Concluído"
    ? 100
    : Math.min(100, Math.floor(((item.page || 0) * 100) / (item.pages || 100)));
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
      versions: z.array(z.object({ savedAt: z.number(), title: z.string(), content: z.string() })).max(5).optional(),
      bookmarks: z.array(z.number().int().positive()).optional(),
      stickyNotes: z.array(z.object({
        id: z.string(), text: z.string(), createdAt: z.string(), quote: z.string().optional(),
        color: z.enum(["focus", "habit", "personal", "work"]),
        x: z.number().optional(), y: z.number().optional(),
      })).optional(),
      truncated: z.boolean().optional(),
    }),
  )
  .max(1000);
