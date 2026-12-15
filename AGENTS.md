# AGENTS.md — Caderno.

Instruções para agentes de IA trabalhando neste repositório.

## Memória e Regras Globais (`obsidian-mind`)

- O cofre `~/Documentos/obsidian-mind` é a fonte única de verdade. Antes de tarefas relevantes, consultar o MCP `om` (`search`, `expand`, `recall`) ou ler `brain/` e `reference/` diretamente em caso de fallback.
- Toda comunicação, specs, planos, ADRs, comentários relevantes e mensagens de commit devem estar em **português (pt-BR)**.
- Commits sempre com a identidade de Micael Cardoso Reis (nunca adicionar IA como coautora).
- Trabalhar na branch `develop` e em branches de feature (`feat/<nome>`), nunca commitar direto em `main`.

## Mapa do Repositório

- `.specify/` — Constituição (`.specify/memory/constitution.md`) e especificação oficial do produto (`.specify/spec.md`).
- `docs/` — Regras de negócio (`regras-de-negocio.md`), sistema de design (`design-system.md`), arquitetura (`arquitetura.md`), IA (`ia.md`), quadro/estúdio (`estudio.md`), operação (`operacao.md`), plano por features (`plano-por-features.md`) e `docs/adr/`.
- `supabase/migrations/` — Migração oficial PostgreSQL + RLS + buckets privados (`ADR-007`).
- `src/app/` — Rotas do Next.js App Router e Route Handlers `/api/*` (camada fina).
- `src/features/` — Módulos independentes por feature (`landing`, `institucional`, `auth`, `shell`, `hoje`, `agenda`, `foco`, `habitos`, `ideias`, `diario`, `metas`, `biblioteca`, `espacos`, `chat`, `configuracoes`).
- `src/shared/` — Primitivos de UI (`ui/`), utilitários/store (`lib/`), contratos (`types/`) e infraestrutura exclusiva de servidor (`server/`), sem importar `src/features/*`.

## Regras de Arquitetura e Qualidade

1. Respeitar integralmente as invariantes e limites em `docs/regras-de-negocio.md`.
2. Respeitar os limites de `src/features/<feature>/index.ts` e nunca importar `src/features/*` dentro de `src/shared/`.
3. Seguir rigorosamente os tokens monocromáticos e os 6 papéis semânticos em `docs/design-system.md` (nenhuma cor decorativa fora dos papéis).
4. Limitar workers de teste (`maxWorkers: 2` em `npm test`) por conta dos 11 GiB de RAM da máquina.
5. Evidência antes de afirmação: rodar `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:sql` e `npm run build` antes de concluir qualquer entrega relevante.
