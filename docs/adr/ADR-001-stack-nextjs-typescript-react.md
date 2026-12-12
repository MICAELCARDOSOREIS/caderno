---
date: "2026-12-11"
description: "ADR-001: Adoção de Next.js (App Router), TypeScript estrito e React como stack principal do Caderno."
status: accepted
project: "Caderno."
tags:
  - decision
  - adr
  - stack
---

# ADR-001: Stack Next.js, TypeScript e React

## Status

`accepted`

## Contexto

O projeto **Caderno.** requer uma aplicação web responsiva com páginas públicas de marketing/autenticação (Landing, Entrar, Criar conta) e um workspace autenticado rico em interatividade (Agenda, Foco do Dia, Hábitos, Ideias, Metas, Biblioteca, Espaços e Chat IA), conforme especificado em `.specify/spec.md`.

## Alternativas Consideradas

1. **Next.js (App Router) + TypeScript + React + Tailwind CSS:**
   - Prós: roteamento integrado por pasta (`app/`), suporte nativo a Server/Client Components, otimização de fontes (`next/font`), fácil evolução para API Routes/Server Actions quando houver backend real.
   - Contras: exige cuidado com fronteira entre Server Components e Client Components (ilhas interativas).
2. **Vite + React SPA puro:**
   - Prós: build mais simples para SPA pura.
   - Contras: exige biblioteca externa de roteamento e refatoração futura caso haja necessidade de SSR/SEO para a Landing Page ou endpoints server-side.

## Decisão

Adotar **Next.js (App Router) + TypeScript (`strict: true`) + React + Tailwind CSS**, atendendo à escolha explícita do usuário e permitindo SEO na Landing Page + interatividade isolada nas rotas do aplicativo.

## Consequências

- **Positivas:** roteamento limpo com Route Groups `(marketing)`, `(auth)` e `(app)`; tipagem estrita ponta a ponta; base pronta para futura persistência server-side.
- **Negativas / Trade-offs:** componentes que usam `localStorage`, timers ou eventos de navegador precisam declarar `'use client'` explicitamente.
- **Verificação / Testes exigidos:** `npm run typecheck`, `npm run lint`, `npm run build` e testes de componentes com Vitest + Testing Library.

## Related

- `../../.specify/spec.md`
- `../arquitetura.md`
