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

Sem chave, o Chat usa regras locais. Com chave, o servidor envia à NVIDIA a mensagem atual e até seis anteriores, com até 2.000 caracteres cada. Verifique cotas e termos do modelo antes do uso. O seletor do Chat permite usar o padrão do servidor, Nemotron 3 Ultra, Nemotron 3.5 Lightning, Nemotron 3.5 Bolt ou modo local. A seleção vale enquanto a tela estiver aberta. Trocar de modelo desmarca o envio do resumo.

## Contexto opcional

“Usar meu dia” acrescenta um resumo da conta autenticada com a prioridade de foco, até 30 tarefas de hoje, 20 hábitos e 15 metas ativas. O resumo vem do último estado salvo no servidor. Ele pode estar incompleto. O histórico da conversa inclui respostas anteriores, mesmo após desmarcar a opção. Inicie uma nova conversa para separar os assuntos. A IA sugere uma tarefa por vez e a criação exige confirmação.

## Limite compartilhado

A aplicação reserva até 40 chamadas em uma janela móvel de 60 segundos no banco SQLite. Todas as contas e modelos remotos compartilham essa cota. O modo local não consome chamadas. Uma tentativa já enviada conta mesmo se falhar. O contador é uma estimativa local no momento do envio e não inclui outros aplicativos que usem a chave. Instâncias com bancos diferentes não compartilham a contagem.

Ao receber HTTP 429, o Chat orienta o usuário a aguardar o tempo indicado ou usar o modo local. Não há reenvio automático.

## Verificação

Execute `npm test -- src/features/chat` para testar com respostas simuladas. Para validar ao vivo, entre com uma conta e envie “Agendar reunião às 14h30”. Confira o horário e a ausência do aviso de modo local. A tarefa só deve aparecer após clicar em “Aplicar à Agenda”.
