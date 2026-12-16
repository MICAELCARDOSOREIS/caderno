import type { CadernoState } from "../types/domain";
import type { DiaryEntry } from "../types/diary";
import type { DbQueryClient } from "./db";
import { getDb, snapshot, type Account } from "./session";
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

export async function saveVersionInLockedTransaction(
  tx: DbQueryClient,
  account: Account,
  state: CadernoState,
  revision: number,
): Promise<boolean> {
  const previous = await snapshot(account, tx);
  if (previous.revision !== revision) {
    return false;
  }
  const now = Date.now();
  const latestVersion = await tx.get<{ saved?: number | string }>(
    "SELECT saved FROM versions WHERE owner = ? ORDER BY revision DESC LIMIT 1",
    [account.id],
  );
  const latestSaved = latestVersion?.saved != null ? Number(latestVersion.saved) : null;
  const skipSnapshot =
    isDiaryIncrementalEdit(previous.state, state) &&
    latestSaved !== null &&
    Number.isFinite(latestSaved) &&
    now - latestSaved < DIARY_VERSION_COALESCE_MS;

  if (!skipSnapshot) {
    await tx.run(
      "INSERT INTO versions(owner, revision, saved, data) SELECT id, revision, ?, data FROM users WHERE id = ? AND data IS NOT NULL ON CONFLICT (owner, revision) DO UPDATE SET saved = excluded.saved, data = excluded.data",
      [now, account.id],
    );
    await tx.run(
      "DELETE FROM versions WHERE owner = ? AND revision NOT IN (SELECT revision FROM versions WHERE owner = ? ORDER BY revision DESC LIMIT 10)",
      [account.id, account.id],
    );
  }

  for (const kind of groups) {
    const old = new Map(previous.state[kind].map(item => [item.id, item] as const));
    for (const item of state[kind]) {
      if (!old.delete(item.id)) {
        await tx.run("DELETE FROM recycled WHERE owner = ? AND kind = ? AND item = ?", [account.id, kind, item.id]);
      }
    }
    for (const item of old.values()) {
      await tx.run(
        `INSERT INTO recycled(owner, kind, item, saved, data) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (owner, kind, item) DO UPDATE SET saved = excluded.saved, data = excluded.data`,
        [account.id, kind, item.id, now, encryptAtRest(JSON.stringify(item))],
      );
    }
  }

  await tx.run(
    "UPDATE users SET data = ?, revision = revision + 1 WHERE id = ?",
    [encryptAtRest(JSON.stringify(state)), account.id],
  );
  return true;
}

export async function saveVersion(account: Account, state: CadernoState, revision: number): Promise<boolean> {
  const database = await getDb();
  return database.transaction(async (tx) => {
    await tx.lock(`account:${account.id}`);
    return saveVersionInLockedTransaction(tx, account, state, revision);
  });
}
