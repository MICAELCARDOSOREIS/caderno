import type { NextRequest } from "next/server";
import { db, getSession } from "@/shared/server/session";
import { createHash } from "node:crypto";

const limit = 15 * 1024 ** 2;
function files() {
  const connection = db();
  connection.exec(
    "CREATE TABLE IF NOT EXISTS library_files(owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, data BLOB NOT NULL, PRIMARY KEY(owner,id))",
  );
  return connection;
}

export async function GET(request: NextRequest) {
  const user = getSession(request);
  if (!user) return new Response(null, { status: 401 });
  const row = files()
    .prepare("SELECT data FROM library_files WHERE owner=? AND id=?")
    .get(user.id, request.nextUrl.searchParams.get("id")) as
    { data: Uint8Array } | undefined;
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "attachment",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest) {
  const user = getSession(request);
  if (!user) return new Response(null, { status: 401 });
  if (
    request.headers.get("x-library-account") !==
      encodeURIComponent(user.email) ||
    request.headers.get("sec-fetch-site") !== "same-origin"
  )
    return new Response(null, { status: 403 });
  const headerLength = request.headers.get("content-length");
  const declaredSize = headerLength !== null ? Number(headerLength) : null;
  if (declaredSize !== null && (!Number.isFinite(declaredSize) || declaredSize <= 0 || declaredSize > limit)) {
    return new Response(null, { status: 413 });
  }
  const data = Buffer.from(await request.arrayBuffer());
  if (!data.length) return new Response(null, { status: 400 });
  if (data.length > limit) return new Response(null, { status: 413 });
  if (declaredSize !== null && data.length !== declaredSize) {
    return new Response(null, { status: 400 });
  }
  const size = data.length;
  const id = createHash("sha256").update(data).digest("hex");
  const conn = files();
  const added = conn
    .prepare(
      "INSERT OR IGNORE INTO library_files SELECT ?,?,? WHERE (SELECT coalesce(sum(length(data)),0) FROM library_files WHERE owner=?) + ? <= ?",
    )
    .run(user.id, id, data, user.id, size, 150 * 1024 ** 2);
  if (
    !added.changes &&
    !conn
      .prepare("SELECT 1 FROM library_files WHERE owner=? AND id=?")
      .get(user.id, id)
  )
    return new Response(null, { status: 413 });
  return Response.json({ id });
}
