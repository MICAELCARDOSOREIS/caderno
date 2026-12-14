import type { NextRequest } from "next/server";
import { db, getSession, validMutation } from "@/shared/server/session";
import { encryptAtRest, decryptAtRest } from "@/shared/server/crypto";

function storage() {
  const conn = db();
  conn.exec("CREATE TABLE IF NOT EXISTS chat_memory(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL)");
  return conn;
}
export function GET(request: NextRequest) {
  const account = getSession(request);
  if (!account) return new Response(null, { status: 401 });
  const row = storage().prepare("SELECT body FROM chat_memory WHERE owner=?").get(account.id);
  return Response.json({ memory: row ? decryptAtRest(String(row.body)) : "" }, { headers: { "Cache-Control": "no-store" } });
}
export async function PUT(request: NextRequest) {
  const account = getSession(request);
  if (!account || !validMutation(request)) return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  if (data?.email !== account.email || typeof data.memory !== "string" || data.memory.length > 1500)
    return new Response(null, { status: 400 });
  const value = data.memory.trim();
  if (value) storage().prepare("INSERT OR REPLACE INTO chat_memory(owner,body) VALUES(?,?)").run(account.id,encryptAtRest(value));
  else storage().prepare("DELETE FROM chat_memory WHERE owner=?").run(account.id);
  return Response.json({ memory:value });
}
