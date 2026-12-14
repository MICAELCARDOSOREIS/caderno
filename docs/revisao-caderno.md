# Revisão do Caderno

Conforme o cofre em `brain/Regras de Engenharia.md` e `reference/Guia de Stacks e Arquiteturas.md`, manter módulos independentes na develop e verificar o produto em execução. A busca por notas específicas do projeto não retornou resultados visíveis.

1. Auditar navegação, recortes e acessibilidade nas telas públicas e autenticadas.
2. Ajustar controles em telas estreitas, foco de teclado e movimento reduzido.
3. Permitir contexto opcional da agenda e de um material por envio no Chat. Não enviar documentos por padrão.
4. Guardar versões explícitas, permitir restauração e marcar páginas de PDF.
5. Validar backups antes da substituição e medir o build de produção com dados temporários.

## Como usar

- Em Chat, marque **Usar meu dia** para incluir tarefas do dia, hábitos, foco e metas ativas. A opção de agenda futura inclui até 30 tarefas a partir de hoje. Selecione um documento com texto disponível para compartilhar o título e até 6.000 caracteres com o provedor configurado. A agenda futura e o documento são desmarcados após o envio. A troca de conversa limpa as permissões.
- Em Biblioteca, abra um texto e use **Versões → Guardar versão atual**. O salvamento automático atualiza o documento. Apenas versões guardadas explicitamente e cópias anteriores à restauração entram no histórico. Há cinco posições por documento, dentro dos 5 MB da conta. A lixeira da Biblioteca continua disponível para recuperar itens removidos.
- No PDF, a Biblioteca aberta recebe o progresso de leitura. Se ela for fechada, o leitor consulta a revisão atual da conta para salvar marcações diretamente. Use o marcador para guardar uma página e o seletor para voltar a ela. As marcas ficam na conta, sem alterar o arquivo original.
- Em Configurações, exporte o JSON antes de restaurar dados. Confira os totais na prévia. O JSON substitui os registros da conta após confirmação. Ele contém dados pessoais em texto aberto e referências aos anexos. Não transporta os arquivos originais para outra instalação.

## Operação e recuperação

Use Node 24 e armazenamento persistente para o SQLite. Execute `npm run backup` no ambiente da instalação, com o mesmo `CADERNO_DB_PATH` do servidor. O comando usa a API de backup do SQLite, verifica integridade e referências e cria uma pasta exclusiva em `.data/backups`. Para escolher outro destino, use `npm run backup -- /diretorio/privado`. Só considere concluído o arquivo final `caderno.sqlite`.

A cópia inclui todas as contas, anexos, credenciais armazenadas e sessões. Restrinja o acesso e guarde uma cópia cifrada fora da máquina. Mantenha a chave `CADERNO_DATA_KEY` separada e recuperável. O aplicativo usa essa chave para dados de conta quando configurada. O conteúdo binário de anexos é gravado diretamente no banco.

Para um ensaio, copie o banco verificado para um diretório isolado e vazio. Aponte uma instância de teste para a cópia, com a mesma chave e sem tráfego externo. Confira o acesso autorizado, as tarefas e a abertura de um arquivo. Antes de uma recuperação real, interrompa as escritas, preserve a base atual e use outro diretório para evitar misturar arquivos WAL entre bases. Revise sessões e acessos antes de liberar tráfego.

## Verificação local

Execute `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run test:e2e`. Para auditar 13 telas, defina `CADERNO_CAPTURAS` com um diretório existente. O fluxo verifica largura em 1440, 768, 375 e 320 px e executa axe em 1440 e 375 px. O navegador usa dados temporários e respostas simuladas de IA. Essas verificações não medem carga de produção nem substituem testes manuais com tecnologias assistivas.

## Resultado da revisão

A primeira medição revelou 18 px de excesso horizontal em Configurações a 320 px. Com a quebra do endereço da API e o ajuste dos cartões, as 52 medições ficaram sem excesso. Nas 26 verificações automáticas de acessibilidade, o axe não apontou violações nas regras selecionadas.

O build mediu 103 kB de JavaScript compartilhado, 294 kB na primeira carga de Configurações, 309 kB no Chat e 319 kB na Biblioteca. A validação de backup é carregada sob demanda. Alterações de metadados não reiniciam a carga do arquivo no leitor.

Passaram 126 testes em 25 arquivos e o fluxo Chromium, incluindo restauração de uma versão, navegação por marcador e comparação do estado antes e depois da importação JSON. O teste da cópia SQLite usou uma base temporária com WAL e verificou um registro e um BLOB. Não houve publicação.
