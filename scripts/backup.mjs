import { backup, DatabaseSync } from "node:sqlite";
import { mkdir, mkdtemp, rename } from "node:fs/promises";
import { join } from "node:path";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
process.umask(0o077);
const source = new DatabaseSync(process.env.CADERNO_DB_PATH || ".data/caderno.sqlite", { readOnly: true });
try {
  source.prepare("SELECT revision FROM users LIMIT 1").get();
  const root = process.argv[2] || ".data/backups";
  await mkdir(root, { recursive: true, mode: 0o700 });
  const dir = await mkdtemp(join(root, new Date().toISOString().replaceAll(":", "-") + "-"));
  const temp = join(dir, "incompleto.sqlite");
  await backup(source, temp);
  const copy = new DatabaseSync(temp, { readOnly: true });
  try {
    if (copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
        copy.prepare("PRAGMA foreign_key_check").get()) {
      throw Error("Falha na verificação da cópia do banco.");
    }
  } finally {
    copy.close();
  }
  const result = join(dir, "caderno.sqlite");
  await rename(temp, result);
  console.log("Banco copiado e verificado em", result);
} finally {
  source.close();
}
