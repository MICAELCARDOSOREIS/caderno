import type { CadernoState } from "../types/domain";
import { db, snapshot } from "./session";
import { encryptAtRest } from "./crypto";

const groups = ["tasks", "habits", "ideas", "goals", "spaces", "conversations"] as const;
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
    sql.prepare("INSERT INTO versions SELECT id, revision, ?, data FROM users WHERE id=? AND data IS NOT NULL")
      .run(now, account.id);
    sql.prepare("DELETE FROM versions WHERE owner=? AND revision <= ?").run(account.id, revision - 10);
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
