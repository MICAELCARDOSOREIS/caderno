import { chatLimit } from "@/shared/lib/chat-models";
import { db } from "./session";

export interface ChatQuotaResult {
  limit: number;
  remaining: number;
  retry: number;
  resetAt: number;
}

// Todas as contas e modelos que usam a chave do servidor compartilham esta cota.
// Reservar antes da chamada evita ultrapassar a cota enquanto outras respostas ainda estão em trânsito.
export function reserveChatCall(now = Date.now()): ChatQuotaResult {
  const database = db();
  database.exec("CREATE TABLE IF NOT EXISTS chat_calls (at INTEGER NOT NULL)");
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM chat_calls WHERE at <= ?").run(now - 60000);
    const row = database.prepare("SELECT COUNT(*) AS used, MIN(at) AS oldest FROM chat_calls").get()!;
    const used = Number(row.used);
    const oldest = row.oldest != null ? Number(row.oldest) : now;
    if (used < chatLimit) database.prepare("INSERT INTO chat_calls VALUES (?)").run(now);
    database.exec("COMMIT");
    const resetMs = (used === 0 ? now : oldest) + 60000;
    return {
      limit: chatLimit,
      remaining: Math.max(0, chatLimit - used - 1),
      retry: used < chatLimit ? 0 : Math.max(1, Math.ceil((resetMs - now) / 1000)),
      resetAt: Math.ceil(resetMs / 1000),
    };
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
