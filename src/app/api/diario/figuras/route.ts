import type { NextRequest } from "next/server";
import { getSession } from "@/shared/server/session";
import { listUserStickers } from "@/shared/server/stickers-store";

export async function GET(request: NextRequest) {
  const user = getSession(request);
  if (!user) return new Response(null, { status: 401 });
  return Response.json(
    { stickers: listUserStickers(user.id) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
