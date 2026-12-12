---
date: "2026-12-11"
description: "ADR-004: Persistência local desacoplada por repositórios antes da integração com backend/banco"
status: accepted
project: "Caderno."
tags:
  - decision
  - adr
  - persistence
---

# ADR-004: Persistência Local Desacoplada por Repositórios

## Status

`accepted`

## Contexto

Para entregar valor rápido feature por feature em Next.js sem bloquear a interface na configuração imediata de banco de dados/autenticação externa, precisamos de persistência funcional no navegador que mantenha o estado entre recarregamentos e permita migração futura limpa.

## Alternativas Consideradas

1. **Configurar banco de dados + ORM + Auth real já na Feature 0:**
   - Contras: adiciona infraestrutura pesada antes mesmo de validar os fluxos principais de UI/UX.
2. **Estado apenas em memória (perdido ao recarregar):**
   - Contras: impede testar fluxos reais de criação/edição/conclusão entre páginas.
3. **Camada de repositório tipada com `localStorage` + seed inicial realista:**
   - Prós: funciona imediatamente offline/local, persiste entre rotas e recarregamentos, e permite trocar a implementação do repositório por API/DB depois sem reescrever a UI.

## Decisão

Adotar **repositórios tipados com persistência em `localStorage`** e dados iniciais (seed) fiéis às telas do PDF para a fase inicial de construção por features, deixando a interface pronta para troca futura por backend real.

## Consequências

- **Positivas:** velocidade alta na entrega das fatias verticais; cada feature é testável ponta a ponta no navegador desde o dia 1.
- **Negativas / Trade-offs:** dados ficam locais ao navegador do usuário até a futura feature de sincronização/backend.
- **Verificação / Testes exigidos:** testes unitários dos repositórios (incluindo fallback SSR quando `window` não existe) e testes de fluxo na UI.

## Related

- `../arquitetura.md`
- `../plano-por-features.md`
