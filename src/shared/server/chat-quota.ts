import { chatLimit } from "@/shared/lib/chat-models";
import { getDb } from "./session";

export interface ChatQuotaResult {
  limit: number;
  remaining: number;
  retry: number;
  resetAt: number;
}

// Todas as contas e modelos que usam a chave do servidor compartilham esta cota.
// Reservar antes da chamada evita ultrapassar a cota enquanto outras respostas ainda estão em trânsito.
export async function reserveChatCall(now = Date.now()): Promise<ChatQuotaResult> {
  const database = await getDb();
  return database.transaction(async (tx) => {
    await tx.lock("chat_calls");
    await tx.run("DELETE FROM chat_calls WHERE at <= ?", [now - 60000]);
    const row = await tx.get<{ used?: number | string; oldest?: number | string | null }>(
      "SELECT COUNT(*) AS used, MIN(at) AS oldest FROM chat_calls",
    );
    const used = Number(row?.used ?? 0);
    const oldest = row?.oldest != null ? Number(row.oldest) : now;
    if (used < chatLimit) {
      await tx.run("INSERT INTO chat_calls(at) VALUES (?)", [now]);
    }
    const resetMs = (used === 0 ? now : oldest) + 60000;
    return {
      limit: chatLimit,
      remaining: Math.max(0, chatLimit - used - 1),
      retry: used < chatLimit ? 0 : Math.max(1, Math.ceil((resetMs - now) / 1000)),
      resetAt: Math.ceil(resetMs / 1000),
    };
  });
}
