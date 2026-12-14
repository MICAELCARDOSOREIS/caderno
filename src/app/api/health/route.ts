import { getDb } from "@/shared/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const database = await getDb();
    await database.get("SELECT revision FROM users LIMIT 1");
    return Response.json({ ready: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ready: false }, { status: 503 });
  }
}
