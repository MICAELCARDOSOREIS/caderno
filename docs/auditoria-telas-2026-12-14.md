# Caderno. Auditoria de telas e funções
14 de dezembro de 2026 · develop · Chromium com banco temporário

## Correções aplicadas

- Tarefas, subtarefas, hábitos, metas e ideias têm **Desfazer** por 15 segundos após a última exclusão. O histórico vale na página atual até recarregar e recupera os itens em ordem inversa. A restauração de backup limpa o histórico.
- O cronômetro usa o prazo real ou o tempo pausado da conta na aba atual. Recarregar preserva a sessão quando o navegador permite armazenamento. Fechar a aba pode encerrar a sessão.
- O leitor de PDF pode salvar marcações com a Biblioteca fechada. Se a aba de origem não responder, o leitor busca a revisão atual da conta e mescla a mudança antes de salvar.
- Em 375 px, Hoje passou de 2.153 para 1.703 px com a revisão semanal fechada. A tela de cadastro passou de 844 para 812 px. Configurações passou de 2.569 para 2.689 px com o índice que leva diretamente a conta, IA, backup e uso offline.
- A Agenda agrupa os comandos de navegação. Hábitos, Biblioteca e Metas escondem informações vazias. Ideias distingue uma coleção vazia de uma busca sem resultados. Espaços prioriza vínculos. Chat mostra o contexto ao lado do envio. O modo offline sinaliza os itens editados e orienta como preservar mudanças em conflito.
- A página inicial mostra as seções sem depender da rolagem e desliga animações na impressão. Entrar informa o requisito do código de recuperação.

Validação após as correções — 145 testes em 30 arquivos, build, lint, typecheck e fluxo Chromium aprovados. As 52 medições ficaram sem excesso horizontal e as 26 verificações do axe não registraram violações nas regras selecionadas.

As seções abaixo registram o diagnóstico anterior às mudanças.

## Prioridades de produto

**Alta — recuperar exclusões.** Na Agenda, exclua uma tarefa com subtarefas. Em Hábitos, Ideias ou Metas, clique na lixeira de um item preenchido. Os controles chamam a remoção diretamente. Após salvar, não há recuperação individual como na Biblioteca. O “Desfazer” de falha de gravação não cobre essa situação. Evidência por leitura de [caderno-store.tsx](../src/shared/lib/caderno-store.tsx) nas linhas 325, 367, 436, 479 e 524 e dos controles correspondentes. Oferecer desfazer por teclado e toque. Verificar que o item restaurado conserva subtarefas, conteúdo e progresso mesmo depois de recarregar.

**Alta — preservar o foco.** Em Hoje, iniciar uma sessão de 25 minutos, navegar pelo menu até Foco e pausar. O teste verificou 24 minutos e segundos restantes. Após nova carga completa, a captura de Foco voltou a 25:00 e “Iniciar foco”. O [relógio](../src/shared/lib/focus-clock.tsx) guarda prazo e pausa no estado do React. Persistir por conta e testar recarga durante execução, pausa, término e troca de usuário.

**Média — salvar marcações sem depender de outra aba.** No PDF aberto pela Biblioteca, fechar a aba de origem e marcar uma página. Pelo [código](../src/features/biblioteca/ReaderHistory.tsx), sem resposta do canal em três segundos, o leitor pede para reabrir o PDF. Permitir salvar diretamente com controle de versão. Confirmar reabrindo o documento e conferindo a marcação.

**Média — facilitar a primeira ação no celular.** A 375 × 812, Configurações ocupa 2.569 px e Hoje, 2.153 px. Dar acesso direto às seções de configuração e recolher a revisão semanal em Hoje. Medir se uma pessoa consegue encontrar recuperação de conta e iniciar foco sem percorrer blocos irrelevantes.

## Revisão por tela

A entrada clara e o ambiente escuro seguem o [sistema de design](design-system.md). A assinatura grande distingue a entrada. No aplicativo, a cor do cronômetro destaca o tempo e os rótulos ajudam a interpretar as categorias. Nos módulos vazios, contadores zerados competem com o convite para começar.

| Tela | Funções e observações | Ajuste sugerido |
|---|---|---|
| Início / | Prévia interativa com filtros, hábitos, agenda e timer. A animação por rolagem deixa seções invisíveis na captura estática inicial. | Capturar por seção após rolar e testar impressão. O branco da captura não comprova falha na navegação. |
| Entrar | Login, saída e recuperação por código exercitados. A opção de recuperação fica sob a senha. | Informar antes de abrir o fluxo que o código precisa ter sido gerado previamente. |
| Criar conta | Cadastro leva a Hoje. Em 375 px a página mede 844 px, com a alternativa de login no final. | Reduzir a altura da marca no celular para manter a troca de fluxo visível. |
| Hoje | Agenda, foco, hábitos e planejamento com IA. O cartão de foco fica após a agenda no celular. | Manter a sessão ativa acessível mesmo em dias com muitas tarefas. |
| Agenda | Semana, mês, filtros, tarefas e subtarefas. Importação Google só aparece para evento com horário no dia selecionado. | Explicar por que eventos de dia inteiro ficam sem ação. Em 375 px, agrupar Anterior e Próxima na mesma linha. |
| Chat IA | Histórico, modelos, memória, contexto e aplicação de proposta na Agenda. O teste confirmou a criação às 14h30. | Resumir os dados selecionados junto ao envio, em especial quando houver documento. |
| Foco | Prioridade, duração, pausa e retomada. Boa hierarquia entre relógio e ação. | Corrigir a perda de sessão detalhada acima. |
| Hábitos | Criação, edição, marcação e progresso. Sem hábitos, aparecem 0 de 0, 0% e dois convites para criar. | Mostrar a métrica só após o primeiro cadastro. |
| Ideias | Importação Markdown, busca, filtros, fixação, edição e duas visualizações. Em 320 px a dica da busca termina cortada. | Usar “Buscar ideias” e distinguir acervo vazio de busca sem resultados. |
| Metas | Criação, edição, incremento e filtros por situação. O panorama vazio repete a ausência de metas. | Priorizar “Definir primeira meta” e mostrar o panorama depois. |
| Biblioteca | Busca, filtros, grade, lista, favoritos, lixeira e importação. Os filtros ocupam espaço mesmo com zero materiais. | Priorizar o primeiro envio e revelar filtros quando houver conteúdo. |
| Leitor | PDF com zoom, navegação e marcador. Texto com edição, versões e assistente. | Indicar quando a marcação estiver aguardando confirmação e permitir nova tentativa. |
| Espaços | Criação, notas, atalhos e vínculos. Em 375 px, o contexto vem depois dos atalhos. | Colocar itens vinculados antes dos atalhos para reduzir a distância até o trabalho em curso. |
| Configurações | Backup, restauração, recuperação, IA, Obsidian e cópia local. | Indexar por tarefa e destacar a geração do código de recuperação. |
| Offline | Desbloqueio, criação local, sincronização e conflito entre versões exercitados. | Mostrar quais itens aguardam envio e como preservar a cópia em caso de conflito. |

## Alcance da verificação

Plano orientado pelas Regras de Engenharia e pelo Guia de Stacks e Arquiteturas do Obsidian Mind. A busca específica ficou limitada ao escopo geral. Como referência local, foram usados o sistema de design e a revisão anterior do Caderno.

- Build, lint, typecheck, 143 testes em 29 arquivos e [fluxo de ponta a ponta](../e2e/fluxo.mjs) aprovados.
- 13 telas × 320, 375, 768 e 1440 px. Nenhuma excedeu a largura do documento. Axe sem violações nas 26 verificações em 375 e 1440 px. Leitor e offline tiveram testes funcionais separados.
- A tabela combina observação visual, testes e leitura de código. As propostas de melhoria ainda precisam de validação com usuários. Nem todo controle foi acionado em cada largura.
- Respostas de IA e Google Calendar simuladas. Sem validação de entrega real de push, leitor de tela, Safari, Firefox ou aparelhos físicos. A detecção automática não garante acessibilidade integral.
