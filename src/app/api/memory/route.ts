import type { NextRequest } from "next/server";
import { getDb, getSession, validMutation } from "@/shared/server/session";
import { encryptAtRest, decryptAtRest } from "@/shared/server/crypto";

export async function GET(request: NextRequest) {
  const account = await getSession(request);
  if (!account) return new Response(null, { status: 401 });
  const database = await getDb();
  const row = await database.get<{ body: string }>(
    "SELECT body FROM chat_memory WHERE owner = ?",
    [account.id],
  );
  return Response.json(
    { memory: row ? decryptAtRest(String(row.body)) : "" },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PUT(request: NextRequest) {
  const account = await getSession(request);
  if (!account || !validMutation(request)) return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  if (data?.email !== account.email || typeof data.memory !== "string" || data.memory.length > 1500)
    return new Response(null, { status: 400 });
  const value = data.memory.trim();
  const database = await getDb();
  if (value) {
    await database.run(
      `INSERT INTO chat_memory(owner, body) VALUES (?, ?)
       ON CONFLICT(owner) DO UPDATE SET body = excluded.body`,
      [account.id, encryptAtRest(value)],
    );
  } else {
    await database.run("DELETE FROM chat_memory WHERE owner = ?", [account.id]);
  }
  return Response.json({ memory: value });
}
