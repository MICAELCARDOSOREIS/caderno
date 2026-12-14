import { generateVAPIDKeys, sendNotification } from "web-push";
import { getDb } from "./session";
import { decryptAtRest, encryptAtRest } from "./crypto";
import { getTodayISO } from "../lib/date";
import type { CadernoState } from "../types/domain";

export async function keys() {
  const conn = await getDb();
  let row = await conn.get<{ public: string; private: string }>(
    "SELECT public, private FROM push_keys WHERE id = 1",
  );
  if (!row) {
    const pair = generateVAPIDKeys();
    await conn.run(
      "INSERT INTO push_keys(id, public, private) VALUES (1, ?, ?) ON CONFLICT (id) DO NOTHING",
      [pair.publicKey, encryptAtRest(pair.privateKey)],
    );
    row = (await conn.get<{ public: string; private: string }>(
      "SELECT public, private FROM push_keys WHERE id = 1",
    ))!;
  }
  return { publicKey: String(row.public), privateKey: decryptAtRest(String(row.private)) };
}

export function reminder(state: CadernoState, now: Date) {
  const day = getTodayISO(now);
  const hour = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const count = state.tasks.filter(t => t.date === day && t.time === hour && !t.completed).length;
  const messages: string[] = [];
  if (count) messages.push(count === 1 ? "Uma tarefa agendada para agora." : count + " tarefas agendadas para agora.");
  if (hour === "19:00" && state.habits.some(h => h.frequency === "Diário" && !(h.dates?.includes(day) ?? h.completedToday)))
    messages.push("Há hábitos pendentes para hoje.");
  if (hour === "09:00" && now.toLocaleDateString("en-US", { timeZone: "America/Sao_Paulo", weekday: "short" }) === "Mon" &&
      state.goals.some(g => g.current < g.target)) messages.push("Revise suas metas da semana.");
  return messages.join(" ");
}

export async function notifyDue(now = new Date()) {
  const conn = await getDb();
  const minute = now.toISOString().slice(0, 16);
  await conn.run(
    "DELETE FROM push_devices WHERE session NOT IN (SELECT digest FROM sessions WHERE expires > ?)",
    [now.getTime()],
  );
  const rows = await conn.all<{ endpoint: string; subscription: string; data: string }>(
    `SELECT p.endpoint, p.subscription, u.data
     FROM push_devices p
     JOIN sessions s ON p.session = s.digest
     JOIN users u ON s.user_id = u.id
     WHERE u.data IS NOT NULL AND (p.last IS NULL OR p.last <> ?)`,
    [minute],
  );
  if (!rows.length) return;
  const vapid = await keys();
  for (const row of rows) {
    try {
      const body = reminder(JSON.parse(decryptAtRest(String(row.data))), now);
      if (!body) continue;
      const updated = await conn.run(
        "UPDATE push_devices SET last = ? WHERE endpoint = ? AND (last IS NULL OR last <> ?)",
        [minute, String(row.endpoint), minute],
      );
      if (!updated.changes) continue;
      await sendNotification(JSON.parse(decryptAtRest(String(row.subscription))), JSON.stringify({ body }), {
        TTL: 300,
        timeout: 8000,
        vapidDetails: { subject: process.env.CADERNO_PUSH_SUBJECT || "https://localhost", ...vapid },
      });
    } catch (error) {
      if ([404, 410].includes((error as { statusCode?: number }).statusCode ?? 0)) {
        await conn.run("DELETE FROM push_devices WHERE endpoint = ?", [String(row.endpoint)]);
      } else {
        console.warn("Não foi possível entregar um lembrete.");
      }
    }
  }
}
