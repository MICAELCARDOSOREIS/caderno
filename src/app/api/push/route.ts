import type { NextRequest } from "next/server";
import { z } from "zod";
import { COOKIE, digest, getDb, getSession, validMutation } from "@/shared/server/session";
import { keys } from "@/shared/server/push";
import { encryptAtRest } from "@/shared/server/crypto";

const subscription = z.object({
  endpoint: z.string().max(2048).url().refine(value => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password &&
      ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"].includes(url.hostname);
  }),
  keys: z.object({ auth: z.string().regex(/^[\w-]{22}$/), p256dh: z.string().regex(/^[\w-]{87}$/) }),
});

export async function GET(request: NextRequest) {
  if (!(await getSession(request))) return new Response(null, { status: 401 });
  const conn = await getDb();
  const enabled = !!(await conn.get(
    "SELECT 1 FROM push_devices WHERE session = ?",
    [digest(request.cookies.get(COOKIE)!.value)],
  ));
  return Response.json(
    { enabled, key: (await keys()).publicKey },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!(await getSession(request)) || !validMutation(request)) return new Response(null, { status: 403 });
  const session = digest(request.cookies.get(COOKIE)!.value);
  const input = await request.json().catch(() => null);
  const conn = await getDb();
  if (input?.disable === true) {
    await conn.run("DELETE FROM push_devices WHERE session = ?", [session]);
  } else {
    const parsed = subscription.safeParse(input);
    if (!parsed.success) return new Response(null, { status: 400 });
    await conn.run(
      `INSERT INTO push_devices(endpoint, session, subscription) VALUES (?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         session = excluded.session,
         subscription = excluded.subscription`,
      [digest(parsed.data.endpoint), session, encryptAtRest(JSON.stringify(parsed.data))],
    );
  }
  return Response.json({ ok: true });
}
