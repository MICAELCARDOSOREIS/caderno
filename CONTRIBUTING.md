# Guia de Contribuição — Caderno.

Obrigado por se interessar em contribuir com o **Caderno.**! Este documento descreve como configurar o ambiente local, as regras de arquitetura e design do projeto e o fluxo esperado para envio de contribuições.

Antes de começar, leia também nosso [Código de Conduta](CODE_OF_CONDUCT.md) e a [Constituição do Projeto](.specify/memory/constitution.md).

## Sumário

- [Pré-requisitos](#pré-requisitos)
- [Configuração do Ambiente Local](#configuração-do-ambiente-local)
- [Arquitetura e Limites de Código](#arquitetura-e-limites-de-código)
- [Sistema de Design](#sistema-de-design)
- [Fluxo de Branches e Commits](#fluxo-de-branches-e-commits)
- [Verificações Obrigatórias](#verificações-obrigatórias)
- [Abrindo um Pull Request](#abrindo-um-pull-request)

---

## Pré-requisitos

- **Node.js 24** (recomendado via `nvm` ou `fnm`) e `npm`
- **Git**
- **Chromium** (apenas se for executar testes E2E locais com `npm run test:e2e`)
- Opcional: **PostgreSQL / Supabase** (caso queira testar fora do fallback automático em SQLite)

## Configuração do Ambiente Local

1. Faça um fork do repositório e clone localmente:

```bash
git clone https://github.com/<seu-usuario>/caderno.git
cd caderno
```

2. Instale as dependências:

```bash
npm ci
```

3. Configure o ambiente (opcional para uso básico):
   - Sem `DATABASE_URL`, o Caderno cria automaticamente um banco SQLite local em `.data/caderno.sqlite`.
   - Para usar Supabase/PostgreSQL e Storage privado, copie `.env.example` para `.env.local`, preencha as variáveis e consulte o [ADR 007](docs/adr/ADR-007-supabase-postgres-storage.md).

4. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

Acesse `http://localhost:3000`.

---

## Arquitetura e Limites de Código

O projeto segue arquitetura modular baseada em **MVVM por feature**, documentada em [docs/arquitetura.md](docs/arquitetura.md):

- `src/app/` — Rotas do Next.js App Router e Route Handlers `/api/*` (camada fina).
- `src/features/<feature>/` — Módulos independentes (`landing`, `institucional`, `auth`, `shell`, `hoje`, `agenda`, `foco`, `habitos`, `ideias`, `diario`, `metas`, `biblioteca`, `espacos`, `chat`, `configuracoes`), expostos via `index.ts`.
- `src/shared/` — Primitivos de UI (`ui/`), utilitários/store (`lib/`), contratos (`types/`) e infraestrutura exclusiva de servidor (`server/`).

### Regras essenciais

1. **Nunca importe `src/features/*` dentro de `src/shared/*`** nem atravesse fronteiras internas de outra feature fora do `index.ts`.
2. **Respeite os invariantes e limites** descritos em [docs/regras-de-negocio.md](docs/regras-de-negocio.md) (ex.: Diário pessoal isolado do contexto automático da IA; validações no servidor).
3. **Valide os limites arquiteturais** rodando `npm run check:arch`.
4. **Mantenha o idioma consistente:** código de interface, documentação, specs, ADRs e mensagens de commit devem ser escritos em **português (pt-BR)**.

---

## Sistema de Design

O Caderno. adota estética editorial monocromática com **apenas 6 papéis semânticos** (nenhuma cor decorativa fora dos papéis):

- **Âmbar (`--role-focus`):** Foco do Dia e cronômetro.
- **Azul (`--role-work`):** Trabalho, documentos e projetos.
- **Violeta (`--role-personal`):** Pessoal e leituras.
- **Celeste (`--role-habit`):** Hábitos e constância diária.
- **Grafite (`--role-done`):** Itens concluídos.
- **Carmesim (`--role-urgent`):** Alertas reais e prazos críticos.

Consulte [docs/design-system.md](docs/design-system.md) antes de criar ou alterar interfaces.

---

## Fluxo de Branches e Commits

- A branch de integração principal de desenvolvimento é `develop`.
- **Nunca faça commits diretos na `main`.**
- Crie uma branch descritiva a partir de `develop`:
  - `feat/<nome-da-feature>` para novas funcionalidades
  - `fix/<nome-da-correcao>` para correções de bugs
  - `docs/<assunto>` para documentação
  - `refactor/<escopo>` para refatorações

### Padrão de Commits

Utilizamos **Conventional Commits** com descrição em **português (pt-BR)**:

```text
<tipo>(<escopo>): <descrição curta no imperativo>
```

Exemplos:
- `feat(agenda): adiciona filtro por recorrência semanal`
- `fix(foco): preserva tempo restante ao recarregar página`
- `docs(readme): atualiza instruções de execução com Supabase`
- `test(biblioteca): cobre importação de arquivos no quadro`

---

## Verificações Obrigatórias

Antes de abrir um Pull Request, execute todas as verificações e garanta que passem sem erros:

```bash
npm run check:arch
npm run typecheck
npm run lint
npm test
npm run test:sql
npm run build
```

Ou use o atalho unificado:

```bash
npm run verify && npm run build
```

> **Nota de memória:** `npm test` usa `--maxWorkers=2` para manter consumo controlado de RAM. `npm run test:sql` valida a migração PostgreSQL, RLS e Storage contra PGlite em memória.

Se alterar fluxos visuais ou críticos de navegador, execute também:

```bash
npm run test:e2e
```

---

## Abrindo um Pull Request

1. Certifique-se de que sua branch está atualizada com `develop`.
2. Preencha completamente o [template de Pull Request](.github/PULL_REQUEST_TEMPLATE.md).
3. Descreva claramente o problema resolvido, as decisões tomadas e os testes executados.
4. Caso a mudança introduza decisão arquitetural relevante, registre um ADR em `docs/adr/`.
5. Aguarde a passagem do CI e a revisão do mantenedor.
