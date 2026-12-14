import type { NextRequest } from "next/server";
import { consumeRateLimit, tooManyRequestsResponse } from "@/shared/server/rate-limit";
import { getSession } from "@/shared/server/session";
import { deleteUserSticker, getUserSticker } from "@/shared/server/stickers-store";
import { stickerWebpToPng } from "@/shared/server/stickers";

function safeFilename(label: string, ext: string): string {
  const slug = label
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${slug || "figurinha-caderno"}.${ext}`;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  const wantPng = request.nextUrl.searchParams.get("format") === "png";
  const rl = await consumeRateLimit(
    wantPng
      ? { key: `sticker-png:${user.id}`, limit: 30, windowMs: 60_000 }
      : { key: `sticker-get:${user.id}`, limit: 240, windowMs: 60_000 },
  );
  if (!rl.allowed) return tooManyRequestsResponse(rl);
  const { id } = await context.params;
  const sticker = await getUserSticker(user.id, id);
  if (!sticker) return new Response(null, { status: 404 });

  const download = request.nextUrl.searchParams.get("download") === "1";

  const bytes = wantPng ? await stickerWebpToPng(sticker.data) : sticker.data;
  const contentType = wantPng ? "image/png" : sticker.mime;
  const ext = wantPng ? "png" : "webp";

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ...(download
        ? { "Content-Disposition": `attachment; filename="${safeFilename(sticker.label, ext)}"` }
        : {}),
    },
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSession(request);
  if (!user) return new Response(null, { status: 401 });
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return new Response(null, { status: 403 });
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return new Response(null, { status: 403 });
  }
  const rl = await consumeRateLimit({ key: `sticker-del:${user.id}`, limit: 30, windowMs: 60_000 });
  if (!rl.allowed) return tooManyRequestsResponse(rl);
  const { id } = await context.params;
  const deleted = await deleteUserSticker(user.id, id);
  return new Response(null, { status: deleted ? 204 : 404 });
}
