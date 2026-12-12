import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { db, digest, getSession, hashPassword, validMutation } from "@/shared/server/session";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";

const invalid = () => new Response(null, { status: 400 });

export async function POST(request: NextRequest) {
  if (!validMutation(request)) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (typeof body?.password !== "string" || body.password.length < 8 || body.password.length > 256) return invalid();
  const database = db();
  database.exec("CREATE TABLE IF NOT EXISTS recovery (user_id TEXT PRIMARY KEY REFERENCES users(id), digest TEXT UNIQUE NOT NULL)");
  if (body.action === "issue") {
    const user = getSession(request);
    if (!user) return new Response(null, { status: 401 });
    const rl = consumeRateLimit({ key: `recovery-issue:${user.id}`, limit: 10, windowMs: 600_000 });
    if (!rl.allowed) return tooManyRequestsResponse(rl);
    const row = database.prepare("SELECT hash, salt FROM users WHERE id=?").get(user.id)!;
    const proof = await hashPassword(body.password, String(row.salt));
    if (!timingSafeEqual(proof, row.hash as Uint8Array) || getSession(request)?.id !== user.id) return invalid();
    const code = randomBytes(20).toString("hex");
    database.prepare("INSERT OR REPLACE INTO recovery VALUES (?,?)").run(user.id, digest(code));
    return Response.json({ code }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.action !== "reset" || typeof body.email !== "string" ||
      typeof body.code !== "string" || !/^[a-f0-9]{40}$/.test(body.code)) return invalid();
  const normalizedEmail = body.email.trim().toLowerCase();
  const rl = consumeRateLimit({ key: `recovery-reset:${normalizedEmail}`, limit: 10, windowMs: 600_000 });
  if (!rl.allowed) return tooManyRequestsResponse(rl);
  const token = digest(body.code);
  const account = database.prepare(
    "SELECT id,email FROM users JOIN recovery ON users.id=recovery.user_id WHERE email=? AND digest=?"
  ).get(normalizedEmail, token);
  if (!account) return invalid();
  const salt = randomBytes(16).toString("hex");
  const hash = await hashPassword(body.password, salt);
  database.exec("BEGIN IMMEDIATE");
  try {
    const consumed = database.prepare("DELETE FROM recovery WHERE user_id=? AND digest=?").run(account.id, token);
    if (!consumed.changes) {
      database.exec("ROLLBACK");
      return invalid();
    }
    database.prepare("UPDATE users SET salt=?,hash=? WHERE id=?").run(salt, hash, account.id);
    database.prepare("DELETE FROM sessions WHERE user_id=?").run(account.id);
    database.prepare("DELETE FROM mcp_access WHERE user_id=?").run(account.id);
    database.prepare("DELETE FROM mcp_drafts WHERE user_id=?").run(account.id);
    database.prepare("DELETE FROM attempts WHERE email=?").run(account.email);
    database.exec("COMMIT");
    return new Response(null, { status: 204 });
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
