import type { NextRequest } from "next/server";
import { db, getSession, validMutation } from "@/shared/server/session";
import { encryptAtRest } from "@/shared/server/crypto";

export async function PUT(request: NextRequest) {
  if (!validMutation(request)) return new Response(null, { status: 403 });
  const account = getSession(request);
  if (!account) return new Response(null, { status: 401 });

  const raw = await request.text();
  if (Buffer.byteLength(raw) > 5_000_000) return new Response(null, { status: 413 });
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const state = payload?.state;
  // Uma aba que ficou aberta não pode gravar depois da troca de conta.
  if (state?.user?.email !== account.email) return new Response(null, { status: 403 });
  const lists = ["tasks", "habits", "ideas", "goals", "spaces", "conversations", "library"];
  if (!Number.isSafeInteger(payload.revision) || !state.focus || typeof state.focus !== "object" ||
      lists.some(key => !Array.isArray(state[key]))) return new Response(null, { status: 400 });

  const result = db().prepare(
    "UPDATE users SET data = ?, revision = revision + 1 WHERE id = ? AND revision = ?"
  ).run(encryptAtRest(JSON.stringify(state)), account.id, payload.revision);
  if (!result.changes) return new Response(null, { status: 409 });
  return Response.json({ revision: payload.revision + 1 });
}
