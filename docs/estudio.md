# Quadro, Estúdio e Conhecimento — Caderno.

Documentação funcional do espaço de criação e estudo na **Biblioteca**, alinhada a `brain/Regras de Engenharia.md` e `brain/Gotchas.md` do Obsidian Mind e às regras em [regras-de-negocio.md](regras-de-negocio.md).

## 1. Quadro Interativo Unificado (`/biblioteca`)

Cada documento da Biblioteca possui seu próprio **Quadro interativo**, eliminando janelas modais separadas de edição:

- **Folhas de texto (Word/Markdown):** editáveis diretamente na grade, com barra de formatação junto à folha, redimensionamento (`280 px` a `1600 px`), modo foco, histórico de versões, post-its na página e **Assistente IA** integrado inserindo conteúdo diretamente na folha ativa (com desfazer/refazer).
- **Mapas mentais expandidos na grade:**
  - **Estilo Círculos:** conceitos circulares com fonte manuscrita, setas direcionais (incluindo ida e volta) e caixas de explicação arrastáveis de forma independente.
  - **Estilo Cartões:** cartões arredondados com ramificações curvas mantendo os mesmos dados ao alternar entre estilos.
  - Ações integradas: `+ Ramo` já conectado ao conceito ativo, painel **Conexões** sob demanda, **Alinhar em linha**, desfazer/refazer do mapa e exportação em **PNG, SVG e PDF**. Mapas gerados no Chat abrem diretamente como cópia editável no Quadro.
- **Formas, Post-its e Desenho:** barra lateral dedicada para textos livres, formas (`retângulo`, `elipse`, `losango`, `seta`), post-its nas 6 cores semânticas e desenho livre (`BoardSketch`).
- **Estruturas de organização e diagramação:** diagramas **Mermaid** (`BoardMermaid`), quadros **Kanban** (`BoardKanban`), **Tabelas** (`BoardTable`), **Linhas do tempo** (`BoardTimeline`), cronômetro no quadro (`BoardTimer`) e galeria de **Templates** (`BoardTemplatesModal`).
- **Páginas em blocos:** criação e edição em painel lateral integrado no quadro com blocos `/texto`, `/título`, `/tarefa`, `/tabela`, `/imagem` e opção de duas colunas.

## 2. Grade, Molduras, Navegação e Apresentação

- **Malha adaptável ao zoom:** opções `Pontilhado`, `Quadriculado` e `Liso` com espaçamento dinâmico por nível de zoom (`gridStep`).
- **Organização inteligente:** alinhamento automático ao arrastar com guias temporárias (`Alt` libera o arraste) e botão **Organizar quadro** para distribuir itens sem sobreposição, respeitando itens travados, grupos, molduras e a largura do cabeçalho de mapas mentais.
- **Seleção múltipla e menu contextual:** seleção por `Shift + clique` ou arraste de área (marquee), com ações de centralizar, duplicar, agrupar/desagrupar, bloquear/desbloquear, envolver em moldura e excluir (reversível via lixeira). Botão direito abre o menu contextual tanto em cartões quanto diretamente sobre nós de mapas mentais (sem seleção de texto ativa).
- **Histórico global do quadro:** `Ctrl+Z` / `Ctrl+Shift+Z` (e botões no topo) desfazem/refazem ações de grupo atomicamente preservando as preferências atuais de malha (`grid`, `snap`, `mini`).
- **Molduras (Frames):** áreas nomeadas e redimensionáveis (`280×200 px` a `2400×1800 px`) com contador de itens; arrastar o cabeçalho move os itens contidos juntos, mantendo livre o ajuste individual interno.
- **Minimapa e Modo Apresentação:** minimapa clicável no canto inferior e modo **Apresentar** em tela cheia (`data-present="true"`), ocultando controles de edição e permitindo navegar entre molduras (`←` / `→` ou botões) e sair com `Escape`.

## 3. Grafo de Conhecimento, Estudo com IA e Revisão Espaçada

- **Segundo cérebro (Grafo de conhecimento):** navega entre espaços, materiais, ideias, tarefas e metas; exibe vínculos explícitos em linha contínua e sugestões locais em linha tracejada.
- **Estudo com IA e Referências:** envia apenas os materiais escolhidos após confirmação explícita. No Chat, **Contexto do projeto** envia prévia aprovada (até 8 itens vinculados, máx. 6.000 caracteres) somente no próximo envio, e **Buscar estudos** consulta a API Crossref apenas com os termos informados (mín. 3 caracteres).
- **Flashcards e Revisões:** até 30 pares por resposta salvos no material indicado; acertos agendam revisões em `1, 3, 7, 14 e 30` dias e erros reiniciam para `1` dia.
