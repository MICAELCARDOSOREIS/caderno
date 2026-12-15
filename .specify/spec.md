# Especificação do Produto — Caderno.

**Versão:** 1.0.0  
**Data:** 2026-12-11  
**Fonte visual de referência:** `Sem título.pdf` (12 telas)

## 1. Visão Geral

O **Caderno.** é um organizador pessoal calmo e focado, projetado para reunir em um único espaço:
- **Foco do Dia** (uma prioridade única com cronômetro de 25 minutos),
- **Agenda em linha** (compromissos de trabalho e vida pessoal em formato 24h),
- **Hábitos leves** (metas diárias com marcação em um toque),
- além de módulos complementares de **Ideias**, **Metas**, **Biblioteca**, **Espaços customizados** e **Chat IA**.

## 2. Usuários e Escopo

- **Usuário-alvo:** pessoas que buscam clareza diária sem sobrecarga visual, separando contexto profissional (`Trabalho`) e rotina pessoal (`Pessoal`) sem perder a visão integrada do dia.
- **Fora de escopo inicial (v1):** colaboração multiusuário em tempo real, notificações push nativas mobile, integrações OAuth com calendários externos (Google/Outlook) — planejáveis em versões futuras após as fatias principais.

## 3. Requisitos Funcionais por Módulo

### RF-01 — Landing Page (`/`)
- Cabeçalho com marca `Caderno.` e botão `Começar agora`.
- Hero com data atual, título de impacto `CADERNO.`, subtítulo e ações `Criar meu caderno` e `Explorar prévia ao vivo`.
- **Prévia interativa funcional:** permite iniciar/pausar o cronômetro de foco (25:00), filtrar compromissos (`Tudo`, `Trabalho`, `Pessoal`) e marcar hábitos (`Água 2L`, `Leitura 20 min`).
- Seção **Recursos** (3 colunas: Foco do Dia, Agenda em linha, Hábitos leves).
- Seção **Sistema de cores** detalhando os 6 papéis semânticos.
- Seção CTA final e rodapé com links de navegação.

### RF-02 — Autenticação (`/entrar` e `/criar-conta`)
- Layout dividido: painel esquerdo escuro com identidade `CADERNO.` e painel direito claro com formulário.
- **Entrar:** E-mail, Senha (com botão `Mostrar`/`Ocultar`), link `Esqueci minha senha`, botão `Entrar →` e link `Criar conta`.
- **Criar conta:** Nome completo, E-mail, Senha (mínimo 8 caracteres, com `Mostrar`/`Ocultar`), botão `Criar conta →` e link `Entrar`.
- Link `← Voltar ao início` em ambas as telas.

### RF-03 — Shell do Aplicativo e Navegação
- Barra lateral esquerda fixa com ícones e rótulos: `Hoje`, `Chat IA`, `Agenda`, `Foco do Dia`, `Hábitos`, `Ideias`, `Metas`, `Biblioteca`, ação `+ Criar espaço` e perfil do usuário no rodapé.
- Barra superior com breadcrumb (`Caderno. > Meu espaço > [Seção]`) e botão primário contextual à direita (ex.: `+ Nova tarefa`, `+ Novo hábito`, `+ Nova ideia`, `+ Nova meta`, `+ Adicionar item`).
- Suporte responsivo (desktop com sidebar fixa; telas menores com menu adaptativo).

### RF-04 — Hoje (`/hoje`)
- Saudação dinâmica (`Bom dia/Boa tarde/Boa noite, [Nome].`) e data por extenso.
- Card **Agenda** resumida: filtros `Tudo`, `Trabalho`, `Pessoal`, lista com checkbox, título, categoria/subtítulo e horário 24h, indicador `X de Y itens concluídos` e link `Ver agenda completa →`.
- Card **Foco do Dia**: prioridade única em destaque âmbar, descrição, cronômetro `25:00` e botão `Iniciar foco`.
- Card **Hábitos**: contador `X de Y`, lista de hábitos do dia com checkbox em celeste.
- Seção **Acesso rápido**: cards clicáveis para `Ideias`, `Metas` e `Biblioteca`.
- **Fechamento do dia** (resumo de tarefas, hábitos e minutos de foco hoje, com ação para mover pendências para amanhã) e **Revisão da semana** (últimos 7 dias + análise com IA).

### RF-05 — Agenda (`/agenda`)
- Navegação semanal (`< Anterior`, `Hoje`, `Próxima >`) exibindo os 7 dias (Seg–Dom) com destaque no dia selecionado.
- Lista detalhada do dia com filtros `Tudo`, `Trabalho`, `Pessoal` e colunas `Horário`, `Compromisso`, `Status`.
- Card **Resumo do dia** com barra de progresso e contagem de pendências por categoria (`Trabalho`, `Pessoal`).
- Criação e conclusão de compromissos via `+ Nova tarefa`.

### RF-06 — Foco do Dia (`/foco`)
- Cronômetro circular interativo (25:00 padrão) com estados: `Pronto para iniciar`, em execução, pausado e concluído.
- Card **Prioridade de hoje** com opção `Trocar prioridade` (selecionar outra tarefa ou editar).
- Cards de orientação: **Antes de começar** e **Uma tarefa por sessão**.

### RF-07 — Hábitos (`/habitos`)
- Card **Progresso de hoje** com percentual e barra de progresso celeste.
- Grid de cards de hábitos com título, badge de frequência (`Diário`), descrição, status (`Concluído hoje` / `Ainda não concluído`) e botão de alternância (`Desmarcar` / `Marcar como concluído`).
- Criação de novos hábitos via `+ Novo hábito`.

### RF-08 — Ideias (`/ideias`)
- Campo de busca por título ou conteúdo e filtros (`Todas`, `Fixadas`, `Rascunhos`).
- Seção **Fixada** com card destacado e ação `Abrir ideia →`.
- Seção **Recentes** em grid de cards com tag (`Trabalho`/`Pessoal`), data e `Abrir →`.
- Criação e edição de ideias via `+ Nova ideia` e visualização detalhada.

### RF-09 — Metas (`/metas`)
- Card **Panorama das metas** (`X metas em andamento` e destaque `MAIOR PROGRESSO`).
- Tabs `Em andamento` e `Concluídas`.
- Cards de metas com badge semântico (`Projeto` azul, `Foco` âmbar, `Leitura` violeta), barra segmentada de progresso, percentual e ação `Atualizar progresso`.
- Criação de metas via `+ Nova meta`.
- Vínculo opcional de tarefas, hábitos e sessões de foco com metas em andamento, avançando o progresso automaticamente ao concluir.

### RF-10 — Biblioteca (`/biblioteca`)
- Abrir no catálogo. O título do documento abre seu quadro, com o material original e os itens criados nele. Mapas mentais aparecem já expandidos diretamente no quadro (conceitos, edições e conexões visíveis fora de cartões fechados), com roteamento de setas sem sobreposição de rótulos. Manter a leitura e a edição diretas por atalhos. Permitir criar e abrir materiais, mover cartões, ajustar zoom e conectar itens pelo grafo. Salvar notas e posições na conta e no backup. Manter lista, grade e filtros no Catálogo. Referência do cofre — brain/Regras de Engenharia.md. A busca não retornou orientação específica para o quadro.
- Filtros **Tipos de material** (`Todos`, `Documentos`, `Livros`, `Links`) com contadores dinâmicos.
- Para materiais com quadro, o catálogo oferece a ação **Quadro**. Dentro dele, abrir o cartão de um documento ou PDF exibe o leitor na mesma aba. **Voltar ao quadro** retoma o canvas. Preservar a edição, o progresso e as marcações de leitura.
- Busca por texto (`Buscar na Biblioteca`).
- Tabela **Materiais salvos** com Tipo (badge colorido), Material + descrição, data `Adicionado` e botão `Abrir →`.
- Adição de materiais via `+ Adicionar item`.

### RF-11 — Espaços Customizados (`Modal Criar espaço`)
- Modal para criar um novo espaço com `Nome do espaço` e seleção de `Ícone` (`Projetos`, `Ideias`, `Metas`, `Leitura`).
- Novo espaço passa a aparecer na barra lateral esquerda e abre uma visão filtrada/dedicada.

### RF-12 — Chat IA (`/chat`) e Integração MCP
- OmniRoute aceita a URL base e a rota VS Code, separando a chave. A busca prioriza Hydrogen Medium e os demais modelos agy, mostra outras famílias e mantém os salvos até confirmação. Permitir testar um modelo sem dados da conta. Referências do cofre — reference/2026-12-14-importacao-direta-agy-no-caderno.md e reference/2026-12-14-omniroute-com-hydrogen-medium-direto.md.
- Em Configurações, emitir e revogar acesso MCP por senha. No modo completo, aceitar leitura e alterações diretas dos conteúdos, com controle de revisão e histórico, sem expor credenciais. O Chat acessa ferramentas do OmniRoute local com chave separada e confirmação por execução.
- Coluna secundária de **Conversas** com busca (`Pesquisar`) e lista `Recentes`.
- Área de chat com histórico de mensagens, input com ações (`+`, anexos/links, ditado quando disponível, enviar `↑`) e aviso conciso de conferência.
- Geração de propostas estruturadas multi-módulo (`proposals[]` para Agenda, Foco, Hábitos, Ideias, Metas, Biblioteca e Espaços) com confirmação explícita (`Aplicar` / `Aplicar e abrir`) e atalho direto para abrir a rota após aplicar.
- Persistência por conta em SQLite (`ADR-005`), recuperação de conta por código e servidor MCP autenticado (`/api/mcp`).

## 4. Requisitos Não Funcionais

- **Acessibilidade (WCAG 2.2 AA):** contraste adequado nos modos claro e escuro, navegação completa por teclado, foco visível, rótulos `aria-*` em controles e modais.
- **Performance:** carregamento rápido com App Router do Next.js (Server Components onde não há interatividade, Client Components isolados nas ilhas interativas).
- **Responsividade:** layout fluido para desktop, tablet e mobile.

### F9 — Biblioteca e leitura
Conforme brain/Regras de Engenharia.md do cofre, preservar dados anteriores e verificar por fluxo. Entregar em sequência busca e recuperação, organização, anexos, leitura, integrações e estudo assistido. Aceite: reencontrar texto sem acentos, desfazer exclusão, importar e abrir material com isolamento por conta, retomar página, usar trechos em Ideias, agendar leitura, iniciar foco, registrar hábito e meta, consultar fontes escolhidas com envio explícito e sem executar ações automaticamente.

### F11 — Ajuda local
Conforme brain/Regras de Engenharia.md, validar no navegador e por testes. Na primeira entrada no Chat, disponibilizar a Ajuda local e encaminhar para Configurações → API e chaves até a conta cadastrar modelos próprios. Exibir e aceitar apenas modelos cadastrados pela conta para chamadas ao provedor. A Ajuda local só explica recursos e suporte do Caderno, sem propostas, envio à IA ou gravação da dúvida no histórico.

A Ajuda local mantém a conversa em memória enquanto a página do Chat estiver aberta. Aceitar perguntas durante a resposta, atender em ordem, permitir cancelar itens, parar a resposta e limpar a sessão. Usar a última resposta concluída como contexto para dúvidas de acompanhamento. Verificar sem chamadas ao provedor, conforme brain/Regras de Engenharia.md.

## Diário pessoal
Em /diario, a pessoa abre o caderno, vê seu perfil, consulta a frequência de escrita e escreve uma ou mais folhas por data. Pode reler, editar e excluir com confirmação. O backup JSON inclui o diário. Sem compartilhamento público. Validar persistência por conta, celular e movimento reduzido. Referências do cofre — brain/Regras de Engenharia.md e a nota sobre aba lateral e virada de folha do AI Studio.

Cada folha começa pelo título, exibe 15 linhas pautadas e reúne a navegação e as ações de folha no rodapé. Em telas estreitas, o painel da data ocupa menos espaço acima da escrita.

### Organização e gesto de folhear
A folha acompanha o arrasto do mouse e volta ao lugar se o movimento for curto. Campos de escrita continuam selecionáveis. Cada conta pode criar diários com nome próprio e escrever na mesma data em vários deles. Preservar o diário principal de contas e backups antigos. Referência do cofre — O diário usa datas como chaves e não entra no contexto do assistente.

### Folhas e figuras
Cada folha da data ocupa uma posição no livro. Nova folha acrescenta uma folha em branco ao fim da data e vira até ela. Setas, teclado e gestos percorrem as folhas antes da contracapa. Cada uma guarda texto, título e figuras posicionáveis. O arrasto sobre uma figura inativa vira a folha. Duplo clique ou dois toques ativam a edição da figura. Ao folhear ou fechar o diário de duas páginas, as pontas das figuras permanecem visíveis além das bordas livres. O zoom preserva as posições salvas. A primeira continua compatível com o backup anterior. O Chat IA cria figuras por /figura, exibe uma prévia e espera a escolha do destino antes de colar. Usar apenas dados vetoriais validados e preservar o isolamento descrito na nota do cofre sobre diary e journals.

### Configurações e credenciais
Conforme Regras de Engenharia e a nota de importação agy do Obsidian Mind, preservar a preferência de modelo e verificar o fluxo em conta isolada. Navegação por seção com links diretos, edição e remoção explícitas de credenciais independentes de Chat e imagens, prévias mascaradas e descoberta com a conexão salva. Usar a cifragem do servidor quando habilitada.
