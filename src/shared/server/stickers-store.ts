import { createHash } from "node:crypto";
import {
  deletePrivateBlob,
  downloadPrivateBlob,
  isSupabaseStorageEnabled,
  makeStorageKey,
  uploadPrivateBlob,
} from "./blob-storage";
import { decryptBufferAtRest, encryptBufferAtRest } from "./crypto";
import { getDb } from "./session";
import { parseStickerStyle } from "./stickers";
import type { ImageArt, StickerStyle } from "../types/diary";

const MAX_STICKER_BYTES = 2 * 1024 * 1024;
const MAX_STICKER_QUOTA_BYTES = 50 * 1024 * 1024;
const HEX_ID = /^[0-9a-f]{64}$/;

export class StickerQuotaError extends Error {
  constructor() {
    super("STICKER_QUOTA_EXCEEDED");
  }
}

export async function saveUserSticker(
  owner: string,
  input: {
    data: Buffer;
    label: string;
    style: StickerStyle;
    mime?: string;
  },
): Promise<ImageArt> {
  if (!input.data.length || input.data.length > MAX_STICKER_BYTES) {
    throw new StickerQuotaError();
  }
  const id = createHash("sha256").update(input.data).digest("hex");
  const label = input.label.trim().slice(0, 60) || "Figurinha retrô";
  const style = input.style;
  const mime = input.mime || "image/webp";
  const now = Date.now();
  const stored = encryptBufferAtRest(input.data);
  const useStorage = isSupabaseStorageEnabled();
  const database = await getDb();

  // Pré-checagem de duplicata e cota antes de enviar bytes ao Storage remoto.
  const precheck = await database.get<{ exists_id?: string | null; used?: number | string }>(
    `SELECT
       (SELECT id FROM diary_stickers WHERE owner = ? AND id = ?) AS exists_id,
       COALESCE(SUM(size_bytes), 0) AS used
     FROM diary_stickers WHERE owner = ?`,
    [owner, id, owner],
  );
  const alreadyExists = Boolean(precheck?.exists_id);
  if (!alreadyExists && Number(precheck?.used ?? 0) + stored.length > MAX_STICKER_QUOTA_BYTES) {
    throw new StickerQuotaError();
  }

  let uploadedStorageKey: string | null = null;
  if (useStorage && !alreadyExists) {
    uploadedStorageKey = makeStorageKey(owner, id);
    await uploadPrivateBlob("caderno-stickers", uploadedStorageKey, stored, "application/octet-stream");
  }

  try {
    await database.transaction(async (tx) => {
      await tx.lock(`stickers:${owner}`);
      const existing = await tx.get<{ id: string }>(
        "SELECT id FROM diary_stickers WHERE owner = ? AND id = ?",
        [owner, id],
      );
      if (existing) {
        await tx.run(
          "UPDATE diary_stickers SET label = ?, style = ?, created_at = ? WHERE owner = ? AND id = ?",
          [label, style, now, owner, id],
        );
        return;
      }

      const usage = await tx.get<{ used?: number | string }>(
        "SELECT COALESCE(SUM(size_bytes), 0) AS used FROM diary_stickers WHERE owner = ?",
        [owner],
      );
      if (Number(usage?.used ?? 0) + stored.length > MAX_STICKER_QUOTA_BYTES) {
        throw new StickerQuotaError();
      }

      await tx.run(
        `INSERT INTO diary_stickers (owner, id, label, style, mime, data, size_bytes, storage_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          owner,
          id,
          label,
          style,
          mime,
          uploadedStorageKey ? null : stored,
          stored.length,
          uploadedStorageKey,
          now,
        ],
      );
    });
  } catch (err) {
    if (uploadedStorageKey) {
      await deletePrivateBlob("caderno-stickers", uploadedStorageKey).catch(() => {});
    }
    throw err;
  }

  return { kind: "image", id, label, style };
}

export async function getUserSticker(
  owner: string,
  id: string,
): Promise<{ id: string; label: string; style: StickerStyle; mime: string; data: Buffer } | null> {
  if (!HEX_ID.test(id)) return null;
  const database = await getDb();
  const row = await database.get<{
    id: string;
    label: string;
    style: string;
    mime: string;
    data: Uint8Array | Buffer | null;
    storage_key: string | null;
  }>(
    "SELECT id, label, style, mime, data, storage_key FROM diary_stickers WHERE owner = ? AND id = ?",
    [owner, id],
  );
  if (!row) return null;

  let rawBytes: Buffer | null = null;
  if (row.storage_key) {
    rawBytes = await downloadPrivateBlob("caderno-stickers", String(row.storage_key));
  } else if (row.data) {
    rawBytes = Buffer.from(row.data);
  }
  if (!rawBytes) return null;

  return {
    id: String(row.id),
    label: String(row.label),
    style: parseStickerStyle(row.style) ?? "die-cut",
    mime: String(row.mime || "image/webp"),
    data: decryptBufferAtRest(rawBytes),
  };
}

export async function listUserStickers(owner: string): Promise<ImageArt[]> {
  const database = await getDb();
  const rows = await database.all<{ id: string; label: string; style: string }>(
    "SELECT id, label, style FROM diary_stickers WHERE owner = ? ORDER BY created_at DESC LIMIT 200",
    [owner],
  );
  return rows.map((row) => ({
    kind: "image" as const,
    id: String(row.id),
    label: String(row.label),
    style: parseStickerStyle(row.style) ?? "die-cut",
  }));
}

export async function deleteUserSticker(owner: string, id: string): Promise<boolean> {
  if (!HEX_ID.test(id)) return false;
  const database = await getDb();
  const row = await database.get<{ storage_key: string | null }>(
    "SELECT storage_key FROM diary_stickers WHERE owner = ? AND id = ?",
    [owner, id],
  );
  if (!row) return false;
  const result = await database.run(
    "DELETE FROM diary_stickers WHERE owner = ? AND id = ?",
    [owner, id],
  );
  if (result.changes > 0 && row.storage_key) {
    await deletePrivateBlob("caderno-stickers", String(row.storage_key)).catch(() => {
      console.warn(`[stickers] Não foi possível remover objeto ${row.storage_key} do Storage.`);
    });
  }
  return result.changes > 0;
}
