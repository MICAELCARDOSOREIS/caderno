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

### RF-10 — Biblioteca (`/biblioteca`)
- Painel lateral **Tipos de material** (`Todos`, `Documentos`, `Livros`, `Links`) com contadores dinâmicos.
- Busca por texto (`Buscar na Biblioteca`).
- Tabela **Materiais salvos** com Tipo (badge colorido), Material + descrição, data `Adicionado` e botão `Abrir →`.
- Adição de materiais via `+ Adicionar item`.

### RF-11 — Espaços Customizados (`Modal Criar espaço`)
- Modal para criar um novo espaço com `Nome do espaço` e seleção de `Ícone` (`Projetos`, `Ideias`, `Metas`, `Leitura`).
- Novo espaço passa a aparecer na barra lateral esquerda e abre uma visão filtrada/dedicada.

### RF-12 — Chat IA (`/chat`)
- Coluna secundária de **Conversas** com busca (`Pesquisar`) e lista `Recentes`.
- Área de chat com histórico de mensagens, input com ações (`+`, microfone, enviar `↑`) e aviso ("Confira as sugestões antes de aplicá-las à sua agenda.").
- Capacidade de gerar sugestões estruturadas (tarefas/blocos de foco) que o usuário pode confirmar antes de aplicar à Agenda.

## 4. Requisitos Não Funcionais

- **Acessibilidade (WCAG 2.2 AA):** contraste adequado nos modos claro e escuro, navegação completa por teclado, foco visível, rótulos `aria-*` em controles e modais.
- **Performance:** carregamento rápido com App Router do Next.js (Server Components onde não há interatividade, Client Components isolados nas ilhas interativas).
- **Responsividade:** layout fluido para desktop, tablet e mobile.
