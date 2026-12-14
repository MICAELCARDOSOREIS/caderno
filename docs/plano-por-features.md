# Plano de Desenvolvimento por Features — Caderno.

Este plano organiza a construção do **Caderno.** em **fatias verticais (features)** entregáveis. Cada feature só é considerada concluída após passar em: `typecheck`, `lint`, testes automatizados da feature e `build`.

---

## Visão Geral das Features

| Ordem | Feature | Rota(s) | Dependências | Entregável Principal |
|---|---|---|---|---|
| **F0** | Fundação, Design System & Shell | Layout `(app)` | — | Projeto Next.js + TS + Tailwind, tokens, `shared/ui`, Sidebar, Topbar e estado base |
| **F1** | Landing Page & Prévia Interativa | `/` | F0 (tokens) | Hero editorial, prévia interativa funcional (timer, filtros, hábitos), recursos, sistema de cores |
| **F2** | Autenticação | `/entrar`, `/criar-conta` | F0 | Telas divididas de Login/Cadastro, validação, sessão local e redirecionamento para `/hoje` |
| **F3** | Hoje (Dashboard Diário) | `/hoje` | F0, F2 | Saudação, Agenda resumida, Foco do Dia, Hábitos, Acesso rápido e modal `+ Nova tarefa` |
| **F4** | Agenda Semanal | `/agenda` | F0, F3 | Seletor de semana, filtros, lista detalhada 24h, Resumo do dia e criação/edição de tarefas |
| **F5** | Foco do Dia (Pomodoro) | `/foco` | F0, F3 | Cronômetro circular 25:00 interativo, troca de prioridade e cards de orientação |
| **F6** | Hábitos | `/habitos` | F0, F3 | Barra de progresso celeste, cards de hábitos, alternância diária e modal `+ Novo hábito` |
| **F7** | Ideias | `/ideias` | F0 | Busca, filtros (`Todas`/`Fixadas`/`Rascunhos`), ideia fixada, recentes e modal `+ Nova ideia` |
| **F8** | Metas | `/metas` | F0 | Panorama, tabs (`Em andamento`/`Concluídas`), progresso segmentado, atualização e `+ Nova meta` |
| **F9** | Biblioteca | `/biblioteca` | F0 | Filtros por tipo (`Documentos`/`Livros`/`Links`), busca, tabela e modal `+ Adicionar item` |
| **F10** | Espaços Customizados | Modal + `/espacos/[slug]` | F0 | Modal `Criar espaço` com ícone, atualização dinâmica da Sidebar e página do espaço |
| **F11** | Chat IA | `/chat` | F0, F4 | Lista de conversas, busca, chat interativo e fluxo de aplicar sugestões à Agenda |

---

## Detalhamento e Critérios de Aceite por Feature

### F0 — Fundação, Design System & Shell do App
- Inicializar Next.js (App Router) + TypeScript (`strict: true`) + Tailwind CSS + Vitest + Testing Library.
- Configurar fontes e tokens CSS do `docs/design-system.md` (modo claro, modo escuro e 6 papéis semânticos).
- Criar primitivos em `src/shared/ui/` (`Button`, `Card`, `Badge`, `Modal`, `Checkbox`, `Input`, `EmptyState`).
- Implementar `AppShell` (`Sidebar` fixa + `Topbar` com breadcrumb dinâmico + botão contextual) e store/repositório base com seed inicial.
- **Critério de aceite:** app sobe sem erros, `typecheck`, `lint`, `test` e `build` passam.

### F1 — Landing Page (`/`)
- Implementar todas as seções da página 1 do PDF em estilo claro editorial + blocos escuros:
  - Header (`Caderno.`, `Começar agora`)
  - Hero (`Organizador pessoal`, data, `CADERNO.`, `Criar meu caderno`, `Explorar prévia ao vivo`)
  - Prévia interativa (timer 25:00 funcional, filtro `Tudo`/`Trabalho`/`Pessoal`, toggle de hábitos `Água 2L`/`Leitura 20 min`)
  - Recursos (3 colunas) e Sistema de cores (6 papéis semânticos)
  - CTA final e Footer.
- **Critério de aceite:** prévia interativa responde a cliques sem erros e links navegam corretamente.

### F2 — Autenticação (`/entrar`, `/criar-conta`)
- Layout dividido (painel esquerdo escuro `CADERNO.`, painel direito claro).
- Validação de e-mail, senha (mínimo 8 caracteres no cadastro), toggle `Mostrar`/`Ocultar` senha e feedback de erro acessível.
- Sessão local persistida e guarda simples redirecionando para `/hoje` após login/cadastro.
- **Critério de aceite:** fluxos de entrar, criar conta e voltar ao início validados com testes.

### F3 — Hoje (`/hoje`)
- Saudação com nome do usuário e data por extenso.
- Integração visual e funcional com os dados reais de Agenda (filtros + toggle de conclusão), Foco do Dia (timer rápido) e Hábitos (toggle rápido).
- Modal `+ Nova tarefa` adicionando itens à Agenda imediatamente.
- **Critério de aceite:** marcar tarefa ou hábito no `/hoje` reflete nos contadores e persiste ao recarregar.

### F4 — Agenda (`/agenda`)
- Navegação entre semanas (`< Anterior`, `Hoje`, `Próxima >`) e seleção de dia da semana (Seg–Dom).
- Filtros `Tudo`, `Trabalho`, `Pessoal` + tabela com horário 24h, status e card `Resumo do dia`.
- **Critério de aceite:** alternar dia e filtrar categorias atualiza lista e resumo corretamente.

### F5 — Foco do Dia (`/foco`)
- Timer circular SVG com contagem regressiva real (25:00), botões `Iniciar foco`, `Pausar`, `Retomar`, `Reiniciar`.
- Modal/seletor `Trocar prioridade` permitindo escolher ou editar a prioridade única do dia.
- **Critério de aceite:** timer decrementa corretamente e troca de prioridade atualiza `/foco` e `/hoje`.

### F6 — Hábitos (`/habitos`)
- Card `Progresso de hoje` calculando percentual dinâmico.
- Cards de hábitos com toggle `Marcar como concluído` / `Desmarcar` e modal `+ Novo hábito`.
- **Critério de aceite:** criar e concluir hábitos atualiza percentual e sincroniza com `/hoje`.

### F7 — Ideias (`/ideias`)
- Busca em tempo real, filtros (`Todas`, `Fixadas`, `Rascunhos`), card destacado em `Fixada` e grid `Recentes`.
- Modal `+ Nova ideia` e painel/modal para abrir, editar ou fixar/desafixar uma ideia.
- **Critério de aceite:** criar, buscar, filtrar e fixar ideia funciona e persiste.

### F8 — Metas (`/metas`)
- Card `Panorama das metas` destacando a meta de maior progresso.
- Tabs `Em andamento` e `Concluídas`, barras segmentadas por etapas/sessões e ação `Atualizar progresso`.
- Modal `+ Nova meta`.
- **Critério de aceite:** incrementar progresso atualiza percentual e move para `Concluídas` ao atingir 100%.

### F9 — Biblioteca (`/biblioteca`)
- Painel `Tipos de material` com contadores dinâmicos (`Todos`, `Documentos`, `Livros`, `Links`).
- Busca e tabela `Materiais salvos`, modal `+ Adicionar item` e visualização de detalhes ao clicar em `Abrir →`.
- **Critério de aceite:** adicionar e filtrar materiais atualiza contadores e tabela.

### F10 — Espaços Customizados
- Modal `Criar espaço` acessível pela Sidebar (`+ Criar espaço`) com `Nome do espaço` e seletor de `Ícone` (`Projetos`, `Ideias`, `Metas`, `Leitura`).
- Rota `/espacos/[slug]` exibindo o espaço criado e suas notas/itens vinculados.
- **Critério de aceite:** novo espaço aparece imediatamente na Sidebar e é navegável.

### F11 — Chat IA (`/chat`)
- Sub-sidebar de `Conversas` com busca e histórico `Recentes`.
- Área de mensagens com envio de prompt, respostas simuladas/assistidas estruturadas (ex.: organizar tarde, sugerir blocos) e botão explícito para **aplicar sugestão à Agenda** (com confirmação do usuário).
- **Critério de aceite:** usuário consegue criar conversa, enviar mensagem e aplicar uma sugestão diretamente na Agenda.

### Integração após F11

Seguindo o Obsidian Mind (`brain/Regras de Engenharia.md` e `brain/Gotchas.md`), validar em sequência com dois workers de teste. O fluxo de aceite inclui cadastro, sugestão às 14h30, confirmação na Agenda, isolamento ao trocar de conta e recuperação dos dados após novo login. Conferir o menu no celular e a barra lateral no desktop. O E2E usa um banco temporário. A validação ao vivo da NVIDIA depende da configuração em [Chat](ia.md).

### Revisão de interface e acessibilidade

A revisão segue o sistema de design local e as orientações de verificação do Obsidian Mind em `brain/Regras de Engenharia.md` e `brain/Gotchas.md`. O fluxo de aceite cobre foco de teclado e retorno ao acionador, continuidade de Hoje para Foco, ditado quando disponível, histórico móvel, conclusão diária de hábitos, troca de conta e recuperação com código. Capturar 12 rotas no Chromium em 320, 375, 768 e 1440 px e executar axe-core em 375 e 1440 px. Verificar separadamente leitores de tela e microfones reais.

### Continuidade do trabalho e estudo

Seguindo `brain/Regras de Engenharia.md`, `brain/Gotchas.md` e `work/active/2026-12-14-priorizar-registro-de-foco-apos-recarga-no-caderno.md` do Obsidian Mind, validar em sequência com banco temporário.

- Foco registra o bloco pelo prazo de término, inclusive quando vence durante a recarga. Reabrir a mesma sessão deve preservar os minutos e o progresso sem duplicação.
- Hoje → Reorganizar atrasos → Priorizar com IA. Para dois a dez blocos, o provedor sugere uma ordem. O cliente valida a lista inteira e mantém os horários livres calculados localmente. Conferir e confirmar antes de mover. A disponibilidade considera tarefas na Agenda, inclusive eventos já importados.
- Ctrl+K pesquisa mensagens, tarefas, ideias e materiais, incluindo destaques e cartões. Selecionar uma ideia abre os detalhes.
- Biblioteca → Estudar com IA → Flashcards → Salvar para revisão. Até 30 pares por resposta ficam no primeiro material indicado, sem repetir perguntas. Em Revisões, responder, conferir e avaliar. Acertos agendam em 1, 3, 7, 14 e 30 dias. Erros voltam ao intervalo de um dia. A fila inclui materiais ativos e faz parte do backup.
- Offline mantém a base de cada edição cifrada. Conferir criação concorrente, conflito no título e conservação da descrição remota. Ver detalhes em [Operação](operacao.md).
- Verificar separadamente voz, notificações, gestos e recarga sem rede em aparelhos físicos. Registrar sistema, navegador e resultado observado.
