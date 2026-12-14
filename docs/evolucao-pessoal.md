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
