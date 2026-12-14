import type { CadernoState } from "../types/domain";
import type { DiaryEntry } from "../types/diary";
import { db, snapshot } from "./session";
import { encryptAtRest } from "./crypto";

const groups = ["tasks", "habits", "ideas", "goals", "spaces", "conversations"] as const;
const DIARY_VERSION_COALESCE_MS = 120_000;

function countSheets(entries?: Record<string, DiaryEntry>): number {
  if (!entries) return 0;
  let total = 0;
  for (const entry of Object.values(entries)) {
    total += 1 + (entry.more?.length ?? 0);
  }
  return total;
}

function isDiaryIncrementalEdit(previous: CadernoState, next: CadernoState): boolean {
  const nonDiaryKeys = ["tasks", "habits", "ideas", "goals", "spaces", "conversations", "library", "focus", "links"] as const;
  for (const key of nonDiaryKeys) {
    if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) return false;
  }
  const diaryChanged = JSON.stringify(previous.diary) !== JSON.stringify(next.diary);
  const journalsChanged = JSON.stringify(previous.journals) !== JSON.stringify(next.journals);
  if (!diaryChanged && !journalsChanged) return false;

  // Qualquer exclusão de diário, data ou folha gera snapshot imediato para recuperação.
  const prevJournals = previous.journals ?? [];
  const nextJournals = next.journals ?? [];
  if (nextJournals.length < prevJournals.length) return false;
  if (Object.keys(next.diary ?? {}).length < Object.keys(previous.diary ?? {}).length) return false;
  if (countSheets(next.diary) < countSheets(previous.diary)) return false;
  for (const prevJournal of prevJournals) {
    const matching = nextJournals.find(item => item.id === prevJournal.id);
    if (!matching) return false;
    if (Object.keys(matching.entries).length < Object.keys(prevJournal.entries).length) return false;
    if (countSheets(matching.entries) < countSheets(prevJournal.entries)) return false;
  }
  return true;
}

export function saveVersion(account: Parameters<typeof snapshot>[0], state: CadernoState, revision: number) {
  const sql = db();
  sql.exec("BEGIN IMMEDIATE");
  try {
    const previous = snapshot(account);
    if (previous.revision !== revision) {
      sql.exec("ROLLBACK");
      return false;
    }
    const now = Date.now();
    const latestVersion = sql.prepare(
      "SELECT saved FROM versions WHERE owner=? ORDER BY revision DESC LIMIT 1"
    ).get(account.id) as { saved?: number } | undefined;
    const skipSnapshot =
      isDiaryIncrementalEdit(previous.state, state) &&
      typeof latestVersion?.saved === "number" &&
      now - latestVersion.saved < DIARY_VERSION_COALESCE_MS;

    if (!skipSnapshot) {
      sql.prepare("INSERT INTO versions SELECT id, revision, ?, data FROM users WHERE id=? AND data IS NOT NULL")
        .run(now, account.id);
      sql.prepare(
        "DELETE FROM versions WHERE owner=? AND revision NOT IN (SELECT revision FROM versions WHERE owner=? ORDER BY revision DESC LIMIT 10)"
      ).run(account.id, account.id);
    }

    const put = sql.prepare("INSERT OR REPLACE INTO recycled VALUES(?,?,?,?,?)");
    const remove = sql.prepare("DELETE FROM recycled WHERE owner=? AND kind=? AND item=?");
    for (const kind of groups) {
      const old = new Map(previous.state[kind].map(item => [item.id, item] as const));
      for (const item of state[kind]) {
        if (!old.delete(item.id)) remove.run(account.id, kind, item.id);
      }
      for (const item of old.values()) put.run(account.id, kind, item.id, now, encryptAtRest(JSON.stringify(item)));
    }
    sql.prepare("UPDATE users SET data=?, revision=revision+1 WHERE id=?").run(encryptAtRest(JSON.stringify(state)), account.id);
    sql.exec("COMMIT");
    return true;
  } catch (error) {
    sql.exec("ROLLBACK");
    throw error;
  }
}
