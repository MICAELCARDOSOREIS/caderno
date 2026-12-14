/** @jest-environment node */
import { stubEnv, unstubAllEnvs } from "@/shared/lib/test-stubs";
import {
  isSupabaseStorageEnabled,
  makeStorageKey,
  setBlobStorageBackendForTests,
} from "./blob-storage";
import { shouldUsePostgres, toPgSql } from "./db";

describe("Camada de banco e Storage (ADR-007)", () => {
  afterEach(() => {
    setBlobStorageBackendForTests(null);
    unstubAllEnvs();
  });

  it("converte placeholders ? para $1..$n preservando literais e comentários SQL", () => {
    expect(
      toPgSql(
        "SELECT 'a?b', \"c?d\", 'it''s ?' FROM users WHERE id = ? -- ?\n/* ? */ AND email = ?",
      ),
    ).toBe(
      "SELECT 'a?b', \"c?d\", 'it''s ?' FROM users WHERE id = $1 -- ?\n/* ? */ AND email = $2",
    );
  });

  it("protege testes em memória contra conexão acidental ao PostgreSQL remoto", () => {
    stubEnv("DATABASE_URL", "postgresql://postgres:secret@aws-0-sa-east-1.pooler.supabase.com:6543/postgres");
    stubEnv("CADERNO_DB_PATH", ":memory:");
    expect(shouldUsePostgres()).toBe(false);

    stubEnv("CADERNO_DB_PATH", ".data/caderno.sqlite");
    stubEnv("CADERNO_TEST_POSTGRES", "1");
    expect(shouldUsePostgres()).toBe(true);
  });

  it("gera chaves determinísticas seguras no Storage e bloqueia hashes inválidos", () => {
    const hash = "a".repeat(64);
    const key = makeStorageKey("user-1", hash);
    expect(key).toMatch(new RegExp(`^[0-9a-f]{64}/${hash}$`));
    expect(() => makeStorageKey("user-1", "../etc/passwd")).toThrow();
    expect(isSupabaseStorageEnabled()).toBe(false);
  });
});
