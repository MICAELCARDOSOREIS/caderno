import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  COOKIE, TTL, db, getSession, hashPassword, issueSession, revoke, snapshot, validMutation,
} from "@/shared/server/session";

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export function GET(request: NextRequest) {
  const account = getSession(request);
  if (!account) return error("Entre novamente.", 401);
  return NextResponse.json(snapshot(account), { headers: { "Cache-Control": "private, no-store" } });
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

  const database = db();
  database.prepare("DELETE FROM attempts WHERE expires <= ?").run(Date.now());
  const attempt = database.prepare(`
    INSERT INTO attempts VALUES (?, 1, ?)
    ON CONFLICT(email) DO UPDATE SET count = count + 1 RETURNING count
  `).get(email, Date.now() + 600000);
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

  const row = database.prepare("SELECT * FROM users WHERE email = ?").get(email);
  const salt = !name && row ? String(row.salt) : randomBytes(16).toString("hex");
  const hash = await hashPassword(password, salt);
  const id = name ? randomUUID() : String(row?.id);
  if (name) {
    const result = database.prepare(
      "INSERT INTO users(id, email, name, salt, hash) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING"
    ).run(id, email, name, salt, hash);
    if (!result.changes) return error("E-mail já cadastrado.", 409);
  } else if (!row || !timingSafeEqual(hash, row.hash as Uint8Array)) {
    return error("E-mail ou senha incorretos.", 401);
  }
  database.prepare("DELETE FROM attempts WHERE email = ?").run(email);
  const token = issueSession(request, id);
  const response = NextResponse.json(snapshot({ id, email, name: name || String(row?.name) }));
  response.cookies.set(COOKIE, token, {
    path: "/", httpOnly: true, sameSite: "lax", maxAge: TTL,
    secure: request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
  });
  return response;
}

export function DELETE(request: NextRequest) {
  if (!validMutation(request)) return error("Requisição inválida.", 403);
  revoke(request);
  const response = new NextResponse(null, { status: 204 });
  response.cookies.delete(COOKIE);
  return response;
}
