# Regras de Negócio — Caderno.

Este documento consolida as **regras de negócio oficiais** do **Caderno.**, verificadas diretamente contra o código da branch `develop` e alinhadas ao Obsidian Mind (`brain/Regras de Engenharia.md`, `brain/Gotchas.md` e `reference/Checklist de Seguranca e LGPD.md`).

---

## Princípios Invariantes do Produto

- **Base monocromática com seis papéis semânticos exclusivos:** nenhuma cor decorativa fora de **Âmbar** (Foco), **Azul** (Trabalho), **Violeta** (Pessoal), **Celeste** (Hábitos), **Grafite** (Concluído) e **Carmesim** (Urgente).
- **Isolamento estrito por conta:** todo dado de usuário (estado, histórico, anexos, figurinhas, memória de IA, credenciais de API, tokens MCP e assinaturas push) pertence exclusivamente à conta autenticada.
- **Confirmação explícita em ações assistidas:** a IA nunca altera Agenda, Foco, Hábitos, Ideias, Metas, Biblioteca, Espaços ou Diário automaticamente; toda proposta exige confirmação do usuário.
- **Privacidade do Diário pessoal:** o conteúdo de `diary` e `journals` nunca entra no contexto automático do Chat IA nem é compartilhado publicamente.
- **Fuso de referência:** datas diárias de Hoje, Agenda, Hábitos, Foco e lembretes usam `America/Sao_Paulo` e horário em formato 24h.

---

## RN-01 — Contas, Autenticação, Sessão e Recuperação

1. **Cadastro (`/criar-conta`):** exige nome completo, e-mail válido normalizado em minúsculas e senha com **mínimo de 8 caracteres**. Contas novas iniciam vazias (dados antigos em `localStorage` nunca são vinculados automaticamente a uma nova conta).
2. **Armazenamento de credenciais:** senhas são armazenadas com `scrypt` + sal individual e comparadas com `timingSafeEqual`; tokens de sessão são gravados apenas como hash `SHA-256`.
3. **Sessão:** cookie `caderno_session` com `HttpOnly`, `SameSite=Lax`, `Secure` em HTTPS e validade de **7 dias** (`TTL = 7 * 86400 s`).
4. **Proteção contra força bruta:** até **10 tentativas em 10 minutos** (`600 s`) para login, emissão de código de recuperação, redefinição de senha e emissão de token MCP; exceder retorna `HTTP 429` com `Retry-After`.
5. **Recuperação de conta:**
   - Exige geração prévia de um código de recuperação de **160 bits** em **Configurações → Recuperação da conta** mediante confirmação da senha atual.
   - Gerar um novo código invalida imediatamente o anterior.
   - O código é de **uso único**; concluir a redefinição revoga todas as sessões ativas da conta.
   - Não existe recuperação por e-mail sem código previamente salvo.

---

## RN-02 — Persistência, Concorrência, Histórico e Lixeira

1. **Limite de estado estruturado:** `PUT /api/data` rejeita payloads acima de **5.000.000 bytes (~5 MB)** com `HTTP 413`.
2. **Controle otimista de revisão:** toda escrita valida a `revision` esperada; divergência retorna `HTTP 409 Conflict` e impede sobrescrita silenciosa entre abas ou dispositivos.
3. **Histórico automático:** o servidor mantém até **10 versões anteriores** da conta em `versions`, restauráveis em **Configurações → Lixeira e versões automáticas**.
4. **Exclusão reversível (lixeira):** itens excluídos de tarefas, hábitos, ideias, metas e Biblioteca são marcados com `trashed: true` (soft delete), permitindo restauração ou desfazer imediato.
5. **Cifragem em repouso:** quando `CADERNO_DATA_KEY` (32 bytes hex) está configurada no servidor, o estado estruturado, memória de IA, credenciais de provedor, assinaturas push e figurinhas do Diário são cifrados com `AES-256-GCM` (`CADENC1\0`).
6. **Persistência dupla (`ADR-007`):** com `DATABASE_URL`, o servidor opera em **PostgreSQL (Supabase)** com RLS ativo nas 16 tabelas e privilégios revogados para `anon`/`authenticated`; sem `DATABASE_URL`, usa **SQLite (`node:sqlite`)** local como fallback automático.

---

## RN-03 — Hoje (`/hoje`) e Planejamento Assistido

1. **Visão unificada do dia:** exibe saudação contextual por horário, resumo da Agenda de hoje (filtros `Tudo`, `Trabalho`, `Pessoal`), card rápido do Foco do Dia, checklist rápido de Hábitos e acesso rápido a Ideias, Metas e Biblioteca.
2. **Fechamento do dia e Revisão da semana:** contabilizam tarefas concluídas, hábitos marcados e minutos de foco do dia e dos últimos 7 dias, permitindo mover pendências para amanhã com um clique.
3. **Reorganização de atrasos com IA:** para **2 a 10 blocos atrasados**, o provedor sugere apenas a priorização/ordem; o cliente valida a lista completa e calcula localmente os horários livres considerando compromissos já existentes na Agenda (incluindo eventos importados), exigindo confirmação antes de mover.
4. **Produtividade mensal:** compara tarefas concluídas, minutos de foco e marcações de hábitos ao longo de seis meses.

---

## RN-04 — Agenda (`/agenda`) e Calendário Externo

1. **Navegação e categorias:** visão semanal (`Seg–Dom`, navegação `< Anterior`, `Hoje`, `Próxima >`), filtros `Tudo`, `Trabalho` (Azul) e `Pessoal` (Violeta), horários em formato 24h e card **Resumo do dia**.
2. **Urgência:** apenas prazos realmente críticos recebem o papel semântico **Carmesim**.
3. **Recorrência e vínculos:** tarefas podem ser vinculadas a metas em andamento; concluir uma tarefa vinculada atualiza o progresso da meta associada.
4. **Importação externa:** compromissos importados (ex.: Google Calendar) entram no cálculo de disponibilidade de horários sem sobrescrever tarefas próprias da conta.

---

## RN-05 — Foco do Dia (`/foco`)

1. **Prioridade única:** existe apenas **uma prioridade ativa** por vez no Foco do Dia, sincronizada entre `/foco` e `/hoje`.
2. **Cronômetro resiliente a recarga:** duração padrão de **25:00** com estados pronto, em execução, pausado e concluído. O término é registrado pelo prazo final (`endsAt`), garantindo contabilização idempotente dos minutos e do progresso mesmo quando o bloco vence durante uma recarga da página, sem duplicação.
3. **Vínculo com metas:** sessões concluídas podem avançar automaticamente o progresso de uma meta vinculada.

---

## RN-06 — Hábitos (`/habitos`)

1. **Marcação diária:** alternância em um toque (`Marcar como concluído` / `Desmarcar`), sincronizada em tempo real com `/hoje`.
2. **Registro por data:** cada conclusão grava a data civil no fuso de São Paulo, mantendo histórico de constância sem penalidades punitivas ou gamificação agressiva.
3. **Progresso do dia:** percentual calculado dinamicamente sobre os hábitos ativos da conta; hábitos vinculados a metas contribuem para o avanço da meta ao serem concluídos.

---

## RN-07 — Ideias (`/ideias`), Metas (`/metas`) e Espaços (`/espacos/[slug]`)

1. **Ideias:** busca em tempo real sem acentos por título e conteúdo, filtros `Todas`, `Fixadas` e `Rascunhos`, seção destacada para ideias fixadas e edição completa no modal de detalhes.
2. **Metas:** separadas em `Em andamento` e `Concluídas`, com badge semântico (`Projeto`, `Foco`, `Leitura`), progresso segmentado e destaque automático da meta de maior progresso. Ao atingir **100%**, a meta migra automaticamente para `Concluídas`.
3. **Espaços customizados:** criados via `+ Criar espaço` com nome e ícone (`Projetos`, `Ideias`, `Metas`, `Leitura`), aparecem imediatamente na barra lateral e agrupam itens vinculados na rota `/espacos/[slug]`.
4. **Busca global (`Ctrl+K` / `⌘+K`):** pesquisa sem acentos mensagens, tarefas, ideias e materiais da Biblioteca (incluindo destaques e cartões de revisão).

---

## RN-08 — Biblioteca e Quadro Interativo (`/biblioteca`)

> **Etapa atual de reconstrução** — O Quadro abre com grade pontilhada e uma ação **Documento**. Cada quadro pode ter um documento de texto simples, com nome próprio e páginas A4 adicionadas manualmente. O conteúdo, a largura e a posição são salvos automaticamente. O catálogo e a leitura explícita de documentos continuam disponíveis. Os materiais salvos permanecem intactos. As ferramentas descritas abaixo são referência da versão anterior.

1. **Catálogo da Biblioteca.** Ações principais **Novo quadro** e **Importar**. Abas Todos, Quadros, Arquivos, Livros, Links e Favoritos. A busca ignora acentos. O título abre o quadro, o leitor, o endereço externo ou os detalhes do material. O menu do item reúne detalhes, nome, duplicação, pasta, fixação, arquivo e lixeira. A data de edição não muda ao abrir ou favoritar. Na falta dela, o catálogo identifica a data de inclusão.
2. **Edição direta na grade (sem janelas separadas):**
   - **Folhas de texto (Word/Markdown):** editáveis diretamente na grade, redimensionáveis (largura entre `280 px` e `1600 px`), com formatação completa, versões, post-its e Assistente IA integrado.
   - **Mapas mentais:** exibidos expandidos diretamente no quadro nos estilos **Círculos** (conceito circular + caixa de explicação arrastável de forma independente) e **Cartões** (cartões arredondados com ramificações curvas), com edição inline, conexões de ida e volta, alinhamento em linha e exportação em **PNG, SVG e PDF**.
   - **Elementos visuais e estruturados:** post-its nas 6 cores semânticas, textos soltos, 16 formas editáveis com busca, desenho livre com borracha por traço (`BoardSketch`), diagramas **Mermaid**, **Kanban**, **Tabela**, **Linha do tempo**, cronômetro no quadro e **Templates** opcionais. Novos blocos manuais começam sem dados de exemplo.
   - **Páginas em blocos:** suporte a blocos `/texto`, `/título`, `/tarefa`, `/tabela`, `/imagem` e duas colunas.
3. **Grade, organização e navegação:**
   - Malha adaptável ao zoom (`Pontilhado`, `Quadriculado` ou `Liso`), alinhamento automático com guias temporárias (`Alt` libera o arraste), **Organizar quadro** sem sobreposição (respeitando itens travados, grupos, molduras e a largura mínima do cabeçalho de mapas mentais).
   - Seleção múltipla (`Shift + clique` e seleção em área), agrupamento/desagrupamento, duplicação, bloqueio/desbloqueio, exclusão reversível, menu contextual por botão direito (inclusive sobre nós do mapa mental sem seleção de texto ativa) e histórico de **Desfazer/Refazer** do quadro (até 50 ações) preservando preferências de grade. O histórico fica neste navegador, por conta e quadro, e não sincroniza entre dispositivos.
   - **Mover seleção por clique:** qualquer item selecionado pode ser reposicionado com um único clique no destino, sem arrastar; `Escape` cancela o modo.
   - Arquivar ou mover um quadro-raiz para a lixeira oculta seus itens-filhos. Desarquivar ou restaurar a raiz recupera o acesso; esvaziar a lixeira remove permanentemente a raiz e seus filhos.
   - **Molduras (Frames):** agrupam visualmente e movem seus itens internos juntos ao arrastar o cabeçalho, redimensionáveis entre `280×200 px` e `2400×1800 px`.
   - **Minimapa** interativo e **Modo apresentação em tela cheia** (`data-present="true"`), ocultando controles de edição e permitindo navegar entre molduras com botões ou `ArrowLeft` / `ArrowRight` e sair com `Escape`.
4. **Anexos e cotas (`/api/library/files`):**
   - Tamanho máximo por anexo: **15 MiB** (`15 * 1024 * 1024 bytes`).
   - Cota total de anexos por conta: **150 MiB** (`150 * 1024 * 1024 bytes`), verificada atomicamente no banco.
   - Armazenamento em bucket privado `caderno-library` no Supabase Storage quando configurado, ou `BYTEA`/`BLOB` no banco como fallback.
   - A Biblioteca informa uso e espaço recuperável. Esvaziar a lixeira exige confirmação, valida a revisão sob bloqueio da conta e atualiza os itens removidos e a revisão no mesmo fluxo transacional; só exclui anexos não compartilhados por itens ativos. Falhas são informadas e podem ser tentadas novamente.
5. **Estudo assistido e revisão espaçada:**
   - **Estudar com IA** envia exclusivamente os materiais selecionados pelo usuário após confirmação explícita.
   - Na IA do Quadro, o texto exato enviado a um modelo externo é exibido antes do envio e requer autorização. Se o contexto mudar, é necessário gerar e aprovar uma nova prévia.
   - **Flashcards:** até **30 pares** por resposta salvos no primeiro material indicado sem duplicar perguntas.
   - **Revisão espaçada:** acertos agendam nos intervalos de **1, 3, 7, 14 e 30 dias**; erros reiniciam o intervalo para **1 dia**. A fila faz parte do backup da conta.

---

## RN-09 — Diário Pessoal (`/diario`)

1. **Múltiplos volumes e folhas por data:** cada conta pode manter vários cadernos/diários com nome e capa próprios, escrevendo uma ou mais folhas por data (chave `YYYY-MM-DD`).
2. **Experiência da folha:** folha limpa com título, **15 linhas pautadas**, controle de zoom/escala, contagem de palavras, exportação em Markdown e barra de controles fora da folha.
3. **Figurinhas posicionáveis (`/api/diario/figuras`):**
   - Podem ser posicionadas em qualquer um dos quatro cantos (inclusive coordenadas negativas dentro dos limites por eixo).
   - Arrastar sobre uma figurinha inativa vira a folha; duplo clique / dois toques ativa mover, redimensionar, girar e excluir na própria figurinha.
   - Tamanho máximo por figurinha: **2 MiB**; cota por conta: **50 MiB**; listagem limitada às **200** mais recentes.
   - Cifradas em repouso (`CADENC1\0`) no bucket privado `caderno-stickers` (Supabase Storage) ou no banco.
   - Rate limits: **30/min** para geração/exclusão e **240/min** para leitura.
4. **Isolamento estrito:** o Diário nunca é enviado ao contexto automático da IA e não possui compartilhamento público. O comando `/figura` no Chat exibe prévia validada e aguarda escolha explícita do destino antes de colar.

---

## RN-10 — Chat IA (`/chat`), Provedores e Memória

1. **Sem provedor padrão embutido:** nenhuma conta tem acesso a modelos remotos pré-configurados. Enquanto não houver modelos cadastrados em **Configurações → API e chaves / Modelos de IA**, o Chat abre em **Ajuda local**.
2. **Ajuda local:** roda 100% no navegador sem chamadas externas, responde apenas sobre recursos do Caderno, mantém fila em memória durante a sessão da aba (com cancelar, parar e limpar) e nunca grava dúvidas no histórico nem gera propostas.
3. **Modelos próprios e descoberta:** aceita endpoints compatíveis com OpenAI (HTTPS ou `localhost`, incluindo OmniRoute base ou rota VS Code com chave separada). A importação prioriza modelos `agy` (Hydrogen, Neon, Carbon) e mantém os salvos até confirmação.
4. **Limites e contexto enviados ao provedor:**
   - Taxa máxima: **60 chamadas/minuto por conta** (`HTTP 429` com `Retry-After`, sem reenvio automático); teste de conexão limitado a **6/min** e descoberta a **15/min**.
   - Histórico enviado: mensagem atual + até **6 mensagens anteriores** (até **2.000 caracteres** cada).
   - **Usar meu dia (opcional):** resumo com prioridade de foco, até **30 tarefas de hoje**, **20 hábitos** e **15 metas ativas**.
   - **Contexto do projeto (opcional):** até **6.000 caracteres** (registro + até 8 vínculos), exclusivo para o próximo envio após prévia.
   - **Leitura de links:** até **2 URLs**, máximo de **96 KiB** baixados e **1.200 caracteres** extraídos por link.
   - **Busca acadêmica (Crossref):** termo com mínimo de **3 caracteres** (máximo 160); apenas os termos são enviados à Crossref.
5. **Propostas estruturadas (`proposals[]`):** validadas no servidor/cliente antes da exibição; exigem clique explícito em **Aplicar** ou **Aplicar e abrir**.
6. **Indisponibilidade (HTTP 503):** tentativa única automática no mesmo modelo apenas se `Retry-After` for `<= 3 s` ou omitido; persistindo, o rascunho é preservado no Chat.
7. **Memória da IA:** explícita, editável e opt-in por conversa; trocar de conversa ou modelo desativa o envio. Memória e assinaturas push ficam fora do backup JSON exportado.

---

## RN-11 — Integração MCP (`/api/mcp` e `/api/omniroute-mcp`)

1. **Emissão e revogação:** tokens MCP são emitidos e revogados em **Configurações → Acesso MCP** mediante confirmação de senha (rate limit de **10 emissões / 10 min**).
2. **Autorização e integridade:** chamadas em `/api/mcp` respeitam o modo configurado (leitura ou escrita completa), aplicam controle otimista de `revision`, gravam histórico automático, nunca expõem credenciais e limitam a **60 req/min por conta**.
3. **Ferramentas externas (OmniRoute MCP):** limitadas a **30 req/min por conta**, com chave separada e confirmação explícita do usuário por execução.

---

## RN-12 — Modo Offline, Sincronização e Backup

1. **Cópia offline cifrada:** preparada em **Configurações → Abrir área offline** com senha própria, armazenada no `IndexedDB` cifrada com `AES-GCM` (uma cópia por perfil de navegador).
2. **Escopo offline:** permite editar tarefas, hábitos, ideias, metas e documentos de texto integrais (PDFs e prévias truncadas ficam de fora), sem gerar recorrências nem recalcular metas vinculadas até sincronizar.
3. **Resolução de conflitos na sincronização:** campos independentes são mesclados automaticamente; conflitos no mesmo campo exigem escolha explícita da origem (local ou servidor) antes de confirmar.
4. **Backup e portabilidade:** exportação em JSON (incluindo Diário, Quadro, mapas, vínculos e fila de revisões; excluindo segredos, memória de IA e assinaturas push) ou resumo Markdown, com restauração parcial ou completa.

---

## RN-13 — Notificações e Web Push (`/api/push`)

1. **Opt-in explícito:** lembretes locais no navegador e Web Push (app fechado) são desativados por padrão e exigem permissão do navegador.
2. **Privacidade nos alertas:** notificações push omitem títulos sensíveis, têm `TTL` de **300 s** e expiram quando a sessão deixa de ser válida.
3. **Agendamento (fuso `America/Sao_Paulo`):** checagem a cada **30 s** no servidor para tarefas no horário, hábitos diários às **19h** e metas às **segundas-feiras às 9h**.

---

## RN-14 — Páginas Públicas, Institucionais e LGPD

1. **Rotas estáticas públicas:** `/` (Landing com prévia interativa funcional), `/privacidade` (LGPD — Lei nº 13.709/2018), `/termos`, `/cookies`, `/seguranca`, `/sobre` e `/ajuda` (Central de Ajuda com busca sem acentos e 6 categorias).
2. **Transparência e cookies:** apenas o cookie essencial `caderno_session` é utilizado; zero rastreadores publicitários ou analytics invasivos de terceiros.
3. **Honestidade operacional:** limitações atuais (ex.: exclusão definitiva da conta via operador da instância enquanto não há autoexclusão em Configurações) devem permanecer declaradas com exatidão na Política de Privacidade.

---

## RN-15 — Acessibilidade, Segurança e Qualidade de Entrega

1. **Acessibilidade (WCAG 2.2 AA):** navegação completa por teclado, foco visível, rótulos `aria-*`, `prefers-reduced-motion` respeitado, zero overflow horizontal de `320 px` a `1440 px` e auditoria `axe-core` com zero violações nas rotas verificadas.
2. **Segurança por padrão:** cabeçalhos CSP e `X-Frame-Options`, validação de fronteira com `zod`, zero segredos em código/Git/logs e isolamento de credenciais privadas no servidor.
3. **Portão de conclusão:** nenhuma alteração é considerada pronta sem passar em `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:sql` e `npm run build` (e verificação real em navegador quando alterar UI).
