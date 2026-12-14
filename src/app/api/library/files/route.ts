import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import {
  deletePrivateBlob,
  downloadPrivateBlob,
  isSupabaseStorageEnabled,
  makeStorageKey,
  uploadPrivateBlob,
} from "@/shared/server/blob-storage";
import { getDb, getSession } from "@/shared/server/session";

const MAX_FILE_BYTES = 15 * 1024 ** 2;
const MAX_ACCOUNT_QUOTA_BYTES = 150 * 1024 ** 2;
const HEX_64 = /^[0-9a-f]{64}$/;

export async function GET(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!HEX_64.test(id)) return new Response(null, { status: 404 });

  const database = await getDb();
  const row = await database.get<{ data: Uint8Array | Buffer | null; storage_key: string | null }>(
    "SELECT data, storage_key FROM library_files WHERE owner = ? AND id = ?",
    [user.id, id],
  );
  if (!row) return new Response(null, { status: 404 });

  let bytes: Buffer | null = null;
  if (row.storage_key) {
    bytes = await downloadPrivateBlob("caderno-library", String(row.storage_key));
  } else if (row.data) {
    bytes = Buffer.from(row.data);
  }
  if (!bytes) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "attachment",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  if (
    request.headers.get("x-library-account") !== encodeURIComponent(user.email) ||
    request.headers.get("sec-fetch-site") !== "same-origin"
  ) {
    return new Response(null, { status: 403 });
  }
  const headerLength = request.headers.get("content-length");
  const declaredSize = headerLength !== null ? Number(headerLength) : null;
  if (declaredSize !== null && (!Number.isFinite(declaredSize) || declaredSize <= 0 || declaredSize > MAX_FILE_BYTES)) {
    return new Response(null, { status: 413 });
  }
  const data = Buffer.from(await request.arrayBuffer());
  if (!data.length) return new Response(null, { status: 400 });
  if (data.length > MAX_FILE_BYTES) return new Response(null, { status: 413 });
  if (declaredSize !== null && data.length !== declaredSize) {
    return new Response(null, { status: 400 });
  }

  const size = data.length;
  const id = createHash("sha256").update(data).digest("hex");
  const database = await getDb();

  const precheck = await database.get<{ exists_id?: string | null; used?: number | string }>(
    `SELECT
       (SELECT id FROM library_files WHERE owner = ? AND id = ?) AS exists_id,
       COALESCE(SUM(size_bytes), 0) AS used
     FROM library_files WHERE owner = ?`,
    [user.id, id, user.id],
  );
  const alreadyExists = Boolean(precheck?.exists_id);
  if (alreadyExists) {
    return Response.json({ id });
  }
  if (Number(precheck?.used ?? 0) + size > MAX_ACCOUNT_QUOTA_BYTES) {
    return new Response(null, { status: 413 });
  }

  const useStorage = isSupabaseStorageEnabled();
  const storageKey = useStorage ? makeStorageKey(user.id, id) : null;
  if (storageKey) {
    await uploadPrivateBlob("caderno-library", storageKey, data, "application/octet-stream");
  }

  let stored = false;
  try {
    stored = await database.transaction(async (tx) => {
      await tx.lock(`library:${user.id}`);
      const existing = await tx.get<{ id: string }>(
        "SELECT id FROM library_files WHERE owner = ? AND id = ?",
        [user.id, id],
      );
      if (existing) return true;

      const usage = await tx.get<{ used?: number | string }>(
        "SELECT COALESCE(SUM(size_bytes), 0) AS used FROM library_files WHERE owner = ?",
        [user.id],
      );
      if (Number(usage?.used ?? 0) + size > MAX_ACCOUNT_QUOTA_BYTES) {
        return false;
      }

      await tx.run(
        `INSERT INTO library_files(owner, id, data, size_bytes, storage_key)
         VALUES (?, ?, ?, ?, ?)`,
        [user.id, id, storageKey ? null : data, size, storageKey],
      );
      return true;
    });
  } catch (err) {
    if (storageKey) {
      await deletePrivateBlob("caderno-library", storageKey).catch(() => {});
    }
    throw err;
  }

  if (!stored) {
    if (storageKey) {
      await deletePrivateBlob("caderno-library", storageKey).catch(() => {});
    }
    return new Response(null, { status: 413 });
  }

  return Response.json({ id });
}
