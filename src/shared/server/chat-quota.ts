import { chatLimit } from "@/shared/lib/chat-models";
import { db } from "./session";

// Todas as contas e modelos usam a mesma chave. Reservar antes da chamada
// evita ultrapassar a cota enquanto outras respostas ainda estão em trânsito.
export function reserveChatCall(now = Date.now()) {
  const database = db();
  database.exec("CREATE TABLE IF NOT EXISTS chat_calls (at INTEGER NOT NULL)");
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM chat_calls WHERE at <= ?").run(now - 60000);
    const row = database.prepare("SELECT COUNT(*) AS used, MIN(at) AS oldest FROM chat_calls").get()!;
    const used = Number(row.used);
    if (used < chatLimit) database.prepare("INSERT INTO chat_calls VALUES (?)").run(now);
    database.exec("COMMIT");
    return {
      remaining: Math.max(0, chatLimit - used - 1),
      retry: used < chatLimit ? 0 : Math.max(1, Math.ceil((Number(row.oldest) + 60000 - now) / 1000)),
    };
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
