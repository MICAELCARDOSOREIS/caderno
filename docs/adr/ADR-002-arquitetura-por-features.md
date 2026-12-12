---
date: "2026-12-11"
description: "ADR-002: Organização do código por features independentes (vertical slices) em src/features/"
status: accepted
project: "Caderno."
tags:
  - decision
  - adr
  - architecture
---

# ADR-002: Arquitetura Modular por Features

## Status

`accepted`

## Contexto

O usuário definiu que o desenvolvimento será feito **por features** (uma funcionalidade por vez, completa e verificável). Sem fronteiras claras, componentes e estados de diferentes módulos (ex.: Agenda, Foco, Hábitos, Chat IA) tendem a se acoplar no diretório `app/` ou em pastas genéricas `components/`.

## Alternativas Consideradas

1. **Organização por tipo técnico (`components/`, `hooks/`, `services/` globais):**
   - Prós: familiar em projetos pequenos.
   - Contras: dificulta isolar, testar e evoluir uma feature sem tocar arquivos espalhados por todo o projeto.
2. **Organização modular por features (`src/features/<feature>/`) + `src/shared/` + `src/app/` fino:**
   - Prós: alta coesão por domínio, facilita trabalho incremental por fatia vertical, testes colocados junto da feature.
   - Contras: requer disciplina para respeitar imports via `index.ts` público e evitar dependências circulares.

## Decisão

Adotar **arquitetura modular por features** em `src/features/<feature>/`, mantendo `src/app/` apenas como camada fina de roteamento e `src/shared/` restrito a primitivos sem regra de negócio.

## Consequências

- **Positivas:** cada feature do plano pode ser implementada, testada e revisada de forma isolada.
- **Negativas / Trade-offs:** pontos de integração entre features (ex.: painel `Hoje` lendo `Agenda`, `Foco` e `Hábitos`) devem ser modelados explicitamente via contratos públicos.
- **Verificação / Testes exigidos:** revisão de imports entre features e testes unitários/de integração por feature.

## Related

- `../arquitetura.md`
- `../plano-por-features.md`
