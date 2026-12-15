---
date: "2026-12-15"
description: "ADR-008: Adoção do padrão MVVM Sofisticado (View -> ViewModel -> UseCase -> Model <- Infra + DI Container)"
status: accepted
project: "Caderno."
tags:
  - decision
  - adr
  - architecture
  - mvvm
---

# ADR-008: Arquitetura MVVM Sofisticado

## Status

`accepted`

## Contexto

Com a evolução das features do **Caderno.** (como `auth`, `metas`, `biblioteca`, `diario` e `chat`), componentes React passaram a acumular lógica de negócio, validações de domínio, chamadas HTTP (`fetch`), tradução de erros de rede e gerenciamento de estado de tela num mesmo arquivo ou espalhados no `CadernoProvider`. Isso dificulta testes unitários isolados sem DOM, aumenta o acoplamento com APIs HTTP e mistura regras de domínio com estado visual.

## Decisão

Adotar o padrão **MVVM Sofisticado** sobre a arquitetura modular por features ([ADR-002](ADR-002-arquitetura-por-features.md)), mantendo `src/app/` apenas como camada fina de roteamento e Route Handlers, e preservando a regra de fronteira de que `src/shared/` nunca importa `src/features/`.

### Camadas e Fluxo de Dependência

`View → ViewModel → UseCase → Model (interfaces e erros) ← Infra`

1. **`model/`** (puro, sem React, Next ou `fetch`):
   - Entidades e DTOs locais da feature/núcleo.
   - Hierarquia de erros de domínio em `src/shared/model/errors/DomainErrors.ts` (`DomainError`, `ValidationError`, `AuthError`, `DataSourceError`, `ConflictError`, `QuotaExceededError`).
   - Interfaces de DataSources (`IXxxDataSource`).
2. **`infra/`** (implementações concretas e tradução de erros):
   - Única camada autorizada a executar `fetch` (via `@/shared/infra/http/httpClient`), acessar storage de navegador ou integrar SDKs externos.
   - Padrão **Dual DataSource**: implementação HTTP (`Http*DataSource`) para produção e implementação em memória (`Memory*DataSource`) para testes rápidos e desenvolvimento isolado.
   - Traduz erros técnicos e códigos HTTP para `DomainError`.
3. **`usecase/`** (puro, sem React, Next ou `fetch`):
   - Contratos (`IXxxUseCases`) e implementações (`XxxUseCases`) que concentram regras de negócio, validações de domínio e orquestração entre DataSources.
4. **`di/container.ts`** (Composition Root):
   - `src/shared/di/container.ts` instancia os recursos e configurações compartilhados de infraestrutura.
   - Cada feature migrada mantém `src/features/<feature>/di/container.ts` para montar seus próprios DataSources e UseCases uma única vez fora do render, respeitando o isolamento `src/shared/` ↛ `src/features/`.
5. **`viewmodel/`** (`useXxxViewModel`):
   - Custom Hooks que gerenciam estado reativo de aplicação (`loading`, `error`, dados), expõem ações de domínio e recebem o UseCase via **parâmetro padrão** (`useCases: IXxxUseCases = container.xxxUseCases`), permitindo consumo direto na View e injeção simples de fakes nos testes.
   - Proibido conter JSX ou chamar navegação (`next/navigation`).
6. **`view/`**:
   - Componentes React que renderizam os estados (`loading`, `error`, vazio e sucesso), mantêm apenas estado puramente visual (inputs, modais, abas) e executam navegação quando necessário.
   - Proibido conter regras de negócio de domínio, `fetch` direto ou `try/catch` de infraestrutura.

## Estratégia de Migração Incremental

A adoção ocorre de forma incremental (*Strangler Fig*) por feature, mantendo `src/features/<feature>/index.ts` retrocompatível com as rotas em `src/app/` e garantindo aprovação contínua em `typecheck`, `lint`, `test`, `test:sql` e `build` ao término de cada fase.

## Consequências

- **Positivas:** testabilidade pura de regras de negócio (`UseCases`) sem jsdom/React; testes rápidos de `ViewModels` via `renderHook` com fakes ou `Memory*DataSource`; separação explícita entre estado de UI e estado/regra de aplicação.
- **Negativas / Trade-offs:** maior número de arquivos por feature migrada; necessidade de disciplina nas revisões para impedir vazamento de `fetch` na View/ViewModel ou de `react` no Model/UseCase.

## Related

- [ADR-002: Arquitetura Modular por Features](ADR-002-arquitetura-por-features.md)
- [Arquitetura do Sistema](../arquitetura.md)
