import { db } from "@/shared/server/session";
export const dynamic = "force-dynamic";
export function GET() {
  try {
    db().prepare("SELECT revision FROM users LIMIT 1").get();
    return Response.json({ ready: true },{ headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ ready:false },{status:503}); }
}
