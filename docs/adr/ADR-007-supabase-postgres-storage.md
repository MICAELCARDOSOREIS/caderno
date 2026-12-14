# ADR 007 — Persistência em PostgreSQL (Supabase) e Supabase Storage mantendo autenticação própria

**Decisão de 14/12/2026.** Evolui os ADRs [005](ADR-005-autenticacao-sqlite.md) e [006](ADR-006-anexos-biblioteca.md) sem quebrar o uso local/testes em SQLite. Orientado por `brain/Regras de Engenharia.md`, `brain/Gotchas.md` e `reference/Guia de Stacks e Arquiteturas.md` do Obsidian Mind.

## Contexto

O SQLite (`node:sqlite`, `.data/caderno.sqlite`) atende bem desenvolvimento local e VPS única com volume persistente, mas não funciona em implantações com sistema de arquivos efêmero (ex.: Vercel, Cloud Run) ou múltiplas réplicas, e armazenar anexos PDF e figurinhas como `BLOB` dentro do arquivo SQLite encarece backups conforme o volume de mídia cresce.

O Caderno já possui autenticação completa e testada (`scrypt`, cookie `HttpOnly`/`SameSite=Lax`, controle otimista por `revision`, recuperação offline por código de 160 bits, tokens MCP e isolamento estrito por conta). Trocar a camada de identidade para Supabase Auth exigiria reescrever esses fluxos e depender de SMTP externo.

## Decisão

1. **Camada de banco assíncrona única (`src/shared/server/db.ts`) com dois backends:**
   - **PostgreSQL (`pg`):** ativado automaticamente quando `DATABASE_URL` está configurada (incluindo o Transaction/Session Pooler do Supabase). Usa `BIGINT` para timestamps em milissegundos, `BYTEA` para hashes/binários, SQL ANSI (`ON CONFLICT ... DO UPDATE/NOTHING`) e transações dedicadas com locks transacionais (`FOR UPDATE` e `pg_advisory_xact_lock`) para atomicidade sob múltiplas instâncias.
   - **SQLite (`node:sqlite`):** mantido como fallback automático quando `DATABASE_URL` está ausente (desenvolvimento local, testes unitários `:memory:` e E2E com banco temporário isolado).
2. **Schema versionado em migração SQL (`supabase/migrations/20261214000000_caderno_schema.sql`):**
   - Cria todas as 16 tabelas no schema `public` com `ENABLE ROW LEVEL SECURITY` e revogação de privilégios para `anon` e `authenticated`, impedindo qualquer leitura ou escrita pela PostgREST API usando a chave `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Todo acesso ocorre exclusivamente pelo servidor Next.js autenticado.
   - Cria de forma idempotente os buckets privados `caderno-library` e `caderno-stickers` no Supabase Storage.
3. **Armazenamento de binários desacoplado (`src/shared/server/blob-storage.ts`):**
   - Quando `NEXT_PUBLIC_SUPABASE_URL` (ou `SUPABASE_URL`) e `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`) estão definidas no servidor, os bytes de `library_files` (anexos da Biblioteca) e `diary_stickers` (figurinhas cifradas em repouso) são gravados nos buckets privados sob chaves `<sha256(owner)>/<sha256(bytes)>`.
   - As cotas por conta (150 MiB para anexos, 50 MiB para figurinhas) permanecem enforçadas atomicamente no banco via coluna `size_bytes`.
   - Sem chave de Storage configurada, os binários continuam armazenados na coluna `data` (`BYTEA`/`BLOB`) com total compatibilidade retroativa.
4. **Verificação dupla:**
   - Testes unitários continuam validando o backend SQLite em memória.
   - Uma suíte dedicada valida a migração SQL e os contratos do adapter PostgreSQL contra um engine PostgreSQL real em memória (**PGlite**, padrão do cofre).

## Consequências

- **Positivas:** o Caderno passa a suportar deploy serverless/multirréplica no Supabase mantendo 100% dos fluxos de sessão, recuperação, histórico, lixeira, MCP, push e offline, sem quebrar bancos SQLite locais nem exigir configuração manual do Supabase em CI/testes.
- **Cuidados operacionais:** manter `DATABASE_URL`, `SUPABASE_SECRET_KEY` e `CADERNO_DATA_KEY` apenas em variáveis privadas do servidor (nunca `NEXT_PUBLIC_` nem no Git). Aplicar `supabase/migrations/20261214000000_caderno_schema.sql` no projeto Supabase antes de apontar `DATABASE_URL` para produção.
