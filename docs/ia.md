# Chat do Caderno com NVIDIA

A rota autenticada `POST /api/chat` consulta diretamente `https://integrate.api.nvidia.com/v1/chat/completions`. A configuração segue as orientações de credenciais e verificação de `brain/Regras de Engenharia.md` do Obsidian Mind.

## Ativação

1. Abra o [Nemotron 3 Ultra no NVIDIA Build](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/build) e selecione **Generate API Key**.
2. Defina as variáveis abaixo em `.env.local` na raiz do projeto ou no gerenciador de segredos do servidor. Substitua o valor de exemplo pela chave privada.
3. Reinicie o servidor. Mantenha a chave fora do Git e de variáveis com prefixo `NEXT_PUBLIC_`.

```dotenv
NVIDIA_API_KEY=sua_chave_aqui
NVIDIA_MODEL=nvidia/nemotron-3-ultra-550b-a55b
```

A segunda variável é opcional. Para trocar de modelo, use o identificador de um modelo de conversa com endpoint disponível no [catálogo NVIDIA](https://build.nvidia.com/). O modelo precisa aceitar mensagens de sistema e responder em JSON conforme as instruções. O servidor valida o formato e o horário. Uma resposta inválida gera aviso sem alterar a Agenda.

Sem provedor disponível, o Chat orienta a configurar a IA. Com chave, o servidor envia à NVIDIA a mensagem atual e até seis anteriores, com até 2.000 caracteres cada. Verifique cotas e termos do modelo antes do uso. O seletor abre com Nemotron 3 Ultra e oferece Lightning, Bolt e os modelos pessoais. A Ajuda local consulta orientações do Caderno no navegador, sem salvar as perguntas, acionar modelos ou criar tarefas. A seleção vale enquanto a tela estiver aberta. Trocar de modelo desmarca o envio do resumo.

## Contexto opcional

“Usar meu dia” acrescenta um resumo da conta autenticada com a prioridade de foco, até 30 tarefas de hoje, 20 hábitos e 15 metas ativas. O resumo vem do último estado salvo no servidor. Ele pode estar incompleto. O histórico da conversa inclui respostas anteriores, mesmo após desmarcar a opção. Inicie uma nova conversa para separar os assuntos. A IA pode sugerir planos com múltiplas propostas estruturadas (`proposals[]`) entre Agenda, Foco, Hábitos, Ideias, Metas, Biblioteca e Espaços, e toda criação ou alteração exige confirmação explícita do usuário.

## Limite compartilhado

A aplicação reserva até 40 chamadas em uma janela móvel de 60 segundos no banco SQLite para contas que utilizam a chave compartilhada do servidor. Contas configuradas com chave própria ou endpoint local possuem limite isolado por conta (60 chamadas/minuto), sem consumir a cota compartilhada. O modo local não consome chamadas. As respostas de API retornam cabeçalhos padrão `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` e `Retry-After` em caso de `429`.

Ao receber HTTP 429, o Chat orienta o usuário a aguardar o tempo indicado antes de reenviar. Não há reenvio automático.

## Verificação

Execute `npm test -- src/features/chat` para testar com respostas simuladas. Para validar ao vivo, entre com uma conta e envie “Agendar reunião às 14h30”. Confira o horário e a ausência do aviso de modo local. A tarefa só deve aparecer após clicar em “Aplicar à Agenda”.

### Conversa de suporte
Escolha Ajuda local no seletor do Chat. Digite uma pergunta e pressione Enter para enviar ou Shift + Enter para inserir uma linha. As perguntas aguardam na ordem de envio. Use o X para cancelar uma pergunta, Parar para passar à próxima ou Limpar conversa para apagar a sessão local. Trocar de modelo preserva a conversa enquanto a página do Chat estiver aberta. Sair da página ou recarregar descarta as perguntas. As orientações vêm de tópicos locais, sem acesso à conta, abertura de chamados ou atendimento humano.

## Provedor personalizado e indisponibilidade

Um endereço personalizado recebe os pedidos do modelo configurado. A chave NVIDIA do servidor fica restrita ao endereço padrão. Para serviços externos personalizados, use uma chave própria. Um endereço local pode operar sem chave.

Em caso de HTTP 503, o Caderno tenta o mesmo modelo personalizado mais uma vez quando a espera indicada é de até três segundos ou não foi informada. Se o erro persistir, preserva o 503 e o rascunho no Chat. O código `ALL_TARGETS_SKIPPED` indica que o provedor ignorou todos os destinos. A causa específica depende dos registros desse provedor.

Com um endereço personalizado e uma chave NVIDIA configurada no servidor, abra o seletor do Chat e escolha **NVIDIA direta**. Cada envio pede confirmação, incluindo o histórico recente e o contexto indicado. A escolha não substitui a preferência salva. Em Hoje e no estudo da Biblioteca, após um 503, confirme apenas se desejar reenviar aquele pedido à NVIDIA.
