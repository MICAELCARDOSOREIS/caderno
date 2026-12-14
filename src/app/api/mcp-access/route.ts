import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { db, digest, getSession, hashPassword, validMutation } from "@/shared/server/session";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";

const denied = () => new Response(null, { status: 403 });
const reply = (data: unknown) => Response.json(data, { headers: { "Cache-Control": "no-store" } });

export function GET(request: NextRequest) {
  const user = getSession(request);
  if (!user) return denied();
  const access = db().prepare("SELECT expires,can_read FROM mcp_access WHERE user_id=? AND expires>?").get(user.id, Date.now());
  const drafts = db().prepare("SELECT id,created,plan FROM mcp_drafts WHERE user_id=? AND created>? ORDER BY created DESC")
    .all(user.id, Date.now() - 86400000);
  return reply({ access: access ?? null, drafts: drafts.map(row => ({ ...row, plan: JSON.parse(String(row.plan)) })) });
}

export async function POST(request: NextRequest) {
  const user = getSession(request);
  if (!user || !validMutation(request)) return denied();
  const body = await request.json().catch(() => null);
  const database = db();
  if (body?.action === "discard" && typeof body.id === "string") {
    database.prepare("DELETE FROM mcp_drafts WHERE user_id=? AND id=?").run(user.id, body.id);
    return reply({ ok: true });
  }
  if (body?.action === "revoke") {
    database.prepare("DELETE FROM mcp_access WHERE user_id=?").run(user.id);
    database.prepare("DELETE FROM mcp_drafts WHERE user_id=?").run(user.id);
    return reply({ ok: true });
  }
  if (body?.action !== "issue" || typeof body.password !== "string" || body.password.length > 256) return denied();
  const rl = consumeRateLimit({ key: `mcp-issue:${user.id}`, limit: 10, windowMs: 600_000 });
  if (!rl.allowed) return tooManyRequestsResponse(rl);
  const row = database.prepare("SELECT salt,hash FROM users WHERE id=?").get(user.id)!;
  const proof = await hashPassword(body.password, String(row.salt));
  if (!timingSafeEqual(proof, row.hash as Uint8Array) || getSession(request)?.id !== user.id) return denied();
  const token = "cad_" + randomBytes(32).toString("hex");
  const expires = Date.now() + 30 * 86400000;
  database.prepare("INSERT OR REPLACE INTO mcp_access(user_id,digest,expires,can_read) VALUES (?,?,?,?)")
    .run(user.id, digest(token), expires, body.mode === "full" ? 2 : body.read === true ? 1 : 0);
  return reply({ token, expires });
}
