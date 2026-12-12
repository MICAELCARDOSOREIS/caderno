# Caderno.

Organizador pessoal calmo em preto e branco para seu foco, sua agenda e seus hábitos — onde cada cor tem uma única responsabilidade.

## Sobre o Projeto

O **Caderno.** reúne em um único espaço:
- **Foco do Dia:** prioridade única diária com cronômetro de 25 minutos (Âmbar).
- **Agenda:** compromissos de Trabalho (Azul) e Pessoal (Violeta) em formato 24h.
- **Hábitos:** metas diárias leves com marcação em um toque (Celeste).
- **Ideias, Metas, Biblioteca, Espaços e Chat IA:** organização complementar sem ruído visual.

## Stack Tecnológica

- **Framework:** Next.js (App Router)
- **Linguagem:** TypeScript (`strict: true`)
- **UI:** React + Tailwind CSS
- **Testes:** Vitest + React Testing Library

## Documentação e Planejamento

Antes de iniciar qualquer implementação, consulte:
- [Constituição do Projeto](.specify/memory/constitution.md)
- [Especificação do Produto](.specify/spec.md)
- [Sistema de Design](docs/design-system.md)
- [Arquitetura do Sistema](docs/arquitetura.md)
- [Plano por Features](docs/plano-por-features.md)
- [ADRs (Decisões Arquiteturais)](docs/adr/)

## Instalação e Execução *(após inicialização da Feature F0)*

```bash
# Instalar dependências
npm install

# Rodar em desenvolvimento
npm run dev

# Verificações de qualidade
npm run typecheck
npm run lint
npm test
npm run build
```

## Status Atual

- [x] Especificação, Arquitetura, Design System, ADRs e Plano por Features documentados
- [ ] **F0** — Fundação, Design System & Shell
- [ ] **F1** — Landing Page & Prévia Interativa
- [ ] **F2–F11** — Demais features conforme `docs/plano-por-features.md`
