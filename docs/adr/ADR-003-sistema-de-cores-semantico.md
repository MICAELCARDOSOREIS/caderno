---
date: "2026-12-11"
description: "ADR-003: Sistema visual monocromático com seis papéis semânticos exclusivos de cor"
status: accepted
project: "Caderno."
tags:
  - decision
  - adr
  - design-system
---

# ADR-003: Sistema Visual Monocromático com 6 Papéis Semânticos

## Status

`accepted`

## Contexto

O design de referência (`Sem título.pdf`) define como identidade central do Caderno. a frase: *"Base monocromática com seis papéis semânticos. Nenhuma cor aparece por enfeite."*

## Alternativas Consideradas

1. **Tema único escuro ou claro com cores decorativas livres:**
   - Contras: descaracteriza o produto e quebra a leitura imediata dos papéis de cada item.
2. **Tokens CSS semânticos rígidos + contexto claro (Landing/Auth) e escuro (App):**
   - Prós: fidelidade total ao design de referência, contraste consistente e clareza cognitiva.

## Decisão

Implementar tokens CSS explícitos em `docs/design-system.md` separando:
- Superfícies monocromáticas claras (Landing/Auth) e escuras (App).
- Exatamente **6 papéis semânticos**: `focus` (Âmbar), `work` (Azul), `personal` (Violeta), `habit` (Celeste), `done` (Grafite) e `urgent` (Carmesim).

## Consequências

- **Positivas:** consistência visual entre todas as 12 telas e facilidade de auditoria de acessibilidade (contraste WCAG AA).
- **Negativas / Trade-offs:** desenvolvedores e agentes não devem usar cores arbitrárias do Tailwind fora dos tokens definidos.
- **Verificação / Testes exigidos:** auditoria visual das telas e verificação de contraste/acessibilidade.

## Related

- `../design-system.md`
