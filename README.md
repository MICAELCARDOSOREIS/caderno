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
- **Testes:** Jest + React Testing Library

## Documentação e Planejamento

Antes de iniciar qualquer implementação, consulte:
- [Constituição do Projeto](.specify/memory/constitution.md)
- [Especificação do Produto](.specify/spec.md)
- [Sistema de Design](docs/design-system.md)
- [Arquitetura do Sistema](docs/arquitetura.md)
- [Plano por Features](docs/plano-por-features.md)
- [ADRs (Decisões Arquiteturais)](docs/adr/)

## Execução

Use Node.js 24 com SQLite integrado. O servidor cria o banco em `.data/caderno.sqlite`. Para hospedagem, configure `CADERNO_DB_PATH` em volume persistente e consulte o [ADR 005](docs/adr/ADR-005-autenticacao-sqlite.md). Contas novas começam vazias. Os dados antigos do navegador permanecem no localStorage sem associação automática a uma conta.

Hoje e Agenda usam o fuso de São Paulo. Para conectar a sua API e cadastrar modelos, siga o [guia do Chat](docs/ia.md). A Ajuda local está disponível desde a primeira entrada.

```bash
npm ci
npm run dev
```

## Verificação

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

O E2E executa o build de produção na porta 3417 com banco temporário e IA local. Defina `CADERNO_CAPTURAS` com um diretório para salvar imagens do fluxo.

## Conta e navegação

Para habilitar a recuperação, abra o ícone de chave **Recuperação da conta** na parte inferior do menu, confirme a senha atual e guarde o código fora do aplicativo. Um novo código substitui o anterior. Em **Entrar → Esqueci minha senha**, use e-mail, código e nova senha. O código só pode ser usado uma vez e a redefinição revoga as sessões anteriores. Sem código previamente gerado ou sessão com a senha atual, não há recuperação por e-mail.

O cronômetro acompanha a navegação na mesma sessão da página. Recarregar a aba ou sair da conta reinicia o relógio. Hábitos registram as datas das novas marcações no fuso de São Paulo. No Chat, o ditado usa o serviço de reconhecimento do navegador, que pode processar áudio remotamente. Revise a transcrição antes de enviar.

Para revisar todas as rotas após o build, execute `CADERNO_CAPTURAS=/tmp/caderno-telas npm run test:e2e`. O fluxo grava 48 imagens, mede largura e verifica acessibilidade com axe-core.
