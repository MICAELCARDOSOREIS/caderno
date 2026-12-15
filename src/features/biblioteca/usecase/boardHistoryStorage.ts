import { workspaceBlockSchema } from "@/shared/lib/workspace-block";
import { z } from "zod";
import { boardLayoutSchema, boardMarkSchema, studioSchema } from "@/shared/lib/studio";
import type {
  BoardHistoryEntry,
  BoardHistoryPatchData,
  BoardHistoryState,
} from "../model/libraryTypes";

export type { BoardHistoryEntry, BoardHistoryState };

const EMPTY_HISTORY: BoardHistoryState = { undo: [], redo: [] };
const MAX_HISTORY_BYTES = 256 * 1024;
const patchDataSchema = z
  .object({
    layout: boardLayoutSchema.nullable().optional(),
    block: workspaceBlockSchema.nullable().optional(),
    position: z.object({ x: z.number(), y: z.number() }).nullable().optional(),
    sheetWidth: z.number().nullable().optional(),
    mark: boardMarkSchema.nullable().optional(),
    trashed: z.boolean().nullable().optional(),
    archived: z.boolean().nullable().optional(),
    studio: studioSchema.nullable().optional(),
    title: z.string().nullable().optional(),
    content: z.string().nullable().optional(),
  })
  .partial();

const entrySchema = z.object({
  patches: z
    .array(
      z.object({
        id: z.string().min(1),
        before: patchDataSchema,
        after: patchDataSchema,
      }),
    )
    .max(1000),
  links: z.array(z.object({ from: z.string().min(1), to: z.string().min(1) })).max(1000),
});

const storedHistorySchema = z.object({
  version: z.literal(1),
  boardId: z.string().min(1),
  undo: z.array(entrySchema).max(50),
  redo: z.array(entrySchema).max(50),
});

type StoredPatchData = z.infer<typeof patchDataSchema>;

function encodePatchData(data: Partial<BoardHistoryPatchData>): StoredPatchData {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, value === undefined ? null : value]),
  ) as StoredPatchData;
}

function decodePatchData(data: StoredPatchData): Partial<BoardHistoryPatchData> {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, value === null ? undefined : value]),
  ) as Partial<BoardHistoryPatchData>;
}

export function boardHistoryStorageKey(email: string, boardId: string): string {
  return `caderno:board-history:v1:${encodeURIComponent(email || "local")}:${encodeURIComponent(boardId)}`;
}

export function removeBoardHistory(storage: Pick<Storage, "removeItem">, key: string): boolean {
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function readBoardHistory(
  storage: Pick<Storage, "getItem">,
  key: string,
  boardId: string,
): { history: BoardHistoryState; message: string } {
  try {
    const raw = storage.getItem(key);
    if (!raw) return { history: EMPTY_HISTORY, message: "" };
    if (raw.length > MAX_HISTORY_BYTES) {
      return { history: EMPTY_HISTORY, message: "O histórico local excede o limite e foi ignorado." };
    }
    const parsed: unknown = JSON.parse(raw);
    const result = storedHistorySchema.safeParse(parsed);
    if (!result.success || result.data.boardId !== boardId) {
      return { history: EMPTY_HISTORY, message: "Não foi possível restaurar o histórico salvo deste quadro." };
    }
    const decodeEntries = (entries: typeof result.data.undo) =>
      entries.map((entry) => ({
        patches: entry.patches.map((patch) => ({
          id: patch.id,
          before: decodePatchData(patch.before),
          after: decodePatchData(patch.after),
        })),
        links: entry.links,
      }));
    return {
      history: {
        undo: decodeEntries(result.data.undo),
        redo: decodeEntries(result.data.redo),
      },
      message: "",
    };
  } catch {
    return { history: EMPTY_HISTORY, message: "Não foi possível ler o histórico local deste quadro." };
  }
}

export function writeBoardHistory(
  storage: Pick<Storage, "setItem">,
  key: string,
  boardId: string,
  history: BoardHistoryState,
): string {
  let undo = history.undo;
  let redo = history.redo;
  let raw = "";
  let trimmed = false;
  const serializeEntries = (entries: BoardHistoryEntry[]) =>
    entries.map((entry) => ({
      patches: entry.patches.map((patch) => ({
        id: patch.id,
        before: encodePatchData(patch.before),
        after: encodePatchData(patch.after),
      })),
      links: entry.links,
    }));
  const serialize = () =>
    JSON.stringify({
      version: 1,
      boardId,
      undo: serializeEntries(undo),
      redo: serializeEntries(redo),
    });

  try {
    raw = serialize();
    while (raw.length > MAX_HISTORY_BYTES && (undo.length || redo.length)) {
      if (undo.length) undo = undo.slice(1);
      else redo = redo.slice(1);
      raw = serialize();
      trimmed = true;
    }
    storage.setItem(key, raw);
  } catch {
    return "Não foi possível salvar o histórico no armazenamento local deste navegador.";
  }

  return trimmed
    ? "O histórico foi reduzido para caber no armazenamento local deste navegador."
    : "";
}
