# Quadro, Estúdio e Conhecimento — Caderno.

Documentação funcional do espaço de criação e estudo na **Biblioteca**, alinhada a `brain/Regras de Engenharia.md` e `brain/Gotchas.md` do Obsidian Mind e às regras em [regras-de-negocio.md](regras-de-negocio.md).

## 1. Quadro Interativo Unificado (`/biblioteca`)

> **Etapa atual de reconstrução** — O Quadro abre com grade pontilhada e uma ação **Documento**. Cada quadro pode ter um documento de texto simples, com nome próprio e páginas A4 adicionadas manualmente. O conteúdo, a largura e a posição são salvos automaticamente. O catálogo e a leitura explícita de documentos continuam disponíveis. Os materiais salvos permanecem intactos. As ferramentas descritas abaixo são referência da versão anterior.

**Novo quadro** cria um quadro nomeado sem conteúdo inicial. **Importar** oferece Arquivo, Livro e Link. O arquivo sugere um título editável. Para livros, o autor é opcional. Para links, o endereço é obrigatório e o domínio serve como título quando nenhum é informado. Mais opções reúne pasta, etiquetas, espaço e campos complementares. Os comandos do grafo, do Obsidian Mind e da transferência de catálogo ficam em **Ferramentas**. A duplicação copia o material e os filhos ativos. Os vínculos do grafo continuam nos originais.

### Documento no quadro

Clique em **Documento** para inserir a primeira folha. Edite o nome na barra da folha. Use **Adicionar página** no topo ou **Nova página** no fim. Cada página tem rolagem interna quando o texto ultrapassa a área de escrita. Não há mudança automática de página.

Arraste a alça à esquerda do nome para mover o documento. A alça no canto inferior direito da primeira folha redimensiona todas as páginas mantendo a proporção A4. As duas alças também aceitam as setas do teclado. **Tela cheia** amplia a edição sem alterar a posição no quadro. Use Esc para voltar.

O campo opcional `boardDocument` do material armazena título, páginas, largura e posição. A busca inclui o título e o texto das páginas. O conteúdo anterior do material permanece preservado.

### Referência da versão anterior

A barra superior alterna entre **Documentos**, **Mapas mentais**, **Desenho**, **Diagramas** e **Planejamento**. O quadro abre no modo correspondente ao material principal. Em telas estreitas, o seletor fica no primeiro botão da barra. A troca limpa a busca e a seleção e reenquadra os materiais visíveis, sem gravar novas posições. Busca, minimapa e seleção por área acompanham o modo. O histórico de desfazer continua compartilhado pelo quadro inteiro.

- **Documentos** reúne folhas, páginas em blocos, PDFs e molduras de apresentação. Clique em uma folha para direcionar a formatação, as anotações, os slides e a IA. Fonte, tamanho, alinhamento e entrelinhas se aplicam à folha inteira no editor Word e acompanham o backup JSON.
- **Mapas mentais** inicia com um conceito central em círculos ou cartões. Adicione os ramos com o botão de conceito ou com Tab e Enter.
- **Desenho** reúne caneta, marca-texto e borracha por traço. A borracha respeita o bloqueio e permite desfazer.
- **Diagramas** oferece uma galeria pesquisável com 16 formas, texto, conexões e editor Mermaid. Selecione uma forma para trocar o tipo e editar o rótulo, a fonte, o tamanho, o alinhamento, a ênfase e a cor.
- **Planejamento** reúne notas, links, molduras, tabelas, Kanban e linha do tempo. Os novos blocos começam sem exemplos. Para importar notas, selecione-as antes de criar uma tabela ou Kanban. A ferramenta de conexão permite escolher materiais de outros modos. As referências vinculadas continuam visíveis em Planejamento. Modelos preenchidos ficam em Templates.

- **Folhas de texto (Word/Markdown):** editáveis diretamente na grade, com barra de formatação junto à folha, redimensionamento (`280 px` a `1600 px`), modo foco, histórico de versões, post-its na página e **Assistente IA** integrado inserindo conteúdo diretamente na folha ativa (com desfazer/refazer).
- **Mapas mentais expandidos na grade:**
  - **Estilo Círculos:** conceitos circulares com fonte manuscrita, setas direcionais (incluindo ida e volta) e caixas de explicação arrastáveis de forma independente.
  - **Estilo Cartões:** cartões arredondados com ramificações curvas mantendo os mesmos dados ao alternar entre estilos.
  - Ações integradas: `+ Ramo` já conectado ao conceito ativo, painel **Conexões** sob demanda, **Alinhar em linha**, desfazer/refazer do mapa e exportação em **PNG, SVG e PDF**. Mapas gerados no Chat abrem diretamente como cópia editável no Quadro.
- **Formas, Post-its e Desenho:** barra lateral dedicada para textos livres, formas básicas e de fluxograma, post-its nas 6 cores semânticas e desenho livre (`BoardSketch`).
- **Estruturas de organização e diagramação:** diagramas **Mermaid** (`BoardMermaid`), quadros **Kanban** (`BoardKanban`), **Tabelas** (`BoardTable`), **Linhas do tempo** (`BoardTimeline`), cronômetro no quadro (`BoardTimer`) e galeria de **Templates** (`BoardTemplatesModal`).
- **Páginas em blocos:** criação e edição em painel lateral integrado no quadro com blocos `/texto`, `/título`, `/tarefa`, `/tabela`, `/imagem` e opção de duas colunas.

## 2. Grade, Molduras, Navegação e Apresentação

- **Malha adaptável ao zoom:** opções `Pontilhado`, `Quadriculado` e `Liso` com espaçamento dinâmico por nível de zoom (`gridStep`).
- **Organização inteligente:** alinhamento automático ao arrastar com guias temporárias (`Alt` libera o arraste) e botão **Organizar quadro** para distribuir itens sem sobreposição, respeitando itens travados, grupos, molduras e a largura do cabeçalho de mapas mentais.
- **Seleção múltipla e menu contextual:** seleção por `Shift + clique` ou arraste de área (marquee), com ações de centralizar, duplicar, agrupar/desagrupar, bloquear/desbloquear, envolver em moldura e excluir (reversível via lixeira). **Mover seleção por clique** reposiciona itens selecionados com um clique no destino, sem arraste; `Escape` cancela. Botão direito abre o menu contextual tanto em cartões quanto diretamente sobre nós de mapas mentais (sem seleção de texto ativa).
- **Histórico global do quadro:** `Ctrl+Z` / `Ctrl+Shift+Z` (e botões no topo) desfazem/refazem ações de grupo atomicamente preservando as preferências atuais de malha (`grid`, `snap`, `mini`). Até 50 ações são mantidas localmente neste navegador, isoladas por conta e quadro; não há sincronização entre dispositivos.
- **Arquivar e lixeira:** filhos de um quadro arquivado ou na lixeira ficam ocultos junto com a raiz e voltam a aparecer ao desarquivá-la ou restaurá-la. Esvaziar a lixeira remove a raiz e seus filhos, limpa históricos locais desses quadros e exclui anexos que não estejam sendo usados por itens ativos.
- **Molduras (Frames):** áreas nomeadas e redimensionáveis (`280×200 px` a `2400×1800 px`) com contador de itens; arrastar o cabeçalho move os itens contidos juntos, mantendo livre o ajuste individual interno.
- **Minimapa e Modo Apresentação:** minimapa clicável no canto inferior e modo **Apresentar** em tela cheia (`data-present="true"`), ocultando controles de edição e permitindo navegar entre molduras (`←` / `→` ou botões) e sair com `Escape`.

## 3. Grafo de Conhecimento, Estudo com IA e Revisão Espaçada

- **Segundo cérebro (Grafo de conhecimento):** navega entre espaços, materiais, ideias, tarefas e metas; exibe vínculos explícitos em linha contínua e sugestões locais em linha tracejada.
- **Estudo com IA e Referências:** envia apenas os materiais escolhidos após confirmação explícita. Na IA do Quadro, a mensagem exata destinada ao modelo externo é apresentada antes do envio; uma alteração de seleção ou instrução invalida a prévia e a autorização. No Chat, **Contexto do projeto** envia prévia aprovada (até 8 itens vinculados, máx. 6.000 caracteres) somente no próximo envio, e **Buscar estudos** consulta a API Crossref apenas com os termos informados (mín. 3 caracteres).
- **Flashcards e Revisões:** até 30 pares por resposta salvos no material indicado; acertos agendam revisões em `1, 3, 7, 14 e 30` dias e erros reiniciam para `1` dia.
