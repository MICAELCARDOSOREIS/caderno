# Provedor de IA do Caderno

O Chat e o assistente do leitor usam os modelos cadastrados pela conta. A Ajuda local abre quando a conta ainda não tem modelos. A configuração segue `brain/Regras de Engenharia.md` do Obsidian Mind e mantém a conexão única de Chat e imagens registrada em `work/active/2026-12-14-provedor-unico-chat-e-imagens-no-caderno.md`.

## Ativação

1. Abra **Configurações → API e chaves** e salve o endereço do seu provedor e a sua chave, quando exigida.
2. Abra **Modelos de IA** e cadastre o nome e o identificador do modelo. Você também pode importar modelos publicados pela sua API.
3. Abra o Chat ou o assistente do leitor e selecione um dos modelos salvos. A preferência fica no navegador, por conta.

O provedor recebe a mensagem e até seis mensagens anteriores, com até 2.000 caracteres por mensagem. O modelo deve aceitar mensagens de sistema e responder no formato solicitado. O Caderno valida as propostas antes de exibi-las.

## Contexto opcional

“Usar meu dia” acrescenta um resumo da conta autenticada com a prioridade de foco, até 30 tarefas de hoje, 20 hábitos e 15 metas ativas. O resumo vem do último estado salvo no servidor. Ele pode estar incompleto. O histórico da conversa inclui respostas anteriores, mesmo após desmarcar a opção. Inicie uma nova conversa para separar os assuntos. A IA pode sugerir planos com múltiplas propostas estruturadas (`proposals[]`) entre Agenda, Foco, Hábitos, Ideias, Metas, Biblioteca e Espaços, e toda criação ou alteração exige confirmação explícita do usuário.

## Limite por conta

O Caderno limita chamadas ao provedor a 60 por minuto por conta. A Ajuda local roda no navegador. As respostas da API retornam `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` e, em caso de HTTP 429, `Retry-After`.

Ao receber HTTP 429, o Chat orienta o usuário a aguardar o tempo indicado antes de reenviar. Não há reenvio automático.

## Verificação

Execute `npm test -- src/features/chat` para testar com respostas simuladas. Para validar ao vivo, entre com uma conta e envie “Agendar reunião às 14h30”. Confira o horário e a ausência do aviso de modo local. A tarefa só deve aparecer após clicar em “Aplicar à Agenda”.

### Conversa de suporte
Escolha Ajuda local no seletor do Chat. Digite uma pergunta e pressione Enter para enviar ou Shift + Enter para inserir uma linha. As perguntas aguardam na ordem de envio. Use o X para cancelar uma pergunta, Parar para passar à próxima ou Limpar conversa para apagar a sessão local. Trocar de modelo preserva a conversa enquanto a página do Chat estiver aberta. Sair da página ou recarregar descarta as perguntas. As orientações vêm de tópicos locais, sem acesso à conta, abertura de chamados ou atendimento humano.

## Provedor personalizado e indisponibilidade

O provedor cadastrado recebe os pedidos do modelo selecionado. Um endpoint local pode operar sem chave.

Em caso de HTTP 503, o Caderno tenta o mesmo modelo mais uma vez quando a espera indicada é de até três segundos ou não foi informada. Se o erro persistir, preserva o 503 e o rascunho no Chat. O código `ALL_TARGETS_SKIPPED` indica que o provedor ignorou todos os destinos. A causa específica depende dos registros desse provedor.
