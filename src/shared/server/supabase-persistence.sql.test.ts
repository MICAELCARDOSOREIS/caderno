/** @jest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { NextRequest } from "next/server";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as sessionPost, GET as sessionGet } from "@/app/api/session/route";
import { PUT as dataPut } from "@/app/api/data/route";
import { GET as historyGet, DELETE as historyDelete } from "@/app/api/history/route";
import { POST as recoveryPost } from "@/app/api/recovery/route";
import { GET as memoryGet, PUT as memoryPut } from "@/app/api/memory/route";
import { GET as mcpAccessGet, POST as mcpAccessPost } from "@/app/api/mcp-access/route";
import { DELETE as libraryFileDelete, GET as libraryFileGet, POST as libraryFilePost } from "@/app/api/library/files/route";
import { stubEnv, unstubAllEnvs } from "@/shared/lib/test-stubs";
import { getAiConfig, getAiCredentials, saveAiConfig } from "./ai-config";
import {
  setBlobStorageBackendForTests,
  type BlobStorageBackend,
  type PrivateBucket,
} from "./blob-storage";
import { reserveChatCall } from "./chat-quota";
import {
  createSingleClientPostgresAdapter,
  resetDbForTests,
  setCustomDbAdapterForTests,
  toPgSql,
} from "./db";
import { consumeRateLimit } from "./rate-limit";
import {
  deleteUserSticker,
  getUserSticker,
  listUserStickers,
  saveUserSticker,
} from "./stickers-store";

const MIGRATION_PATH = join(
  process.cwd(),
  "supabase/migrations/20261214000000_caderno_schema.sql",
);

const EXPECTED_TABLES = [
  "users",
  "versions",
  "recycled",
  "sessions",
  "mcp_access",
  "mcp_drafts",
  "attempts",
  "recovery",
  "user_ai_config",
  "chat_memory",
  "chat_calls",
  "rate_limits",
  "push_keys",
  "push_devices",
  "library_files",
  "diary_stickers",
];

function jsonReq(path: string, method: string, body?: unknown, cookie = "") {
  return new NextRequest(`https://example.com${path}`, {
    method,
    headers: { cookie, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("Persistência PostgreSQL (Supabase) + Storage privado (ADR-007)", () => {
  let pg: PGlite;
  const buckets = new Map<string, Buffer>();

  const memoryStorage: BlobStorageBackend = {
    async upload(bucket: PrivateBucket, key: string, bytes: Buffer) {
      buckets.set(`${bucket}/${key}`, Buffer.from(bytes));
    },
    async download(bucket: PrivateBucket, key: string) {
      return buckets.get(`${bucket}/${key}`) ?? null;
    },
    async remove(bucket: PrivateBucket, key: string) {
      buckets.delete(`${bucket}/${key}`);
    },
  };

  beforeAll(async () => {
    pg = new PGlite();
    const migrationSql = readFileSync(MIGRATION_PATH, "utf8");
    await pg.exec(migrationSql);
    const adapter = createSingleClientPostgresAdapter(pg);
    setCustomDbAdapterForTests(adapter);
    setBlobStorageBackendForTests(memoryStorage);
  });

  afterAll(async () => {
    setBlobStorageBackendForTests(null);
    await resetDbForTests();
    unstubAllEnvs();
    await pg.close();
  });

  it("traduz placeholders ? para $1..$n ignorando literais e comentários SQL", () => {
    const translated = toPgSql(
      "SELECT 'qual?' AS q, \"col?\" FROM users WHERE id = ? AND note = 'it''s ?' -- ? comentario\n/* ? bloco */ AND rev = ?",
    );
    expect(translated).toBe(
      "SELECT 'qual?' AS q, \"col?\" FROM users WHERE id = $1 AND note = 'it''s ?' -- ? comentario\n/* ? bloco */ AND rev = $2",
    );
  });

  it("aplica a migração oficial com RLS habilitado em todas as 16 tabelas", async () => {
    const res = await pg.query<{ tablename: string; rowsecurity: boolean }>(
      `SELECT tablename, rowsecurity
       FROM pg_tables
       WHERE schemaname = 'public'
       ORDER BY tablename`,
    );
    const byName = new Map(res.rows.map((r) => [r.tablename, r.rowsecurity]));
    for (const table of EXPECTED_TABLES) {
      expect(byName.get(table)).toBe(true);
    }
    expect((await healthGet()).status).toBe(200);
  });

  it("executa sessão, revisão otimista, histórico, lixeira, recovery, memória, IA, MCP, rate limit e cotas no PostgreSQL", async () => {
    const email = "pg-user@example.com";
    const password = "senha-segura-pg";
    const signup = await sessionPost(jsonReq("/api/session", "POST", { email, name: "Micael", password }));
    expect(signup.status).toBe(200);
    const cookie = signup.headers.get("set-cookie")!.split(";")[0];
    const payload = await signup.json();
    expect(payload.revision).toBe(0);

    // Gravação otimista + detecção de conflito 409
    payload.state.tasks.push({
      id: "t1",
      title: "Migrar para Supabase",
      subtitle: "",
      category: "work",
      date: "2026-12-14",
      time: "14:00",
      completed: false,
    });
    const saved1 = await dataPut(jsonReq("/api/data", "PUT", payload, cookie));
    expect(saved1.status).toBe(200);
    expect((await saved1.json()).revision).toBe(1);
    expect((await dataPut(jsonReq("/api/data", "PUT", payload, cookie))).status).toBe(409);

    // Remover tarefa move para lixeira (recycled) e gera versão no histórico
    payload.revision = 1;
    payload.state.tasks = [];
    expect((await dataPut(jsonReq("/api/data", "PUT", payload, cookie))).status).toBe(200);

    const hist = await (await historyGet(jsonReq("/api/history", "GET", undefined, cookie))).json();
    expect(hist.versions.length).toBeGreaterThanOrEqual(1);
    expect(typeof hist.versions[0].saved).toBe("number");
    expect(hist.trash).toHaveLength(1);
    expect(hist.trash[0].title).toBe("Migrar para Supabase");
    expect((await historyDelete(jsonReq("/api/history", "DELETE", { email, kind: "tasks", item: "t1" }, cookie))).status).toBe(204);

    // Memória do Chat
    expect((await memoryPut(jsonReq("/api/memory", "PUT", { email, memory: "Prefiro listas curtas" }, cookie))).status).toBe(200);
    expect(await (await memoryGet(jsonReq("/api/memory", "GET", undefined, cookie))).json()).toEqual({
      memory: "Prefiro listas curtas",
    });

    // Configuração de IA
    const userRow = (await pg.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [email])).rows[0];
    await saveAiConfig(userRow.id, {
      apiBaseUrl: "http://127.0.0.1:20128/v1",
      apiKey: "sk-pg-secret",
      imageModel: "antigravity/gemini-nano-banana-3",
    });
    expect((await getAiConfig(userRow.id)).apiKeyPreview).toBe("••••cret");
    expect((await getAiCredentials(userRow.id)).apiKey).toBe("sk-pg-secret");

    // Token MCP
    const mcpIssued = await mcpAccessPost(jsonReq("/api/mcp-access", "POST", { action: "issue", password, mode: "full" }, cookie));
    expect(mcpIssued.status).toBe(200);
    const mcpStatus = await (await mcpAccessGet(jsonReq("/api/mcp-access", "GET", undefined, cookie))).json();
    expect(mcpStatus.access.can_read).toBe(2);

    // Rate limit e cota compartilhada com pg_advisory_xact_lock real
    const rl1 = await consumeRateLimit({ key: "pg-rl", limit: 1, windowMs: 60_000, now: 1_750_000_000_000 });
    const rl2 = await consumeRateLimit({ key: "pg-rl", limit: 1, windowMs: 60_000, now: 1_750_000_001_000 });
    expect(rl1.allowed).toBe(true);
    expect(rl2.allowed).toBe(false);
    const quota = await reserveChatCall(1_750_000_000_000);
    expect(quota.retry).toBe(0);

    // Código de recuperação: emite, reseta senha, revoga sessões e permite novo login
    const { code } = await (await recoveryPost(jsonReq("/api/recovery", "POST", { action: "issue", password }, cookie))).json();
    expect((await recoveryPost(jsonReq("/api/recovery", "POST", { action: "reset", email, code, password: "nova-senha-pg" }))).status).toBe(204);
    expect((await sessionGet(jsonReq("/api/session", "GET", undefined, cookie))).status).toBe(401);
    expect((await sessionPost(jsonReq("/api/session", "POST", { email, password: "nova-senha-pg" }))).status).toBe(200);
  });

  it("grava e lê anexos da Biblioteca e figurinhas cifradas via Supabase Storage privado sem duplicar bytes no Postgres", async () => {
    stubEnv("CADERNO_DATA_KEY", "chave-teste-storage-pg");
    const email = "storage-pg@example.com";
    const signup = await sessionPost(jsonReq("/api/session", "POST", { email, name: "Ana", password: "senha-segura-pg" }));
    const cookie = signup.headers.get("set-cookie")!.split(";")[0];
    const userId = (await pg.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [email])).rows[0].id;

    // 1. Anexo da Biblioteca
    const pdfBytes = Buffer.from("%PDF-1.4\nConteudo de teste para Supabase Storage");
    const uploadReq = new NextRequest("https://example.com/api/library/files", {
      method: "POST",
      headers: {
        cookie,
        "x-library-account": encodeURIComponent(email),
        "sec-fetch-site": "same-origin",
      },
      body: pdfBytes,
    });
    const uploadRes = await libraryFilePost(uploadReq);
    expect(uploadRes.status).toBe(200);
    const { id: fileId } = await uploadRes.json();

    const dbFileRow = (
      await pg.query<{ data: Buffer | null; size_bytes: string; storage_key: string | null }>(
        "SELECT data, size_bytes, storage_key FROM library_files WHERE owner = $1 AND id = $2",
        [userId, fileId],
      )
    ).rows[0];
    expect(dbFileRow.data).toBeNull();
    expect(Number(dbFileRow.size_bytes)).toBe(pdfBytes.length);
    expect(dbFileRow.storage_key).toMatch(/^[0-9a-f]{64}\/[0-9a-f]{64}$/);
    expect(buckets.has(`caderno-library/${dbFileRow.storage_key}`)).toBe(true);

    const dlRes = await libraryFileGet(
      new NextRequest(`https://example.com/api/library/files?id=${fileId}`, { headers: { cookie } }),
    );
    expect(dlRes.status).toBe(200);
    expect(Buffer.from(await dlRes.arrayBuffer()).equals(pdfBytes)).toBe(true);

    const childBytes = Buffer.from("%PDF-1.4\nConteudo filho");
    const childUpload = await libraryFilePost(new NextRequest("https://example.com/api/library/files", {
      method: "POST",
      headers: { cookie, "x-library-account": encodeURIComponent(email), "sec-fetch-site": "same-origin" },
      body: childBytes,
    }));
    const { id: childFileId } = await childUpload.json();
    const childStorageKey = (await pg.query<{ storage_key: string }>(
      "SELECT storage_key FROM library_files WHERE owner = $1 AND id = $2",
      [userId, childFileId],
    )).rows[0].storage_key;
    expect(buckets.has(`caderno-library/${childStorageKey}`)).toBe(true);
    const current = await (await sessionGet(jsonReq("/api/session", "GET", undefined, cookie))).json();
    current.state.library = [
      { id: "board", title: "Quadro", type: "Documento", subtitle: "", addedLabel: "", trashed: true, fileId },
      { id: "child", title: "Filho", type: "Documento", subtitle: "", addedLabel: "", boardId: "board", fileId: childFileId },
      { id: "active", title: "Ativo", type: "Documento", subtitle: "", addedLabel: "", fileId },
    ];
    expect((await dataPut(jsonReq("/api/data", "PUT", current, cookie))).status).toBe(200);
    const savedSnapshot = await (await sessionGet(jsonReq("/api/session", "GET", undefined, cookie))).json();

    const usage = await (await libraryFileGet(
      new NextRequest("https://example.com/api/library/files", { headers: { cookie } }),
    )).json();
    expect(usage.usedBytes).toBe(pdfBytes.length + childBytes.length);
    expect(usage.reclaimableBytes).toBe(childBytes.length);

    const deleteRequest = (ids: string[], revision: number) => new NextRequest("https://example.com/api/library/files", {
      method: "DELETE",
      headers: {
        cookie,
        "Content-Type": "application/json",
        "x-library-account": encodeURIComponent(email),
        "sec-fetch-site": "same-origin",
      },
      body: JSON.stringify({ ids, revision }),
    });
    expect((await libraryFileDelete(deleteRequest([fileId], savedSnapshot.revision))).status).toBe(409);
    expect((await libraryFileDelete(deleteRequest([childFileId], savedSnapshot.revision - 1))).status).toBe(409);
    expect(buckets.has(`caderno-library/${childStorageKey}`)).toBe(true);
    const purgeResponse = await libraryFileDelete(deleteRequest([childFileId], savedSnapshot.revision));
    expect(purgeResponse.status).toBe(200);
    expect(await purgeResponse.json()).toMatchObject({ revision: savedSnapshot.revision + 1 });
    expect(buckets.has(`caderno-library/${childStorageKey}`)).toBe(false);
    expect((await pg.query("SELECT id FROM library_files WHERE owner = $1 AND id = $2", [userId, childFileId])).rows).toHaveLength(0);
    const afterPurge = await (await sessionGet(jsonReq("/api/session", "GET", undefined, cookie))).json();
    expect(afterPurge.state.library.map((item: { id: string }) => item.id)).toEqual(["active"]);

    // 2. Figurinha do Diário cifrada em repouso no bucket privado
    const webpBytes = Buffer.concat([Buffer.from("RIFF\x10\x00\x00\x00WEBPVP8 "), Buffer.from("payload-sticker")]);
    const art = await saveUserSticker(userId, {
      data: webpBytes,
      label: "Sol no Postgres",
      style: "selo",
    });

    const dbStickerRow = (
      await pg.query<{ data: Buffer | null; storage_key: string | null }>(
        "SELECT data, storage_key FROM diary_stickers WHERE owner = $1 AND id = $2",
        [userId, art.id],
      )
    ).rows[0];
    expect(dbStickerRow.data).toBeNull();
    expect(dbStickerRow.storage_key).toMatch(/^[0-9a-f]{64}\/[0-9a-f]{64}$/);

    const storedBlob = buckets.get(`caderno-stickers/${dbStickerRow.storage_key}`)!;
    expect(storedBlob.subarray(0, 8).toString("ascii")).toBe("CADENC1\0");

    const loaded = await getUserSticker(userId, art.id);
    expect(loaded?.data.equals(webpBytes)).toBe(true);
    expect(await listUserStickers(userId)).toHaveLength(1);

    expect(await deleteUserSticker(userId, art.id)).toBe(true);
    expect(buckets.has(`caderno-stickers/${dbStickerRow.storage_key}`)).toBe(false);
    expect(await getUserSticker(userId, art.id)).toBeNull();
  });
});
