# Arquitetura do Sistema — Caderno.

## 1. Stack Definida

- **Framework:** Next.js 15 (App Router)
- **Linguagem:** TypeScript (`strict: true`)
- **UI:** React 19 + Tailwind CSS v4 (tokens CSS para base monocromática e 6 papéis semânticos)
- **Persistência:** PostgreSQL (Supabase via `pg`) + Supabase Storage privado com fallback automático em SQLite (`node:sqlite`) — ver [ADR 005](adr/ADR-005-autenticacao-sqlite.md), [ADR 006](adr/ADR-006-anexos-biblioteca.md) e [ADR 007](adr/ADR-007-supabase-postgres-storage.md)
- **Testes:** Jest 30 + React Testing Library (`npm test`), PGlite para contrato SQL/RLS (`npm run test:sql`) e Chromium para E2E/acessibilidade (`npm run test:e2e`)

## 2. Arquitetura Modular por Features

O projeto adota estrutura modular orientada a domínio em `src/features/`, mantendo `src/app/` como camada fina de roteamento e APIs:

```text
src/
├── app/                          # Rotas Next.js App Router (camada fina) e Route Handlers
│   ├── page.tsx                  # Landing Page (/)
│   ├── (auth)/                   # /entrar, /criar-conta
│   ├── (app)/                    # Layout autenticado (Sidebar + Topbar + AppShell)
│   │   ├── hoje/page.tsx
│   │   ├── chat/page.tsx
│   │   ├── agenda/page.tsx
│   │   ├── foco/page.tsx
│   │   ├── habitos/page.tsx
│   │   ├── ideias/page.tsx
│   │   ├── diario/page.tsx
│   │   ├── metas/page.tsx
│   │   ├── biblioteca/           # /biblioteca e /biblioteca/ler/[id]
│   │   ├── espacos/[slug]/page.tsx
│   │   └── configuracoes/page.tsx
│   ├── privacidade/page.tsx      # Páginas públicas legais, institucionais e Ajuda
│   ├── termos/page.tsx
│   ├── cookies/page.tsx
│   ├── seguranca/page.tsx
│   ├── sobre/page.tsx
│   ├── ajuda/page.tsx
│   └── api/                      # Route Handlers autenticados e públicos
│       ├── session/              # Login, cadastro, sessão e logout
│       ├── recovery/             # Emissão de código (160 bits) e redefinição de senha
│       ├── data/                 # Leitura e gravação com revisão otimista (5 MB)
│       ├── history/              # Últimas 10 versões automáticas da conta
│       ├── library/files/        # Upload/download/exclusão de anexos (15 MiB / 150 MiB)
│       ├── diario/figuras/       # Figurinhas cifradas do Diário (2 MiB / 50 MiB)
│       ├── chat/                 # Proxy validado de IA, propostas e links
│       ├── ai-config/            # Credenciais, teste e descoberta de modelos
│       ├── memory/               # Memória explícita e editável do Chat
│       ├── mcp/                  # Servidor MCP autenticado por token
│       ├── mcp-access/           # Emissão e revogação de tokens MCP
│       ├── omniroute-mcp/        # Ponte controlada para ferramentas OmniRoute MCP
│       ├── push/                 # Assinaturas e disparo de Web Push
│       └── health/               # Healthcheck do banco
├── shared/                       # Primitivos e infraestrutura sem regra de UI de feature
│   ├── ui/                       # Button, Card, Modal, MindMapDiagram, Studio, etc.
│   ├── lib/                      # Store/mutações, datas pt-BR, offline AES-GCM, modelos
│   ├── server/                   # db.ts, blob-storage.ts, session.ts, crypto.ts, history.ts,
│   │                             # stickers-store.ts, chat-quota.ts, rate-limit.ts, push.ts
│   └── types/                    # Contratos de domínio (domain.ts, diary.ts)
└── features/                     # Módulos independentes por funcionalidade
    ├── landing/
    ├── institucional/            # Privacidade, Termos, Cookies, Segurança, Sobre, Ajuda
    ├── auth/
    ├── shell/                    # AppShell, Sidebar, Topbar, Ctrl+K, Backup, Recovery
    ├── hoje/
    ├── agenda/
    ├── foco/
    ├── habitos/
    ├── ideias/
    ├── diario/                   # Volumes, folhas pautadas, figurinhas, virada 3D
    ├── metas/
    ├── biblioteca/               # Catálogo, leitor, revisões e Quadro interativo completo
    ├── espacos/
    ├── chat/
    └── configuracoes/            # Conta, aparência, offline, push, IA/chaves, MCP, histórico
```

### Regras de Fronteira entre Camadas

1. `src/app/` contém apenas definição de rotas, metadata, Route Handlers finos e composição das views exportadas por `src/features/*`.
2. Cada pasta em `src/features/<feature>/` expõe sua API pública por `index.ts`; outras features importam apenas de `index.ts`.
3. `src/shared/` **nunca** importa de `src/features/` ou `src/app/`.
4. `src/shared/server/` contém código exclusivamente de servidor (banco, criptografia, sessões, cotas, Storage, rate limit) e nunca é importado em componentes cliente.
5. Comunicação entre features (ex.: `Hoje` resumindo `Agenda`/`Foco`/`Hábitos`, `Chat IA` propondo itens para múltiplos módulos, `Metas` vinculadas a tarefas/hábitos/foco) ocorre via `CadernoProvider` e contratos tipados em `src/shared/types/`.

## 3. Estratégia de Persistência, Segurança e Storage

- **Adapter único (`src/shared/server/db.ts`):** ativa **PostgreSQL (`pg.Pool`)** quando `DATABASE_URL` está configurada (ex.: Supabase) e faz fallback automático para **SQLite (`node:sqlite`)** local/testes sem `DATABASE_URL`. Traduz `?` para `$1..$n` preservando literais/comentários e usa `pg_advisory_xact_lock` / `FOR UPDATE` em operações críticas (`saveVersion`, `recovery`, `consumeRateLimit`, `reserveChatCall` e cotas).
- **Schema e RLS (`supabase/migrations/20261214000000_caderno_schema.sql`):** cria as 16 tabelas em `public` com `ROW LEVEL SECURITY` habilitado e privilégios revogados para `anon`/`authenticated`, bloqueando acesso direto pela PostgREST API.
- **Storage privado (`src/shared/server/blob-storage.ts`):** quando `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SECRET_KEY` estão configuradas no servidor, grava anexos da Biblioteca (`caderno-library`) e figurinhas cifradas do Diário (`caderno-stickers`) sob chaves `<sha256(owner)>/<sha256(bytes)>`, mantendo fallback inline `BYTEA`/`BLOB` sem chave de Storage.
- **Regras de negócio completas:** consulte [Regras de Negócio](regras-de-negocio.md).

## 4. Limites de Ambiente (Referência `obsidian-mind`)

- Conforme `brain/Gotchas.md` do cofre `obsidian-mind`, a máquina possui **11 GiB de RAM**: manter `jest --maxWorkers=2` em `npm test` (e `--maxWorkers=1` em execuções focadas sob pressão de memória).
- Validar separadamente o contrato PostgreSQL com `npm run test:sql` (PGlite via `--experimental-vm-modules`), pois o loader WASM do PGlite conflita com a transformação CJS de `web-push` na suíte padrão.
