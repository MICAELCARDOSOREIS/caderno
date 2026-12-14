import { createHash } from "node:crypto";
import { decryptBufferAtRest, encryptBufferAtRest } from "./crypto";
import { db } from "./session";
import { parseStickerStyle } from "./stickers";
import type { ImageArt, StickerStyle } from "../types/diary";

const MAX_STICKER_BYTES = 2 * 1024 * 1024;
const MAX_STICKER_QUOTA_BYTES = 50 * 1024 * 1024;
const HEX_ID = /^[0-9a-f]{64}$/;

function ensureStickersTable() {
  const conn = db();
  conn.exec(`
    CREATE TABLE IF NOT EXISTS diary_stickers (
      owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      label TEXT NOT NULL,
      style TEXT NOT NULL DEFAULT 'die-cut',
      mime TEXT NOT NULL DEFAULT 'image/webp',
      data BLOB NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (owner, id)
    );
  `);
  return conn;
}

export class StickerQuotaError extends Error {
  constructor() {
    super("STICKER_QUOTA_EXCEEDED");
  }
}

export function saveUserSticker(
  owner: string,
  input: {
    data: Buffer;
    label: string;
    style: StickerStyle;
    mime?: string;
  },
): ImageArt {
  if (!input.data.length || input.data.length > MAX_STICKER_BYTES) {
    throw new StickerQuotaError();
  }
  const id = createHash("sha256").update(input.data).digest("hex");
  const label = input.label.trim().slice(0, 60) || "Figurinha retrô";
  const style = input.style;
  const mime = input.mime || "image/webp";
  const now = Date.now();
  const stored = encryptBufferAtRest(input.data);
  const conn = ensureStickersTable();

  const inserted = conn
    .prepare(`
      INSERT OR IGNORE INTO diary_stickers (owner, id, label, style, mime, data, created_at)
      SELECT ?, ?, ?, ?, ?, ?, ?
      WHERE (SELECT coalesce(sum(length(data)), 0) FROM diary_stickers WHERE owner = ?) + ? <= ?
    `)
    .run(owner, id, label, style, mime, stored, now, owner, stored.length, MAX_STICKER_QUOTA_BYTES);

  if (!inserted.changes) {
    const existing = conn
      .prepare("SELECT 1 FROM diary_stickers WHERE owner = ? AND id = ?")
      .get(owner, id);
    if (!existing) {
      throw new StickerQuotaError();
    }
    conn
      .prepare("UPDATE diary_stickers SET label = ?, style = ?, created_at = ? WHERE owner = ? AND id = ?")
      .run(label, style, now, owner, id);
  }

  return { kind: "image", id, label, style };
}

export function getUserSticker(
  owner: string,
  id: string,
): { id: string; label: string; style: StickerStyle; mime: string; data: Buffer } | null {
  if (!HEX_ID.test(id)) return null;
  const conn = ensureStickersTable();
  const row = conn
    .prepare("SELECT id, label, style, mime, data FROM diary_stickers WHERE owner = ? AND id = ?")
    .get(owner, id) as
    | { id: string; label: string; style: string; mime: string; data: Uint8Array }
    | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    label: String(row.label),
    style: parseStickerStyle(row.style) ?? "die-cut",
    mime: String(row.mime || "image/webp"),
    data: decryptBufferAtRest(Buffer.from(row.data)),
  };
}

export function listUserStickers(owner: string): ImageArt[] {
  const conn = ensureStickersTable();
  const rows = conn
    .prepare(
      "SELECT id, label, style FROM diary_stickers WHERE owner = ? ORDER BY created_at DESC LIMIT 200",
    )
    .all(owner) as { id: string; label: string; style: string }[];
  return rows.map((row) => ({
    kind: "image" as const,
    id: String(row.id),
    label: String(row.label),
    style: parseStickerStyle(row.style) ?? "die-cut",
  }));
}

export function deleteUserSticker(owner: string, id: string): boolean {
  if (!HEX_ID.test(id)) return false;
  const conn = ensureStickersTable();
  const result = conn
    .prepare("DELETE FROM diary_stickers WHERE owner = ? AND id = ?")
    .run(owner, id);
  return Number(result.changes) > 0;
}
