import { createHash, randomBytes, scrypt } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { NextRequest } from "next/server";
import type { CadernoState } from "@/shared/types/domain";
import { decryptAtRest } from "./crypto";

export const COOKIE = "caderno_session";
export const TTL = 7 * 86400;
export interface Account { id: string; email: string; name: string }

let connection: DatabaseSync | undefined;

export function db() {
  if (connection) return connection;
  const path = process.env.CADERNO_DB_PATH || ".data/caderno.sqlite";
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(path);
  database.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      salt TEXT NOT NULL, hash BLOB NOT NULL, data TEXT, revision INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS versions (owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, revision INTEGER NOT NULL, saved INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(owner,revision));
    CREATE TABLE IF NOT EXISTS recycled (owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, item TEXT NOT NULL, saved INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(owner,kind,item));
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS mcp_access (user_id TEXT PRIMARY KEY REFERENCES users(id), digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL, can_read INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS mcp_drafts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), created INTEGER NOT NULL, plan TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts (
      email TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL
    );
  `);
  connection = database;
  return connection;
}

export function hashPassword(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 ** 2 },
      (error, hash) => error ? reject(error) : resolve(hash));
  });
}

export function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function getSession(request: NextRequest): Account | null {
  const token = request.cookies.get(COOKIE)?.value;
  if (!token) return null;
  const row = db().prepare(`
    SELECT id, email, name FROM users JOIN sessions ON users.id = sessions.user_id
    WHERE digest = ? AND expires > ?
  `).get(digest(token), Date.now());
  return row ? { id: String(row.id), email: String(row.email), name: String(row.name) } : null;
}

export function revoke(request: NextRequest) {
  const token = request.cookies.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE digest = ?").run(digest(token));
}

export function issueSession(request: NextRequest, id: string) {
  const token = randomBytes(32).toString("hex");
  revoke(request);
  db().prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now());
  db().prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(digest(token), id, Date.now() + TTL * 1000);
  return token;
}

export function snapshot({ id, name, email }: Account) {
  const record = db().prepare("SELECT data, revision FROM users WHERE id = ?").get(id)!;
  const state: CadernoState = record.data ? JSON.parse(decryptAtRest(String(record.data))) : {
    tasks: [], habits: [], ideas: [], goals: [], spaces: [], conversations: [], library: [],
    focus: { priorityTitle: "", priorityDescription: "", durationMinutes: 25 },
  };
  state.user = { name, email, authenticated: true };
  return { state, revision: record.revision };
}

export function validMutation(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  return (!site || site === "same-origin" || site === "none") &&
    request.headers.get("content-type")?.split(";")[0] === "application/json";
}
