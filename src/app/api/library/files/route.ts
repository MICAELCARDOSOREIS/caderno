import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import {
  deletePrivateBlob,
  downloadPrivateBlob,
  isSupabaseStorageEnabled,
  makeStorageKey,
  uploadPrivateBlob,
} from "@/shared/server/blob-storage";
import { getDb, getSession, snapshot, validMutation } from "@/shared/server/session";
import { purgeableLibraryFileIds, purgeableLibraryItemIds } from "@/shared/lib/library-trash";
import { saveVersionInLockedTransaction } from "@/shared/server/history";
import { z } from "zod";

const MAX_FILE_BYTES = 15 * 1024 ** 2;
const MAX_ACCOUNT_QUOTA_BYTES = 150 * 1024 ** 2;
const HEX_64 = /^[0-9a-f]{64}$/;
const purgeRequestSchema = z.object({
  ids: z.array(z.string().regex(HEX_64)).max(1000),
  revision: z.number().int().nonnegative(),
});

class FilePurgeFailure extends Error {
  constructor(readonly id: string) {
    super(`Falha ao remover anexo ${id}.`);
  }
}

export async function GET(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const database = await getDb();
  if (!id) {
    const [{ state }, usage] = await Promise.all([
      snapshot(user),
      database.get<{ used?: number | string; count?: number | string }>(
        "SELECT COALESCE(SUM(size_bytes), 0) AS used, COUNT(*) AS count FROM library_files WHERE owner = ?",
        [user.id],
      ),
    ]);
    const reclaimableIds = purgeableLibraryFileIds(state.library ?? []);
    let reclaimableBytes = 0;
    if (reclaimableIds.size) {
      const placeholders = [...reclaimableIds].map(() => "?").join(",");
      const reclaimable = await database.get<{ bytes?: number | string }>(
        `SELECT COALESCE(SUM(size_bytes), 0) AS bytes FROM library_files WHERE owner = ? AND id IN (${placeholders})`,
        [user.id, ...reclaimableIds],
      );
      reclaimableBytes = Number(reclaimable?.bytes ?? 0);
    }
    return Response.json({
      usedBytes: Number(usage?.used ?? 0),
      fileCount: Number(usage?.count ?? 0),
      reclaimableBytes,
      quotaBytes: MAX_ACCOUNT_QUOTA_BYTES,
    });
  }
  if (!HEX_64.test(id)) return new Response(null, { status: 404 });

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

export async function DELETE(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  if (!validMutation(request) || request.headers.get("x-library-account") !== encodeURIComponent(user.email)) {
    return new Response(null, { status: 403 });
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > 80 * 1024) return new Response(null, { status: 413 });
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 80 * 1024) return new Response(null, { status: 413 });
    body = JSON.parse(raw) as unknown;
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = purgeRequestSchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });
  const requestedIds = [...new Set(parsed.data.ids)];
  const { revision } = parsed.data;
  const database = await getDb();
  let outcome: {
    kind: "done";
    state: Awaited<ReturnType<typeof snapshot>>["state"];
    revision: number;
    deletedIds: string[];
  } | { kind: "conflict"; invalidIds: string[] };
  try {
    outcome = await database.transaction(async tx => {
      await tx.lock(`account:${user.id}`);
      const current = await snapshot(user, tx);
      if (current.revision !== revision) {
        return { kind: "conflict" as const, invalidIds: requestedIds };
      }

      const purgeableItems = purgeableLibraryItemIds(current.state.library ?? []);
      const purgeableFiles = purgeableLibraryFileIds(current.state.library ?? []);
      const invalidIds = requestedIds.filter(id => !purgeableFiles.has(id));
      const unrequestedIds = [...purgeableFiles].filter(id => !requestedIds.includes(id));
      if (invalidIds.length || unrequestedIds.length) {
        return { kind: "conflict" as const, invalidIds: [...new Set([...invalidIds, ...unrequestedIds])] };
      }

      const nextState = {
        ...current.state,
        library: current.state.library.filter(item => !purgeableItems.has(item.id)),
      };
      const deletedIds: string[] = [];
      for (const id of requestedIds) {
        const row = await tx.get<{ storage_key: string | null }>(
          "SELECT storage_key FROM library_files WHERE owner = ? AND id = ?",
          [user.id, id],
        );
        if (!row) continue;
        if (row.storage_key) {
          try {
            await deletePrivateBlob("caderno-library", String(row.storage_key));
          } catch {
            throw new FilePurgeFailure(id);
          }
        }
        await tx.run("DELETE FROM library_files WHERE owner = ? AND id = ?", [user.id, id]);
        deletedIds.push(id);
      }
      if (!(await saveVersionInLockedTransaction(tx, user, nextState, revision))) {
        return { kind: "conflict" as const, invalidIds: requestedIds };
      }
      return { kind: "done" as const, state: nextState, revision: revision + 1, deletedIds };
    });
  } catch (error) {
    if (error instanceof FilePurgeFailure) {
      return Response.json({ failedIds: [error.id] }, { status: 503 });
    }
    throw error;
  }

  if (outcome.kind === "conflict") {
    return Response.json({ invalidIds: outcome.invalidIds }, { status: 409 });
  }
  return Response.json({
    deletedIds: outcome.deletedIds,
    state: outcome.state,
    revision: outcome.revision,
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
