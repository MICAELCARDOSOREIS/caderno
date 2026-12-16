## Resumo

Descreva de forma objetiva o que foi alterado e o motivo desta mudança.

## Tipo de Mudança

- [ ] `feat` — Nova funcionalidade
- [ ] `fix` — Correção de bug
- [ ] `docs` — Documentação
- [ ] `refactor` — Refatoração sem alteração de comportamento
- [ ] `test` — Adição ou ajuste de testes
- [ ] `chore` — Configuração, build ou manutenção

## Checklist de Qualidade e Arquitetura

- [ ] O PR aponta para `develop` (nunca direto em `main` sem release)
- [ ] Respeita as fronteiras de `src/features/<feature>/index.ts` e não importa `src/features/*` em `src/shared/*`
- [ ] Segue os tokens monocromáticos e os 6 papéis semânticos de `docs/design-system.md`
- [ ] Textos de UI, comentários relevantes e documentação estão em **português (pt-BR)**
- [ ] Documentação / ADRs atualizados quando aplicável (`docs/` e `CHANGELOG.md`)

## Evidências de Verificação

Informe os comandos executados após a última edição:

- [ ] `npm run check:arch`
- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm test`
- [ ] `npm run test:sql`
- [ ] `npm run build`
- [ ] `npm run test:e2e` (quando aplicável)
