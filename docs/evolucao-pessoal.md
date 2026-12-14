# Organização pessoal

O plano segue as notas do cofre `brain/Regras de Engenharia.md` e `reference/Guia de Stacks e Arquiteturas.md`. Cada módulo usa a loja compartilhada e a aplicação continua funcionando sem credenciais de terceiros.

1. Hoje identifica pendências e propõe um horário. Nenhuma alteração ocorre sem ação do usuário.
2. Revisão semanal permite comparar tarefas, hábitos e foco dia a dia.
3. Busca local inclui conteúdo de documentos, subtarefas e conversas.
4. O computador do usuário escolhe a pasta do Obsidian. O servidor não recebe acesso ao cofre.
5. A instalação oferece captura offline e importação posterior. O cache não contém sessões ou respostas privadas.
6. A Agenda permite conferir horários do Google e escolher individualmente o que trazer ou enviar.
7. Preferências locais por conta controlam visual, navegação e atalhos.

## Fluxos e limites

- **Hoje** considera o horário de São Paulo. Uma tarefa em atraso com urgência vem antes das demais. O próximo horário livre é calculado em passos de meia hora entre 8h e 21h, com base nas tarefas locais. A meta mais próxima da conclusão aparece a partir de 80%. O botão de mover confirma a mudança. A IA só recebe o resumo exibido após confirmação. A resposta não altera registros. No gráfico, tarefas concluídas são agrupadas pelo dia agendado.
- **Busca** usa Ctrl ou ⌘ + K. Os termos ignoram maiúsculas e acentos. O índice inclui o texto disponível no estado, limitado à prévia quando o material foi truncado. Os primeiros 40 resultados são ordenados por título, conteúdo e categoria. Arquivados e lixeira ficam fora da busca de materiais.
- **Biblioteca → Obsidian Mind** usa a seleção de diretório do Chrome ou Edge em HTTPS ou localhost. Selecione a pasta raiz do cofre. A conexão vale para a tela atual. Pesquise pelo caminho de até 5.000 arquivos Markdown, com até 80 resultados visíveis por consulta. Cada prévia tem no máximo 200 KB. A escrita requer a permissão do navegador e cria um novo arquivo em inbox. Não há busca semântica pelo MCP nesta interface.
- **Instalação** requer o build de produção em HTTPS ou localhost. Acesse uma tela autenticada antes de desconectar. O navegador instala o serviço e guarda somente a página de captura e arquivos públicos. Sem rede, abra o aplicativo ou recarregue uma página para acessar o rascunho. Use Guardar neste dispositivo. O texto fica visível aos usuários desse navegador, inclusive após sair da conta. Importe em Configurações quando voltar e confira o salvamento antes de apagar a cópia. A área protegida para edição de tarefas, hábitos, metas e textos está descrita no [guia de operação](operacao.md).
- **Personalização** permite escolher o primeiro módulo, o contraste do painel e o atalho para busca por conta neste navegador.

## Google Calendar

Habilite a API Google Calendar no projeto do Google Cloud e crie um cliente OAuth Web com a origem exata da aplicação, incluindo a porta local. Informe o ID público na Agenda ou defina `NEXT_PUBLIC_GOOGLE_CLIENT_ID` antes do build. Não coloque um segredo de cliente nessa variável.

O botão Preparar conexão carrega o script do Google. Conectar ao Google solicita autorização para eventos de calendários próprios. O token fica em memória. A tela lista a agenda principal do dia selecionado e permite copiar eventos com hora inicial para tarefas. Eventos de dia inteiro são exibidos. O envio de cada tarefa cria um evento de 30 minutos com o título e os horários. A consulta é repetida antes do envio para evitar sobreposição. A operação não replica edições, recorrências ou exclusões. Fechar o painel encerra o uso local do token, sem revogar o consentimento concedido no Google.

Referências do Google para [autorização no navegador](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [escopos](https://developers.google.com/workspace/calendar/api/auth), [consulta](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) e [criação de eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).

## Ampliação em cinco etapas

Conforme Regras de Engenharia e Guia de Stacks e Arquiteturas do cofre, verificar cada módulo e validar os fluxos com contas temporárias. A busca do projeto ficou limitada ao escopo geral.

1. Guardar exclusões e dez versões anteriores por conta na mesma transação da gravação. Preservar o backup externo.
2. Reaproveitar propostas do Chat, revisão semanal e contexto opcional. Exigir confirmação antes de mudar horários.
3. Personalizar o painel por navegador e conta, preservando Inter, Kalam e a paleta semântica do sistema de design.
4. Ampliar recorrência, mês, estatísticas e quadro de tarefas.
5. Facilitar instalação e gestos, manter push opcional e ampliar edição offline.

### Como usar

**Configurações → Lixeira e backup.** Expanda Lixeira e versões automáticas para recuperar uma tarefa com subtarefas, hábito, ideia, meta, conversa, espaço ou material. A lixeira guarda exclusões sincronizadas a partir da atualização, sem prazo automático de expiração. Materiais continuam na lixeira da Biblioteca. As subtarefas removidas isoladamente podem ser recuperadas pelo Desfazer imediato ou por uma versão anterior. Remover da lixeira não apaga cópias históricas. Se a lista ficar desatualizada, use Atualizar histórico.

Cada gravação da conta pela API de dados preserva o estado anterior, até dez versões. Restaurar substitui as listas e o foco após confirmação. A versão substituída entra no histórico. Não estão incluídos credenciais, preferências locais, memória separada da IA ou arquivos binários. Para cópias completas, o serviço backup do Compose usa scripts/backup.mjs a cada 24 horas no volume copies. Versões no banco e volumes no mesmo dispositivo não protegem contra perda física do equipamento. Guarde uma cópia externa e preserve a chave de criptografia separadamente.

**Hoje → Reorganizar atrasos.** A proposta local usa os próximos sete dias, de 8h a 21h, no horário de São Paulo. Reserva blocos de 30 minutos, trata urgências primeiro e evita horários ocupados por tarefas do Caderno. Confira a prévia e confirme a mudança. Compromissos externos ainda não importados não entram no cálculo. A revisão semanal mostra tarefas, hábitos, foco e metas e prepara uma solicitação de análise no Chat.

**Chat.** Digite uma barra e selecione /semana para planejar estudos, /ritmo para analisar hábitos ou /leitura para resumir um texto selecionado. Os dois primeiros atalhos ativam o contexto do dia, e /semana inclui a agenda futura. Confira os dados antes de enviar e desmarque o que não quiser compartilhar. Os totais dos hábitos cobrem sete dias. As respostas remotas dependem do provedor configurado. Revise cada proposta antes de aplicar. Para documentos sem texto extraído, use o leitor.

**Personalizar Hoje.** Marque ou desmarque blocos e use as setas para mudar a ordem. Agenda e rotina formam um bloco. As escolhas e o tema em Configurações valem por conta e navegador. A opção Grafite mantém a aparência escura original.

**Agenda.** Deslize horizontalmente sobre o calendário ou use os botões. Em Mês, escolha mês e ano e consulte a quantidade de itens por dia. O Kanban mostra a semana selecionada. Use o seletor do cartão para mudar de etapa. A conclusão atualiza a meta vinculada e gera a próxima ocorrência. Recorrências mensais preservam o dia de origem quando o mês é curto.

**Celular.** Em Configurações, use a instalação oferecida pelo navegador e habilite os lembretes desejados. Para trabalhar sem rede, prepare a cópia local com senha antes de perder a conexão. O editor agora inclui ideias, fixação e rascunhos. Sincronize ao voltar à rede. Se houver conflito, a cópia local permanece disponível para comparação manual.

### Mapas mentais

No Chat, escolha /mapa ou peça um mapa mental e indique o tema. Na Biblioteca, selecione Mapa mental no estudo das fontes. Os Espaços reutilizam o mesmo diagrama para as informações vinculadas. A ilustração mantém fundo de papel, títulos manuscritos, cores de tinta e quadros alinhados nos dois temas, conforme a referência fornecida. Use Ampliar mapa para navegar horizontalmente e Baixar PNG para guardar o diagrama. O download do mapa é separado da criação de documentos e slides.

O texto de origem continua legível. Cada seção pode informar até duas relações com o conceito seguinte. O primeiro campo após o título é o sentido de ida e o segundo é o de volta. Um campo vazio indica que aquela direção não foi informada. Mapas antigos sem rótulos continuam com conectores simples.

```md
## Mapa mental: Catálogo
### View | ação | estado
- Mostra a tela e recebe toques.
### View Model | consulta | livros
- Controla o estado e as ações da tela.
### Use Case | usa
- Organiza a consulta ao catálogo.
### Model | | implementa
- Define o livro e o contrato de acesso aos dados.
### Infra
- Implementa o contrato e consulta os dados.
```

![Diagrama exportado pelo Caderno com relações de ida e volta entre cinco conceitos](imagens/mapa-catalogo.png)
