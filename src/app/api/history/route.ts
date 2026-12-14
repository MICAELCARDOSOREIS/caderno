import type { NextRequest } from "next/server";
import { db, getSession, validMutation } from "@/shared/server/session";
import { decryptAtRest } from "@/shared/server/crypto";

export function GET(request: NextRequest) {
  const account = getSession(request);
  if (!account) return new Response(null, { status: 401 });
  const params = request.nextUrl.searchParams;
  const options = { headers: { "Cache-Control": "private, no-store" } };
  if (params.has("revision") || params.has("item")) {
    const row = params.has("revision")
      ? db().prepare("SELECT data FROM versions WHERE owner=? AND revision=?").get(account.id, params.get("revision"))
      : db().prepare("SELECT data FROM recycled WHERE owner=? AND kind=? AND item=?").get(account.id, params.get("kind"), params.get("item"));
    if (!row) return new Response(null, { status: 404 });
    return Response.json({ email: account.email, data: JSON.parse(decryptAtRest(String(row.data))) }, options);
  }
  const versions = db().prepare("SELECT revision,saved FROM versions WHERE owner=? ORDER BY revision DESC").all(account.id);
  const trash = db().prepare("SELECT kind,item,saved,data FROM recycled WHERE owner=? ORDER BY saved DESC").all(account.id)
    .map(({ data, ...row }) => ({ ...row, title: ((entry) => entry.title ?? entry.name)(JSON.parse(decryptAtRest(String(data)))) }));
  return Response.json({ email: account.email, versions, trash }, options);
}

export async function DELETE(request: NextRequest) {
  const account = getSession(request);
  if (!account || !validMutation(request)) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (body?.email !== account.email || typeof body.kind !== "string" || typeof body.item !== "string") return new Response(null, { status: 400 });
  db().prepare("DELETE FROM recycled WHERE owner=? AND kind=? AND item=?").run(account.id, body.kind, body.item);
  return new Response(null, { status: 204 });
}
