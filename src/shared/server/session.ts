import { createHash, randomBytes, scrypt } from "node:crypto";
import type { NextRequest } from "next/server";
import type { CadernoState } from "@/shared/types/domain";
import { decryptAtRest } from "./crypto";
import { getDb, type DbQueryClient } from "./db";

export { getDb };

export const COOKIE = "caderno_session";
export const TTL = 7 * 86400;
export interface Account { id: string; email: string; name: string }

export function hashPassword(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 ** 2 },
      (error, hash) => error ? reject(error) : resolve(hash));
  });
}

export function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getSession(request: NextRequest): Promise<Account | null> {
  const token = request.cookies.get(COOKIE)?.value;
  if (!token) return null;
  const database = await getDb();
  const row = await database.get(
    `SELECT users.id, users.email, users.name
     FROM users JOIN sessions ON users.id = sessions.user_id
     WHERE sessions.digest = ? AND sessions.expires > ?`,
    [digest(token), Date.now()],
  );
  return row ? { id: String(row.id), email: String(row.email), name: String(row.name) } : null;
}

export async function revoke(request: NextRequest): Promise<void> {
  const token = request.cookies.get(COOKIE)?.value;
  if (!token) return;
  const database = await getDb();
  await database.run("DELETE FROM sessions WHERE digest = ?", [digest(token)]);
}

export async function issueSession(request: NextRequest, id: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await revoke(request);
  const database = await getDb();
  await database.run("DELETE FROM sessions WHERE expires <= ?", [Date.now()]);
  await database.run(
    "INSERT INTO sessions(digest, user_id, expires) VALUES (?, ?, ?)",
    [digest(token), id, Date.now() + TTL * 1000],
  );
  return token;
}

export async function snapshot(
  { id, name, email }: Account,
  client?: DbQueryClient,
): Promise<{ state: CadernoState; revision: number }> {
  const database = client ?? (await getDb());
  const record = await database.get("SELECT data, revision FROM users WHERE id = ?", [id]);
  if (!record) {
    throw new Error("Conta não encontrada.");
  }
  const state: CadernoState = record.data ? JSON.parse(decryptAtRest(String(record.data))) : {
    tasks: [], habits: [], ideas: [], goals: [], spaces: [], conversations: [], library: [],
    focus: { priorityTitle: "", priorityDescription: "", durationMinutes: 25 },
  };
  state.user = { name, email, authenticated: true };
  return { state, revision: Number(record.revision) };
}

export function validMutation(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  return (!site || site === "same-origin" || site === "none") &&
    request.headers.get("content-type")?.split(";")[0] === "application/json";
}
