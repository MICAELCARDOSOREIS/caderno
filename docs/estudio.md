# Edição e conhecimento no Caderno

Plano baseado nas notas `brain/Regras de Engenharia.md` e `brain/Gotchas.md` do Obsidian Mind e nos ADRs 002, 004 e 005. A busca específica do projeto no cofre não retornou notas dedicadas; os padrões gerais de engenharia e o sistema de design local orientaram a entrega. Preservar os recursos existentes e validar cada fluxo em conta temporária.

- Guardar mapas e páginas como documentos da Biblioteca. Manter os dados editáveis no backup, incluindo vínculos.
- Oferecer criação por IA a partir dos mapas do Chat e edição manual com a referência aprovada.
- Mostrar relações explícitas e sugestões locais separadamente. Só enviar contexto ao provedor quando o usuário selecionar e confirmar o envio.
- Integrar métricas mensais ao Hoje, ampliar a entrada e a saída por voz no Chat e oferecer fontes verificáveis em estudos.

## Como usar

- **Biblioteca → Estúdio:** crie mapas mentais ou páginas em blocos (`Em branco`, `Reunião`, `Estudo`, `Projeto`) diretamente na Biblioteca, ou clique em **Editar cópia na Biblioteca** a partir de um mapa gerado no Chat. O editor oferece desfazer/refazer, arraste e zoom no canvas SVG, conexão entre conceitos com rótulos de ida e volta, exportação em PNG, SVG e PDF, e blocos com atalhos `/texto`, `/título`, `/tarefa`, `/tabela` e `/imagem`.
- **Biblioteca → Grafo de conhecimento:** abra o Segundo cérebro para navegar entre espaços, materiais, ideias, tarefas e metas. Vínculos manuais e vínculos diretos do módulo aparecem em linha contínua; sugestões locais por palavras de títulos e etiquetas aparecem em linha tracejada e podem ser vinculadas ou desvinculadas manualmente.
- **Chat → Contexto do projeto e voz:** use **Contexto do projeto** para escolher um registro e, opcionalmente, até oito itens vinculados, conferindo a prévia antes de confirmar **Usar apenas no próximo envio**. Use **Ouvir resposta** / **Parar leitura** para leitura por voz do navegador (`speechSynthesis`).
- **Chat → Estudo com referências:** perguntas introdutórias diretas sobre IA retornam o guia curado com referências verificadas sem depender de provedor externo. Para artigos acadêmicos, ative **Buscar estudos** e informe termos de busca (mínimo de 3 caracteres); apenas os termos são enviados à API da Crossref, e os resumos localizados acompanham links DOI na resposta (com fallback direto quando a IA estiver indisponível ou em modo local).
- **Hoje → Produtividade mensal:** expanda o bloco para selecionar mês/ano e comparar tarefas concluídas, minutos de foco e registros de hábitos ao longo de seis meses.

## Verificação desta entrega

- `npm run typecheck`, `npm run lint`, `npm test` (155 testes em 32 arquivos) e `npm run build` aprovados.
- `npm run test:e2e` aprovado em conta temporária com SQLite isolado, cobrindo estúdio de mapas (arraste, desfazer/refazer, exportação PNG/SVG/PDF, celular 375 px), páginas em blocos (comandos `/`, tabela, imagem, duas colunas, leitura), grafo de conhecimento, contexto temporário do projeto, leitura por voz simulada, guia curado de IA, busca na Crossref e produtividade mensal.
- Auditoria visual e `axe-core` com `CADERNO_CAPTURAS`: 52 medições (13 telas × 1440, 768, 375 e 320 px) sem overflow horizontal, 26 verificações WCAG 2.2 AA sem violações e 9 rotas no tema claro sem violações de contraste.
- Limites conhecidos: respostas remotas da IA, busca Crossref no E2E, Google Calendar e síntese de voz foram simulados em teste; entrega real de push e validação em leitores de tela e aparelhos físicos continuam fora da suíte automatizada.
