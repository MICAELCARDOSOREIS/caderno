# AGENTS.md — Caderno.

Instruções para agentes de IA trabalhando neste repositório.

## Memória e Regras Globais (`obsidian-mind`)

- O cofre `~/Documentos/obsidian-mind` é a fonte única de verdade. Antes de tarefas relevantes, consultar o MCP `om` (`search`, `expand`, `recall`) ou ler `brain/` e `reference/` diretamente em caso de fallback.
- Toda comunicação, specs, planos, ADRs, comentários relevantes e mensagens de commit devem estar em **português (pt-BR)**.
- Commits sempre com a identidade de Micael Cardoso Reis (nunca adicionar IA como coautora).
- Trabalhar na branch `develop` e em branches de feature (`feat/<nome>`), nunca commitar direto em `main`.

## Mapa do Repositório

- `.specify/` — Constituição e especificação oficial do produto (Spec Kit).
- `docs/` — Sistema de design (`design-system.md`), arquitetura (`arquitetura.md`), plano por features (`plano-por-features.md`) e `docs/adr/`.
- `src/app/` — Rotas do Next.js App Router (camada fina).
- `src/features/` — Módulos independentes por feature (`hoje`, `agenda`, `foco`, `habitos`, `ideias`, `metas`, `biblioteca`, `chat`, `shell`, `auth`, `landing`).
- `src/shared/` — UI primitiva e utilitários sem regra de negócio de domínio.

## Regras de Arquitetura e Qualidade

1. Desenvolver **uma feature por vez**, seguindo `docs/plano-por-features.md`.
2. Respeitar os limites de `src/features/<feature>/index.ts` e nunca importar `src/features/*` dentro de `src/shared/`.
3. Seguir rigorosamente os tokens monocromáticos e os 6 papéis semânticos em `docs/design-system.md` (nenhuma cor decorativa fora dos papéis).
4. Limitar workers de teste se necessário por conta dos 11 GiB de RAM da máquina.
5. Evidência antes de afirmação: rodar `typecheck`, `lint`, testes e `build` antes de concluir qualquer feature.
