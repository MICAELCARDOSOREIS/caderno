import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  COOKIE, TTL, getDb, getSession, hashPassword, issueSession, revoke, snapshot, validMutation,
} from "@/shared/server/session";

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export async function GET(request: NextRequest) {
  const account = await getSession(request);
  if (!account) return error("Entre novamente.", 401);
  return NextResponse.json(await snapshot(account), { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  if (!validMutation(request)) return error("Requisição inválida.", 403);
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const password = body?.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" || password.length < 8 || password.length > 256 ||
      (body.name !== undefined && (!name || name.length > 120))) {
    return error("Confira seus dados e use uma senha de 8 a 256 caracteres.", 400);
  }

  const database = await getDb();
  await database.run("DELETE FROM attempts WHERE expires <= ?", [Date.now()]);
  const attempt = await database.get<{ count?: number | string }>(
    `INSERT INTO attempts(email, count, expires) VALUES (?, 1, ?)
     ON CONFLICT(email) DO UPDATE SET count = attempts.count + 1
     RETURNING count`,
    [email, Date.now() + 600000],
  );
  if (Number(attempt?.count) > 10) {
    return NextResponse.json(
      { error: "Tente novamente em 10 minutos." },
      {
        status: 429,
        headers: {
          "Retry-After": "600",
          "X-RateLimit-Limit": "10",
          "X-RateLimit-Remaining": "0",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const row = await database.get<{ id: string; name: string; salt: string; hash: Uint8Array | Buffer }>(
    "SELECT id, name, salt, hash FROM users WHERE email = ?",
    [email],
  );
  const salt = !name && row ? String(row.salt) : randomBytes(16).toString("hex");
  const hash = await hashPassword(password, salt);
  const id = name ? randomUUID() : String(row?.id);
  if (name) {
    const result = await database.run(
      "INSERT INTO users(id, email, name, salt, hash) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING",
      [id, email, name, salt, hash],
    );
    if (!result.changes) return error("E-mail já cadastrado.", 409);
  } else if (!row || !timingSafeEqual(hash, Buffer.from(row.hash))) {
    return error("E-mail ou senha incorretos.", 401);
  }
  await database.run("DELETE FROM attempts WHERE email = ?", [email]);
  const token = await issueSession(request, id);
  const response = NextResponse.json(await snapshot({ id, email, name: name || String(row?.name) }));
  response.cookies.set(COOKIE, token, {
    path: "/", httpOnly: true, sameSite: "lax", maxAge: TTL,
    secure: request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
  });
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!validMutation(request)) return error("Requisição inválida.", 403);
  await revoke(request);
  const response = new NextResponse(null, { status: 204 });
  response.cookies.delete(COOKIE);
  return response;
}
