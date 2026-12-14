# Evolução e operação do Caderno

De acordo com `brain/Regras de Engenharia.md` e `reference/Guia de Stacks e Arquiteturas.md` do Obsidian Mind, validar separadamente as mudanças de domínio, persistência e publicação. O cofre não retornou destino de publicação visível.

- Conferir as telas com Chromium e axe e reproduzir os fluxos novos em conta temporária.
- Validar IA com mensagem sintética, leitura de Markdown sem enviar o cofre e calendário simulado até haver cliente autorizado.
- Proteger o trabalho offline e conferir a identidade e a revisão ao sincronizar.
- Usar memória explícita e editável no Chat, notificações optativas e ferramentas de edição por documento.
- Preparar implantação persistente, verificação de saúde e cópias automáticas. Não contratar serviços nem publicar dados pessoais sem destino autorizado.

## Instalação com Docker

O ambiente de desenvolvimento e o Compose usam bases diferentes. A porta do Compose é 3420 no endereço de loopback. O volume database guarda o banco e o volume copies recebe uma cópia verificada a cada 24 horas, começando quando o serviço fica saudável. Preserve os dois volumes. As cópias se acumulam e consomem espaço. Monitore o disco e defina retenção e armazenamento externo antes de disponibilizar o serviço ao público.

No primeiro uso, guarde uma chave aleatória de 32 bytes em hexadecimal no campo `CADERNO_DATA_KEY` de `.data/compose.env`, com leitura restrita ao operador. Guarde a mesma chave em local seguro separado das cópias. Não substitua a chave de um banco existente. A chave protege os campos de estado, a memória da IA e os dados de push. Arquivos binários exigem proteção do volume. O arquivo `.env` é usado para credenciais do provedor de IA em tempo de execução.

```sh
docker compose --project-name caderno-local --env-file .env --env-file .data/compose.env up -d --build --wait
docker compose --project-name caderno-local --env-file .env --env-file .data/compose.env ps
curl --fail http://127.0.0.1:3420/api/health
```

O monitor de saúde verifica a consulta ao SQLite a cada 30 segundos. O serviço de cópias verifica se há uma cópia finalizada nas últimas 25 horas. A política de reinício se aplica a processos encerrados. Alertas externos não estão configurados.

Para exposição pública, aponte o DNS para o servidor autorizado, configure `CADERNO_DOMAIN` no ambiente do Caddy no host e use o Caddyfile do projeto com as portas de HTTP e HTTPS disponíveis. Defina `CADERNO_PUSH_SUBJECT` como URL HTTPS pública ou endereço de contato mailto do operador. Não exponha a porta do banco. Antes de abrir o cadastro, revise a política de acesso e os limites de utilização do provedor de IA.

## Funcionalidades

- Configurações → Abrir área offline. Com a conta conectada, prepare uma cópia usando uma senha própria. A cópia fica cifrada com AES-GCM no IndexedDB do navegador e é desbloqueada por senha. Há uma cópia por perfil de navegador. Bloqueie após usar. O rascunho simples é separado e fica em texto aberto.
- Sem rede, abra uma rota do aplicativo e desbloqueie a cópia. Edite tarefas, hábitos, ideias, metas ou documentos de texto integrais. PDFs e prévias truncadas ficam de fora. Use Salvar localmente a cada edição. O editor offline altera os campos dos registros, sem gerar recorrências ou atualizar metas vinculadas. Quando a rede voltar, entre na mesma conta e use Sincronizar agora. Se o servidor mudou, confira a proposta de sincronização. Campos independentes são combinados. Para cada conflito, escolha a origem antes de confirmar. Cancelar mantém a cópia pendente. Edições antigas sem versão inicial exigem comparação manual. Recarregue as outras abas após a sincronização.
- Chat → Memória. Salvar registra o texto na conta. Usar nesta conversa adiciona o texto ao contexto das próximas solicitações ao provedor. Mudar de conversa ou modelo desativa o envio. Apagar não remove respostas anteriores nem cópias históricas do banco. A memória e as assinaturas push ficam fora do JSON de exportação pessoal.
- Configurações → Ativar push. O navegador deve conceder permissão e oferecer Web Push. O agendador do servidor verifica a cada 30 segundos. Os alertas omitem títulos e expiram com a sessão. Há lembretes de tarefas no horário, hábitos diários às 19h e metas às segundas às 9h, no fuso de São Paulo. A entrega depende do navegador e do serviço de push.
- No editor de texto, Organizar permite arrastar blocos ou movê-los pelas setas, vincular outros documentos e definir uma pasta como Estudos/Projeto. Vínculos de entrada também aparecem. A filtragem por pasta inclui subpastas. No modo visual, clique em uma célula para inserir linhas ou colunas.

## Verificação desta entrega

O Compose local confirmou app e backup saudáveis. O navegador validou as quatro categorias offline, a persistência em IndexedDB, a sincronização e a recusa de uma gravação concorrente. A auditoria mediu 13 telas com quatro larguras e verificou as regras axe selecionadas em duas delas. A suíte incluiu a leitura de uma cópia do manual do Obsidian em diretório privado temporário e escrita de nota sintética. A NVIDIA respondeu à chamada sintética direta. A conexão OAuth do próprio aplicativo ao Google e a entrega push em aparelho real permanecem sem validação. Nenhum domínio público foi configurado.
