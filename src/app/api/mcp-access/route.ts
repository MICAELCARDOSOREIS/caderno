import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getDb, digest, getSession, hashPassword, validMutation } from "@/shared/server/session";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";

const denied = () => new Response(null, { status: 403 });
const reply = (data: unknown) => Response.json(data, { headers: { "Cache-Control": "no-store" } });

export async function GET(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return denied();
  const database = await getDb();
  const accessRow = await database.get<{ expires: number | string; can_read: number | string }>(
    "SELECT expires, can_read FROM mcp_access WHERE user_id = ? AND expires > ?",
    [user.id, Date.now()],
  );
  const access = accessRow
    ? { expires: Number(accessRow.expires), can_read: Number(accessRow.can_read) }
    : null;
  const drafts = await database.all<{ id: string; created: number | string; plan: string }>(
    "SELECT id, created, plan FROM mcp_drafts WHERE user_id = ? AND created > ? ORDER BY created DESC",
    [user.id, Date.now() - 86400000],
  );
  return reply({
    access,
    drafts: drafts.map(row => ({
      id: String(row.id),
      created: Number(row.created),
      plan: JSON.parse(String(row.plan)),
    })),
  });
}

export async function POST(request: NextRequest) {
  const user = await getSession(request);
  if (!user || !validMutation(request)) return denied();
  const body = await request.json().catch(() => null);
  const database = await getDb();
  if (body?.action === "discard" && typeof body.id === "string") {
    await database.run("DELETE FROM mcp_drafts WHERE user_id = ? AND id = ?", [user.id, body.id]);
    return reply({ ok: true });
  }
  if (body?.action === "revoke") {
    await database.run("DELETE FROM mcp_access WHERE user_id = ?", [user.id]);
    await database.run("DELETE FROM mcp_drafts WHERE user_id = ?", [user.id]);
    return reply({ ok: true });
  }
  if (body?.action !== "issue" || typeof body.password !== "string" || body.password.length > 256) return denied();
  const rl = await consumeRateLimit({ key: `mcp-issue:${user.id}`, limit: 10, windowMs: 600_000 });
  if (!rl.allowed) return tooManyRequestsResponse(rl);
  const row = await database.get<{ salt: string; hash: Uint8Array | Buffer }>(
    "SELECT salt, hash FROM users WHERE id = ?",
    [user.id],
  );
  if (!row) return denied();
  const proof = await hashPassword(body.password, String(row.salt));
  if (!timingSafeEqual(proof, Buffer.from(row.hash)) || (await getSession(request))?.id !== user.id) return denied();
  const token = "cad_" + randomBytes(32).toString("hex");
  const expires = Date.now() + 30 * 86400000;
  await database.run(
    `INSERT INTO mcp_access(user_id, digest, expires, can_read) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       digest = excluded.digest,
       expires = excluded.expires,
       can_read = excluded.can_read`,
    [user.id, digest(token), expires, body.mode === "full" ? 2 : body.read === true ? 1 : 0],
  );
  return reply({ token, expires });
}
