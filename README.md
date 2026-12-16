# Caderno.

![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-111111?style=flat-square)
![Node.js 24](https://img.shields.io/badge/Node.js-24-111111?style=flat-square)
![Next.js 15](https://img.shields.io/badge/Next.js-15-111111?style=flat-square)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-111111?style=flat-square)
![Idioma pt-BR](https://img.shields.io/badge/idioma-pt--BR-111111?style=flat-square)

Organizador pessoal calmo em preto e branco para seu foco, sua agenda, seus hábitos, seu diário e seus estudos — onde cada cor tem uma única responsabilidade.

## Sobre o Projeto

O **Caderno.** reúne em um único espaço:
- **Hoje e Foco do Dia:** visão integrada do dia, prioridade única diária com cronômetro de 25 minutos resiliente a recarga (Âmbar), fechamento do dia, revisão semanal e produtividade mensal.
- **Agenda:** compromissos de Trabalho (Azul) e Pessoal (Violeta) em formato 24h, urgências reais (Carmesim), recorrência e importação de calendário externo.
- **Hábitos:** metas diárias leves com marcação em um toque (Celeste) e histórico por data no fuso de São Paulo.
- **Ideias, Metas e Espaços:** captura rápida com busca global (`Ctrl+K`), progresso segmentado vinculado a tarefas/hábitos/foco e espaços customizados na barra lateral.
- **Biblioteca e Quadro Interativo:** catálogo com busca sem acentos, anexos (PDF/arquivos), revisão espaçada e **Quadro interativo** por documento — com folhas Word/Markdown editáveis na grade, mapas mentais expandidos (círculos e cartões), formas, post-its, desenho livre, Mermaid, Kanban, tabela, linha do tempo, templates, molduras, organização automática, minimapa e modo apresentação em tela cheia.
- **Diário Pessoal:** múltiplos volumes com capas, folhas pautadas (15 linhas), figurinhas posicionáveis nos quatro cantos cifradas em repouso e isolamento estrito da IA.
- **Chat IA e MCP:** Ajuda local imediata e suporte a provedores/modelos próprios (incluindo OmniRoute), propostas estruturadas multi-módulo com confirmação explícita, memória opcional e servidor MCP autenticado.
- **Configurações, Offline e Transparência:** área offline cifrada (`AES-GCM` no `IndexedDB`), Web Push opt-in, histórico de 10 versões, backup JSON/Markdown e páginas públicas de Privacidade (LGPD), Termos, Cookies, Segurança, Sobre e Central de Ajuda.

## Stack Tecnológica

- **Framework:** Next.js 15 (App Router)
- **Linguagem:** TypeScript (`strict: true`)
- **UI:** React 19 + Tailwind CSS v4 (tokens monocromáticos + 6 papéis semânticos)
- **Persistência:** PostgreSQL (Supabase) + Supabase Storage privado com fallback automático em SQLite (`node:sqlite`) — veja [ADR 007](docs/adr/ADR-007-supabase-postgres-storage.md)
- **Testes:** Jest 30 + React Testing Library + PGlite (`test:sql`) + E2E em Chromium

## Documentação e Planejamento

Antes de iniciar qualquer implementação, consulte:
- [Constituição do Projeto](.specify/memory/constitution.md)
- [Especificação do Produto](.specify/spec.md)
- [Regras de Negócio](docs/regras-de-negocio.md)
- [Sistema de Design](docs/design-system.md)
- [Arquitetura do Sistema](docs/arquitetura.md)
- [Plano por Features](docs/plano-por-features.md)
- [Guia de IA e Chat](docs/ia.md)
- [Quadro, Estúdio e Conhecimento](docs/estudio.md)
- [Operação, Docker, Offline e Push](docs/operacao.md)
- [ADRs (Decisões Arquiteturais)](docs/adr/)

## Execução

Use Node.js 24. Sem `DATABASE_URL`, o servidor cria automaticamente um banco SQLite em `.data/caderno.sqlite` (configurável por `CADERNO_DB_PATH`). Para PostgreSQL (Supabase) e Storage privado, copie `.env.example` para `.env.local`, aplique `supabase/migrations/20261214000000_caderno_schema.sql` e consulte o [ADR 007](docs/adr/ADR-007-supabase-postgres-storage.md).

Contas novas começam vazias. Dados antigos no `localStorage` nunca são associados automaticamente a uma conta. Hoje, Agenda, Hábitos e lembretes usam o fuso `America/Sao_Paulo`. Para conectar sua API e cadastrar modelos de IA, siga o [guia de IA](docs/ia.md) — a Ajuda local funciona desde o primeiro acesso.

```bash
npm ci
npm run dev
```

## Verificação

```bash
npm run typecheck
npm run lint
npm test
npm run test:sql
npm run build
npm run test:e2e
```

O `npm test` usa `--maxWorkers=2` por segurança de memória (11 GiB RAM). O `npm run test:sql` valida a migração PostgreSQL, RLS nas 16 tabelas e Storage privado contra PGlite real em memória. O E2E executa o build de produção na porta `3417` com banco temporário e IA local; defina `CADERNO_CAPTURAS` para salvar capturas de tela e rodar auditoria `axe-core`.

## Conta, Recuperação e Privacidade

- **Recuperação de conta:** gere e guarde o código de 160 bits em **Configurações → Recuperação da conta** (confirmando a senha atual). Um novo código substitui o anterior. Em **Entrar → Esqueci minha senha**, use e-mail, código e nova senha; o código é de uso único e revoga todas as sessões anteriores. Não há recuperação por e-mail sem código salvo.
- **Foco resiliente:** o cronômetro registra o término pelo prazo final (`endsAt`), preservando minutos e progresso mesmo após recarregar a página, sem duplicação.
- **Voz e IA:** no Chat, o ditado usa o reconhecimento do navegador (que pode processar áudio remotamente) — revise antes de enviar. O Diário pessoal nunca entra no contexto automático da IA.

## Como Contribuir

Contribuições são bem-vindas! Antes de abrir uma issue ou enviar um Pull Request:

1. Leia o [Guia de Contribuição](CONTRIBUTING.md) para configurar o ambiente local, entender as regras de arquitetura (`npm run check:arch`), o sistema de design e o padrão de commits.
2. Siga nosso [Código de Conduta](CODE_OF_CONDUCT.md).
3. Para relatar vulnerabilidades de segurança, consulte a [Política de Segurança](SECURITY.md) (não abra issues públicas).
4. Acompanhe a evolução do projeto no [Changelog](CHANGELOG.md).

## Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](LICENSE) para mais detalhes.
