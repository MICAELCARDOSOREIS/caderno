import { workspaceBlockSchema } from "@/shared/lib/workspace-block";
import { artSchema, diarySchema, journalsSchema } from "@/shared/types/diary";
import type { NextRequest } from "next/server";
import { getSession, validMutation } from "@/shared/server/session";
import { saveVersion } from "@/shared/server/history";

export async function PUT(request: NextRequest) {
  if (!validMutation(request)) return new Response(null, { status: 403 });
  const account = await getSession(request);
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
  if (!diarySchema.safeParse(state.diary).success || !journalsSchema.safeParse(state.journals).success) return new Response(null, { status: 400 });
  const lists = ["tasks", "habits", "ideas", "goals", "spaces", "conversations", "library"];
  if (!Number.isSafeInteger(payload.revision) || !state.focus || typeof state.focus !== "object" ||
      lists.some(key => !Array.isArray(state[key]))) return new Response(null, { status: 400 });

  if (lists.some(key => state[key].some((item: { id?: unknown }) => typeof item?.id !== "string"))) {
    return new Response(null, { status: 400 });
  }
  if (state.library.some((item: { block?:unknown }) => item.block !== undefined && !workspaceBlockSchema.safeParse(item.block).success)) return new Response(null, { status: 400 });
  for (const conversation of state.conversations) {
    if (Array.isArray(conversation.messages) && conversation.messages.some((message: {art?:unknown}) =>
      message?.art !== undefined && !artSchema.safeParse(message.art).success)) return new Response(null, { status: 400 });
  }
  if (!(await saveVersion(account, state, payload.revision))) return new Response(null, { status: 409 });
  return Response.json({ revision: payload.revision + 1 });
}
