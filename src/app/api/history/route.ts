import type { NextRequest } from "next/server";
import { getDb, getSession, validMutation } from "@/shared/server/session";
import { decryptAtRest } from "@/shared/server/crypto";

export async function GET(request: NextRequest) {
  const account = await getSession(request);
  if (!account) return new Response(null, { status: 401 });
  const database = await getDb();
  const params = request.nextUrl.searchParams;
  const options = { headers: { "Cache-Control": "private, no-store" } };
  if (params.has("revision") || params.has("item")) {
    let row: { data?: string } | undefined;
    if (params.has("revision")) {
      const rev = Number(params.get("revision"));
      if (!Number.isInteger(rev) || rev < 0) return new Response(null, { status: 404 });
      row = await database.get<{ data: string }>(
        "SELECT data FROM versions WHERE owner = ? AND revision = ?",
        [account.id, rev],
      );
    } else {
      row = await database.get<{ data: string }>(
        "SELECT data FROM recycled WHERE owner = ? AND kind = ? AND item = ?",
        [account.id, params.get("kind"), params.get("item")],
      );
    }
    if (!row) return new Response(null, { status: 404 });
    return Response.json({ email: account.email, data: JSON.parse(decryptAtRest(String(row.data))) }, options);
  }
  const versionsRaw = await database.all<{ revision: number | string; saved: number | string }>(
    "SELECT revision, saved FROM versions WHERE owner = ? ORDER BY revision DESC",
    [account.id],
  );
  const versions = versionsRaw.map((row) => ({
    revision: Number(row.revision),
    saved: Number(row.saved),
  }));
  const trashRaw = await database.all<{ kind: string; item: string; saved: number | string; data: string }>(
    "SELECT kind, item, saved, data FROM recycled WHERE owner = ? ORDER BY saved DESC",
    [account.id],
  );
  const trash = trashRaw.map(({ data, saved, ...row }) => ({
    ...row,
    saved: Number(saved),
    title: ((entry) => entry.title ?? entry.name)(JSON.parse(decryptAtRest(String(data)))),
  }));
  return Response.json({ email: account.email, versions, trash }, options);
}

export async function DELETE(request: NextRequest) {
  const account = await getSession(request);
  if (!account || !validMutation(request)) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (body?.email !== account.email || typeof body.kind !== "string" || typeof body.item !== "string") return new Response(null, { status: 400 });
  const database = await getDb();
  await database.run(
    "DELETE FROM recycled WHERE owner = ? AND kind = ? AND item = ?",
    [account.id, body.kind, body.item],
  );
  return new Response(null, { status: 204 });
}
