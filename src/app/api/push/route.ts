import type { NextRequest } from "next/server";
import { z } from "zod";
import { COOKIE, digest, getSession, validMutation } from "@/shared/server/session";
import { keys, pushStore } from "@/shared/server/push";
import { encryptAtRest } from "@/shared/server/crypto";

const subscription = z.object({
  endpoint:z.string().max(2048).url().refine(value => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password &&
      ["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com"].includes(url.hostname);
  }),
  keys:z.object({ auth:z.string().regex(/^[\w-]{22}$/), p256dh:z.string().regex(/^[\w-]{87}$/) }),
});
export function GET(request: NextRequest) {
  if (!getSession(request)) return new Response(null,{status:401});
  const enabled = !!pushStore().prepare("SELECT 1 FROM push_devices WHERE session=?").get(digest(request.cookies.get(COOKIE)!.value));
  return Response.json({ enabled, key:keys().publicKey },{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request: NextRequest) {
  if (!getSession(request) || !validMutation(request)) return new Response(null,{status:403});
  const session = digest(request.cookies.get(COOKIE)!.value);
  const input = await request.json().catch(() => null);
  const conn = pushStore();
  if (input?.disable === true) conn.prepare("DELETE FROM push_devices WHERE session=?").run(session);
  else {
    const parsed = subscription.safeParse(input);
    if (!parsed.success) return new Response(null,{status:400});
    conn.prepare("INSERT OR REPLACE INTO push_devices(endpoint,session,subscription) VALUES(?,?,?)")
      .run(digest(parsed.data.endpoint),session,encryptAtRest(JSON.stringify(parsed.data)));
  }
  return Response.json({ok:true});
}
