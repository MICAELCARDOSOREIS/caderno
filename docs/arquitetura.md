# Arquitetura do Sistema — Caderno.

## 1. Stack Definida

- **Framework:** Next.js (App Router)
- **Linguagem:** TypeScript (`strict: true`)
- **UI:** React + Tailwind CSS (com tokens CSS para base monocromática e 6 papéis semânticos)
- **Testes:** Vitest + React Testing Library (testes unitários e de componentes por feature) + verificação de build/typecheck/lint

## 2. Arquitetura Modular por Features

Para manter o código organizado, escalável e alinhado ao desenvolvimento **feature por feature**, o projeto adota estrutura modular orientada a domínio em `src/features/`:

```text
src/
├── app/                        # Rotas Next.js App Router (camada fina de roteamento)
│   ├── (marketing)/page.tsx    # Landing Page (/)
│   ├── (auth)/entrar/page.tsx  # Login (/entrar)
│   ├── (auth)/criar-conta/     # Cadastro (/criar-conta)
│   └── (app)/                  # Layout autenticado (Sidebar + Topbar)
│       ├── hoje/page.tsx
│       ├── chat/page.tsx
│       ├── agenda/page.tsx
│       ├── foco/page.tsx
│       ├── habitos/page.tsx
│       ├── ideias/page.tsx
│       ├── metas/page.tsx
│       ├── biblioteca/page.tsx
│       └── espacos/[slug]/page.tsx
├── shared/                     # Primitivos reutilizáveis sem regra de negócio de domínio
│   ├── ui/                     # Botões, Cards, Modais, Badges semânticos, Inputs
│   ├── lib/                    # Utilitários puros (datas pt-BR, formatação 24h, storage)
│   └── types/                  # Tipos globais compartilhados (ex.: SemanticRole)
└── features/                   # Módulos independentes por funcionalidade
    ├── landing/
    ├── auth/
    ├── shell/                  # Sidebar, Topbar, Breadcrumb, Modal Criar Espaço
    ├── hoje/
    ├── agenda/
    ├── foco/
    ├── habitos/
    ├── ideias/
    ├── metas/
    ├── biblioteca/
    └── chat/
```

### Regras de Fronteira entre Camadas

1. `src/app/` contém apenas definição de rotas, metadata e composição das views exportadas por `src/features/*`.
2. Cada pasta em `src/features/<feature>/` possui:
   - `types.ts` — contratos e entidades da feature
   - `data/` ou `services/` — estado, persistência e casos de uso
   - `components/` — componentes de UI da feature
   - `hooks/` — hooks React específicos
   - `__tests__/` — testes da feature
   - `index.ts` — API pública da feature (outras features só importam de `index.ts`)
3. `src/shared/` **nunca** importa de `src/features/` ou `src/app/`.
4. Comunicação entre features (ex.: `Hoje` exibindo resumo de `Agenda`, `Foco` e `Hábitos`, ou `Chat IA` sugerindo tarefas para `Agenda`) ocorre através de hooks/serviços de estado compartilhados de forma explícita e tipada.

## 3. Estratégia de Estado e Persistência (Fase Inicial vs. Evolução)

- **Fase 1 (Foco em UX, UI e Regras de Negócio locais):** camada de persistência abstraída por repositórios tipados com armazenamento local (`localStorage` + seed inicial realista baseado nas telas do PDF, como os dados da Marina para prévia/demonstração).
- **Evolução futura:** substituição transparente dos repositórios locais por API Routes / Server Actions + banco de dados (ex.: PostgreSQL/Supabase) sem alterar os componentes de UI.

## 4. Limites de Ambiente (Referência `obsidian-mind`)

- Conforme `Gotchas.md` do cofre `obsidian-mind`, a máquina possui **11 GiB de RAM**: configurar o runner de testes (Vitest/Jest) com limite conservador de workers para evitar pressão de memória em execuções completas.
- Evitar Playwright; para validação em navegador real, usar Chrome CDP (`--remote-debugging-port=9222`) ou verificação leve local.
