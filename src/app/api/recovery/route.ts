import { randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { getDb, digest, getSession, hashPassword, validMutation } from "@/shared/server/session";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";

const invalid = () => new Response(null, { status: 400 });

export async function POST(request: NextRequest) {
  if (!validMutation(request)) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (typeof body?.password !== "string" || body.password.length < 8 || body.password.length > 256) return invalid();
  const database = await getDb();
  if (body.action === "issue") {
    const user = await getSession(request);
    if (!user) return new Response(null, { status: 401 });
    const rl = await consumeRateLimit({ key: `recovery-issue:${user.id}`, limit: 10, windowMs: 600_000 });
    if (!rl.allowed) return tooManyRequestsResponse(rl);
    const row = await database.get<{ hash: Uint8Array | Buffer; salt: string }>(
      "SELECT hash, salt FROM users WHERE id = ?",
      [user.id],
    );
    if (!row) return invalid();
    const proof = await hashPassword(body.password, String(row.salt));
    if (!timingSafeEqual(proof, Buffer.from(row.hash)) || (await getSession(request))?.id !== user.id) return invalid();
    const code = randomBytes(20).toString("hex");
    await database.run(
      `INSERT INTO recovery(user_id, digest) VALUES (?, ?)
       ON CONFLICT(user_id) DO UPDATE SET digest = excluded.digest`,
      [user.id, digest(code)],
    );
    return Response.json({ code }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.action !== "reset" || typeof body.email !== "string" ||
      typeof body.code !== "string" || !/^[a-f0-9]{40}$/.test(body.code)) return invalid();
  const normalizedEmail = body.email.trim().toLowerCase();
  const rl = await consumeRateLimit({ key: `recovery-reset:${normalizedEmail}`, limit: 10, windowMs: 600_000 });
  if (!rl.allowed) return tooManyRequestsResponse(rl);
  const token = digest(body.code);
  const account = await database.get<{ id: string; email: string }>(
    "SELECT users.id, users.email FROM users JOIN recovery ON users.id = recovery.user_id WHERE users.email = ? AND recovery.digest = ?",
    [normalizedEmail, token],
  );
  if (!account) return invalid();
  const salt = randomBytes(16).toString("hex");
  const hash = await hashPassword(body.password, salt);

  const ok = await database.transaction(async (tx) => {
    await tx.lock(`recovery:${account.id}`);
    const consumed = await tx.run(
      "DELETE FROM recovery WHERE user_id = ? AND digest = ?",
      [account.id, token],
    );
    if (!consumed.changes) return false;
    await tx.run("UPDATE users SET salt = ?, hash = ? WHERE id = ?", [salt, hash, account.id]);
    await tx.run("DELETE FROM sessions WHERE user_id = ?", [account.id]);
    await tx.run("DELETE FROM mcp_access WHERE user_id = ?", [account.id]);
    await tx.run("DELETE FROM mcp_drafts WHERE user_id = ?", [account.id]);
    await tx.run("DELETE FROM attempts WHERE email = ?", [account.email]);
    return true;
  });

  if (!ok) return invalid();
  return new Response(null, { status: 204 });
}
