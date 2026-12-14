import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Pool, type PoolClient, type PoolConfig } from "pg";

export type SqlParam = string | number | bigint | Uint8Array | Buffer | null;
export type SqlRow = Record<string, unknown>;
export type DbDialect = "sqlite" | "postgres";

export interface RunResult {
  changes: number;
}

export interface DbQueryClient {
  readonly dialect: DbDialect;
  get<T extends SqlRow = SqlRow>(sql: string, params?: readonly SqlParam[]): Promise<T | undefined>;
  all<T extends SqlRow = SqlRow>(sql: string, params?: readonly SqlParam[]): Promise<T[]>;
  run(sql: string, params?: readonly SqlParam[]): Promise<RunResult>;
  exec(sql: string): Promise<void>;
  lock(key: string): Promise<void>;
}

export interface DbAdapter extends DbQueryClient {
  transaction<T>(fn: (tx: DbQueryClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface PgQueryable {
  query(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows?: Record<string, unknown>[]; rowCount?: number | null; affectedRows?: number | null }>;
  exec?(sql: string): Promise<unknown>;
}

/**
 * Converte placeholders posicionais `?` (estilo SQLite) para `$1, $2, ...` (PostgreSQL),
 * ignorando literais de string, identificadores entre aspas duplas e comentários SQL.
 */
export function toPgSql(sql: string): string {
  let out = "";
  let idx = 0;
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "'" || ch === '"') {
      const quote = ch;
      out += ch;
      i++;
      while (i < sql.length) {
        out += sql[i];
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            out += sql[i + 1];
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") {
        out += sql[i++];
      }
      continue;
    }
    if (ch === "/" && next === "*") {
      out += "/*";
      i += 2;
      while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) {
        out += sql[i++];
      }
      if (i < sql.length) {
        out += "*/";
        i += 2;
      }
      continue;
    }
    if (ch === "?") {
      out += `$${++idx}`;
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function toPgParams(params: readonly SqlParam[]): unknown[] {
  return params.map((value) => {
    if (value instanceof Uint8Array && !Buffer.isBuffer(value)) {
      return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
    }
    return value;
  });
}

function toSqliteParams(params: readonly SqlParam[]): SQLInputValue[] {
  return params.map((value) => (value === undefined ? null : (value as SQLInputValue)));
}

const SQLITE_SCHEMA_SQL = `
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    salt TEXT NOT NULL, hash BLOB NOT NULL, data TEXT, revision INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS versions (
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL, saved INTEGER NOT NULL, data TEXT NOT NULL,
    PRIMARY KEY(owner, revision)
  );
  CREATE TABLE IF NOT EXISTS recycled (
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, item TEXT NOT NULL, saved INTEGER NOT NULL, data TEXT NOT NULL,
    PRIMARY KEY(owner, kind, item)
  );
  CREATE TABLE IF NOT EXISTS sessions (
    digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS mcp_access (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL, can_read INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS mcp_drafts (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created INTEGER NOT NULL, plan TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS attempts (
    email TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS recovery (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    digest TEXT UNIQUE NOT NULL
  );
  CREATE TABLE IF NOT EXISTS user_ai_config (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    api_base_url TEXT NOT NULL DEFAULT '',
    api_key TEXT NOT NULL DEFAULT '',
    models TEXT NOT NULL DEFAULT '[]',
    image_model TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS chat_memory (
    owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS chat_calls (at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS rate_limits (bucket TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS idx_rate_limits_bucket_at ON rate_limits (bucket, at);
  CREATE TABLE IF NOT EXISTS push_keys (id INTEGER PRIMARY KEY, public TEXT NOT NULL, private TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS push_devices (
    endpoint TEXT PRIMARY KEY,
    session TEXT REFERENCES sessions(digest) ON DELETE CASCADE,
    subscription TEXT NOT NULL, last TEXT
  );
  CREATE TABLE IF NOT EXISTS library_files (
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    data BLOB,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    storage_key TEXT,
    PRIMARY KEY(owner, id)
  );
  CREATE TABLE IF NOT EXISTS diary_stickers (
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    label TEXT NOT NULL,
    style TEXT NOT NULL DEFAULT 'die-cut',
    mime TEXT NOT NULL DEFAULT 'image/webp',
    data BLOB,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    storage_key TEXT,
    created_at INTEGER NOT NULL,
    PRIMARY KEY(owner, id)
  );
`;

export const POSTGRES_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS public.users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    salt TEXT NOT NULL,
    hash BYTEA NOT NULL,
    data TEXT,
    revision INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS public.versions (
    owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL,
    saved BIGINT NOT NULL,
    data TEXT NOT NULL,
    PRIMARY KEY (owner, revision)
  );
  CREATE TABLE IF NOT EXISTS public.recycled (
    owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    item TEXT NOT NULL,
    saved BIGINT NOT NULL,
    data TEXT NOT NULL,
    PRIMARY KEY (owner, kind, item)
  );
  CREATE TABLE IF NOT EXISTS public.sessions (
    digest TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    expires BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions (user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON public.sessions (expires);
  CREATE TABLE IF NOT EXISTS public.mcp_access (
    user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    digest TEXT UNIQUE NOT NULL,
    expires BIGINT NOT NULL,
    can_read INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS public.mcp_drafts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    created BIGINT NOT NULL,
    plan TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_mcp_drafts_user_created ON public.mcp_drafts (user_id, created DESC);
  CREATE TABLE IF NOT EXISTS public.attempts (
    email TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    expires BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS public.recovery (
    user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    digest TEXT UNIQUE NOT NULL
  );
  CREATE TABLE IF NOT EXISTS public.user_ai_config (
    user_id TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    api_base_url TEXT NOT NULL DEFAULT '',
    api_key TEXT NOT NULL DEFAULT '',
    models TEXT NOT NULL DEFAULT '[]',
    image_model TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS public.chat_memory (
    owner TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    body TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS public.chat_calls (
    at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_chat_calls_at ON public.chat_calls (at);
  CREATE TABLE IF NOT EXISTS public.rate_limits (
    bucket TEXT NOT NULL,
    at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_rate_limits_bucket_at ON public.rate_limits (bucket, at);
  CREATE TABLE IF NOT EXISTS public.push_keys (
    id INTEGER PRIMARY KEY,
    public TEXT NOT NULL,
    private TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS public.push_devices (
    endpoint TEXT PRIMARY KEY,
    session TEXT REFERENCES public.sessions(digest) ON DELETE CASCADE,
    subscription TEXT NOT NULL,
    last TEXT
  );
  CREATE TABLE IF NOT EXISTS public.library_files (
    owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    data BYTEA,
    size_bytes BIGINT NOT NULL DEFAULT 0,
    storage_key TEXT,
    PRIMARY KEY (owner, id)
  );
  CREATE TABLE IF NOT EXISTS public.diary_stickers (
    owner TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    label TEXT NOT NULL,
    style TEXT NOT NULL DEFAULT 'die-cut',
    mime TEXT NOT NULL DEFAULT 'image/webp',
    data BYTEA,
    size_bytes BIGINT NOT NULL DEFAULT 0,
    storage_key TEXT,
    created_at BIGINT NOT NULL,
    PRIMARY KEY (owner, id)
  );
  CREATE INDEX IF NOT EXISTS idx_diary_stickers_owner_created ON public.diary_stickers (owner, created_at DESC);
`;

function ensureSqliteLegacyColumns(database: DatabaseSync) {
  const columnsOf = (table: string) => {
    const rows = database.prepare(`PRAGMA table_info(${table})`).all() as { name?: string }[];
    return new Set(rows.map((r) => r.name));
  };

  const aiCols = columnsOf("user_ai_config");
  if (!aiCols.has("image_model")) {
    database.exec("ALTER TABLE user_ai_config ADD COLUMN image_model TEXT NOT NULL DEFAULT ''");
  }

  const libCols = columnsOf("library_files");
  if (!libCols.has("size_bytes")) {
    database.exec("ALTER TABLE library_files ADD COLUMN size_bytes INTEGER NOT NULL DEFAULT 0");
    database.exec("UPDATE library_files SET size_bytes = length(data) WHERE size_bytes = 0 AND data IS NOT NULL");
  }
  if (!libCols.has("storage_key")) {
    database.exec("ALTER TABLE library_files ADD COLUMN storage_key TEXT");
  }

  const stickerCols = columnsOf("diary_stickers");
  if (!stickerCols.has("size_bytes")) {
    database.exec("ALTER TABLE diary_stickers ADD COLUMN size_bytes INTEGER NOT NULL DEFAULT 0");
    database.exec("UPDATE diary_stickers SET size_bytes = length(data) WHERE size_bytes = 0 AND data IS NOT NULL");
  }
  if (!stickerCols.has("storage_key")) {
    database.exec("ALTER TABLE diary_stickers ADD COLUMN storage_key TEXT");
  }
}

class SqliteAdapter implements DbAdapter {
  readonly dialect = "sqlite" as const;
  private readonly database: DatabaseSync;
  private txChain: Promise<unknown> = Promise.resolve();

  constructor(path: string) {
    if (path !== ":memory:") {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    }
    this.database = new DatabaseSync(path);
    this.database.exec(SQLITE_SCHEMA_SQL);
    ensureSqliteLegacyColumns(this.database);
  }

  async get<T extends SqlRow = SqlRow>(sql: string, params: readonly SqlParam[] = []): Promise<T | undefined> {
    const row = this.database.prepare(sql).get(...toSqliteParams(params));
    return row as T | undefined;
  }

  async all<T extends SqlRow = SqlRow>(sql: string, params: readonly SqlParam[] = []): Promise<T[]> {
    return this.database.prepare(sql).all(...toSqliteParams(params)) as T[];
  }

  async run(sql: string, params: readonly SqlParam[] = []): Promise<RunResult> {
    const res = this.database.prepare(sql).run(...toSqliteParams(params));
    return { changes: Number(res.changes) };
  }

  async exec(sql: string): Promise<void> {
    this.database.exec(sql);
  }

  async lock(): Promise<void> {
    // No SQLite, BEGIN IMMEDIATE já serializa escritas dentro da transação.
  }

  async transaction<T>(fn: (tx: DbQueryClient) => Promise<T>): Promise<T> {
    const runTx = async () => {
      this.database.exec("BEGIN IMMEDIATE");
      try {
        const result = await fn(this);
        this.database.exec("COMMIT");
        return result;
      } catch (error) {
        try {
          this.database.exec("ROLLBACK");
        } catch {
          // Já revertido ou conexão fechada.
        }
        throw error;
      }
    };
    const next = this.txChain.then(runTx, runTx);
    this.txChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async close(): Promise<void> {
    this.database.close();
  }
}

function createPgClientWrapper(client: PgQueryable): DbQueryClient {
  return {
    dialect: "postgres",
    async get<T extends SqlRow = SqlRow>(sql: string, params: readonly SqlParam[] = []): Promise<T | undefined> {
      const res = await client.query(toPgSql(sql), toPgParams(params));
      return (res.rows?.[0] as T | undefined) ?? undefined;
    },
    async all<T extends SqlRow = SqlRow>(sql: string, params: readonly SqlParam[] = []): Promise<T[]> {
      const res = await client.query(toPgSql(sql), toPgParams(params));
      return (res.rows ?? []) as T[];
    },
    async run(sql: string, params: readonly SqlParam[] = []): Promise<RunResult> {
      const res = await client.query(toPgSql(sql), toPgParams(params));
      return { changes: Number(res.rowCount ?? res.affectedRows ?? 0) };
    },
    async exec(sql: string): Promise<void> {
      if (client.exec) {
        await client.exec(sql);
      } else {
        await client.query(sql);
      }
    },
    async lock(key: string): Promise<void> {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [key]);
    },
  };
}

function buildPgPoolConfig(databaseUrl: string): PoolConfig {
  const parsed = new URL(databaseUrl);
  const host = parsed.hostname.toLowerCase();
  const isLocal = host === "localhost" || host === "127.0.0.1" || host === "::1";
  const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
  const ca = process.env.DATABASE_SSL_CA?.trim();

  // Remove sslmode da connectionString para evitar que pg-connection-string v8+
  // sobrescreva ssl.rejectUnauthorized com verify-full em cadeias do Supabase.
  if (sslMode && sslMode !== "verify-full") {
    parsed.searchParams.delete("sslmode");
  }

  let ssl: PoolConfig["ssl"];
  if (sslMode === "disable" || (isLocal && !sslMode && !ca)) {
    ssl = false;
  } else if (ca) {
    ssl = { ca, rejectUnauthorized: true };
  } else {
    ssl = {
      rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "true" || sslMode === "verify-full",
    };
  }

  return {
    connectionString: parsed.toString(),
    ssl,
    max: Number(process.env.DATABASE_POOL_MAX) || 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };
}

class PostgresPoolAdapter implements DbAdapter {
  readonly dialect = "postgres" as const;
  private readonly pool: Pool;
  private readonly base: DbQueryClient;

  constructor(databaseUrl: string) {
    this.pool = new Pool(buildPgPoolConfig(databaseUrl));
    this.base = createPgClientWrapper(this.pool);
  }

  get<T extends SqlRow = SqlRow>(sql: string, params?: readonly SqlParam[]) {
    return this.base.get<T>(sql, params);
  }

  all<T extends SqlRow = SqlRow>(sql: string, params?: readonly SqlParam[]) {
    return this.base.all<T>(sql, params);
  }

  run(sql: string, params?: readonly SqlParam[]) {
    return this.base.run(sql, params);
  }

  exec(sql: string) {
    return this.base.exec(sql);
  }

  lock(key: string) {
    return this.base.lock(key);
  }

  async transaction<T>(fn: (tx: DbQueryClient) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    const wrapper = createPgClientWrapper(client);
    try {
      await client.query("BEGIN");
      const result = await fn(wrapper);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Ignora erro secundário de rollback em conexão perdida.
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

/**
 * Cria um DbAdapter PostgreSQL sobre um cliente compatível (ex.: PGlite em testes locais).
 */
export function createSingleClientPostgresAdapter(client: PgQueryable & { close?: () => Promise<void> }): DbAdapter {
  const wrapper = createPgClientWrapper(client);
  let txChain: Promise<unknown> = Promise.resolve();
  return {
    dialect: "postgres",
    get: wrapper.get,
    all: wrapper.all,
    run: wrapper.run,
    exec: wrapper.exec,
    lock: wrapper.lock,
    async transaction<T>(fn: (tx: DbQueryClient) => Promise<T>): Promise<T> {
      const runTx = async () => {
        await client.query("BEGIN");
        try {
          const result = await fn(wrapper);
          await client.query("COMMIT");
          return result;
        } catch (error) {
          try {
            await client.query("ROLLBACK");
          } catch {
            // Ignora erro secundário de rollback.
          }
          throw error;
        }
      };
      const next = txChain.then(runTx, runTx);
      txChain = next.then(
        () => undefined,
        () => undefined,
      );
      return next;
    },
    async close(): Promise<void> {
      await client.close?.();
    },
  };
}

interface GlobalDbHolder {
  __cadernoDbPromise?: Promise<DbAdapter>;
  __cadernoDbKey?: string;
  __cadernoCustomAdapter?: DbAdapter | null;
}

const holder = globalThis as unknown as GlobalDbHolder;

export function shouldUsePostgres(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return false;
  // Protege contra conexão acidental ao banco remoto durante testes unitários/E2E com SQLite local.
  if (process.env.CADERNO_DB_PATH === ":memory:") return false;
  if (process.env.NODE_ENV === "test" && process.env.CADERNO_TEST_POSTGRES !== "1") return false;
  return true;
}

async function initAdapter(): Promise<DbAdapter> {
  if (shouldUsePostgres()) {
    const adapter = new PostgresPoolAdapter(process.env.DATABASE_URL!.trim());
    if (process.env.CADERNO_SKIP_SCHEMA_BOOTSTRAP !== "1") {
      await adapter.exec(POSTGRES_SCHEMA_SQL);
    }
    return adapter;
  }
  const dbPath = process.env.CADERNO_DB_PATH || ".data/caderno.sqlite";
  return new SqliteAdapter(dbPath);
}

function currentConfigKey(): string {
  if (shouldUsePostgres()) return `pg:${process.env.DATABASE_URL!.trim()}`;
  return `sqlite:${process.env.CADERNO_DB_PATH || ".data/caderno.sqlite"}`;
}

export async function getDb(): Promise<DbAdapter> {
  if (holder.__cadernoCustomAdapter) return holder.__cadernoCustomAdapter;
  const key = currentConfigKey();
  if (!holder.__cadernoDbPromise || holder.__cadernoDbKey !== key) {
    holder.__cadernoDbKey = key;
    holder.__cadernoDbPromise = initAdapter().catch((err) => {
      if (holder.__cadernoDbKey === key) {
        holder.__cadernoDbPromise = undefined;
      }
      throw err;
    });
  }
  return holder.__cadernoDbPromise;
}

export function setCustomDbAdapterForTests(adapter: DbAdapter | null) {
  holder.__cadernoCustomAdapter = adapter;
}

export async function resetDbForTests() {
  const existing = holder.__cadernoDbPromise;
  holder.__cadernoDbPromise = undefined;
  holder.__cadernoDbKey = undefined;
  holder.__cadernoCustomAdapter = null;
  if (existing) {
    const adapter = await existing.catch(() => null);
    await adapter?.close().catch(() => {});
  }
}
