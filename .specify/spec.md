# Especificação do Produto — Caderno.

**Versão:** 2.0.0  
**Data:** 2026-12-15  
**Regras de negócio detalhadas:** [docs/regras-de-negocio.md](../docs/regras-de-negocio.md)

## 1. Visão Geral

O **Caderno.** é um organizador pessoal calmo, monocromático e orientado a foco, projetado para reunir em um único espaço:
- **Foco do Dia** (prioridade única com cronômetro de 25 minutos resiliente a recarga),
- **Agenda em linha** (compromissos de Trabalho e Pessoal em formato 24h),
- **Hábitos leves** (metas diárias com marcação em um toque),
- **Ideias, Metas, Diário Pessoal, Biblioteca com Quadro Interativo, Espaços customizados, Chat IA e Configurações** (offline cifrado, push opt-in, MCP e backup).

## 2. Usuários e Escopo

- **Usuário-alvo:** pessoas que buscam clareza diária, organização de estudos e registro pessoal sem sobrecarga visual, separando contexto profissional (`Trabalho`) e rotina pessoal (`Pessoal`).
- **Fora de escopo atual:** colaboração multiusuário em tempo real no mesmo quadro, aplicativos nativos mobile compilados (fora PWA instalável) e compartilhamento público de diários ou quadros.

## 3. Requisitos Funcionais por Módulo

### RF-01 — Landing Page (`/`)
- Cabeçalho editorial com marca `Caderno.` e ação principal.
- Hero com abertura editorial, prévia interativa ao vivo (cronômetro de foco funcional, filtro de compromissos `Tudo`/`Trabalho`/`Pessoal`, marcação de hábitos e demonstração visual de mapa mental), grade de recursos, sistema de seis papéis semânticos, FAQ em acordeão nativo, CTA final e rodapé ligado às páginas legais e à Central de Ajuda.

### RF-02 — Autenticação e Recuperação (`/entrar`, `/criar-conta`)
- Layout dividido (painel escuro `CADERNO.` + painel claro de formulário), validação acessível, toggle `Mostrar`/`Ocultar` senha e links para Termos, Privacidade e Central de Ajuda.
- Cadastro exige nome, e-mail e senha com mínimo de 8 caracteres. Sessão por cookie `HttpOnly` de 7 dias (`scrypt` + hash `SHA-256`).
- Recuperação de senha por código prévio de 160 bits (uso único, revoga sessões anteriores), sem depender de e-mail externo.

### RF-03 — Shell do Aplicativo, Busca Global e Navegação
- Barra lateral com `Hoje`, `Chat IA`, `Agenda`, `Foco do Dia`, `Hábitos`, `Ideias`, `Diário`, `Metas`, `Biblioteca`, seção `Espaços` (`+ Criar espaço`) e acesso a Configurações/perfil no rodapé.
- Busca rápida global (`Ctrl+K` / `⌘+K`) pesquisando sem acentos mensagens, tarefas, ideias e materiais da Biblioteca (incluindo destaques e cartões de revisão).
- Suporte responsivo (desktop com sidebar recolhível; mobile com menu adaptativo).

### RF-04 — Hoje (`/hoje`)
- Saudação dinâmica e data por extenso (fuso `America/Sao_Paulo`).
- Resumo de Agenda (`Tudo`, `Trabalho`, `Pessoal`), Foco do Dia rápido, Hábitos rápidos e Acesso rápido (`Ideias`, `Metas`, `Biblioteca`).
- **Fechamento do dia** (resumo + mover pendências para amanhã), **Revisão da semana** (7 dias + análise opcional com IA), **Reorganização de atrasos com IA** (2 a 10 blocos, com confirmação) e **Produtividade mensal** (6 meses).

### RF-05 — Agenda (`/agenda`)
- Navegação semanal (`< Anterior`, `Hoje`, `Próxima >`), filtros `Tudo`/`Trabalho`/`Pessoal`, lista 24h, card **Resumo do dia**, recorrência, vínculo opcional com metas e importação de compromissos externos (Google Calendar).

### RF-06 — Foco do Dia (`/foco`)
- Cronômetro circular interativo (25:00 padrão) com registro idempotente por prazo de término (`endsAt`), preservando minutos e progresso mesmo após recarga da página.
- Prioridade única com ação `Trocar prioridade`, vínculo opcional com metas e cards de orientação.

### RF-07 — Hábitos (`/habitos`)
- Card **Progresso de hoje** com percentual e barra celeste, cards com alternância em um toque, registro por data no fuso de São Paulo e vínculo opcional com metas.

### RF-08 — Ideias (`/ideias`)
- Busca sem acentos, filtros `Todas`/`Fixadas`/`Rascunhos`, destaque de fixadas, criação/edição e abertura direta pela busca global (`Ctrl+K`).

### RF-09 — Metas (`/metas`)
- Card **Panorama das metas**, tabs `Em andamento` e `Concluídas`, badges semânticos (`Projeto`, `Foco`, `Leitura`), progresso segmentado, migração automática para `Concluídas` ao atingir 100% e avanço automático por tarefas, hábitos e sessões de foco vinculadas.

### RF-10 — Biblioteca e Quadro Interativo (`/biblioteca`)
- **Catálogo:** filtros por tipo (`Todos`, `Documentos`, `Livros`, `Links`), busca sem acentos, favoritos, pastas/subpastas, lixeira com desfazer, anexos de até 15 MiB (cota 150 MiB/conta), estudo assistido com confirmação explícita e revisão espaçada de flashcards (`1, 3, 7, 14, 30` dias).
- **Quadro interativo unificado por documento:**
  - Folhas de texto Word/Markdown editáveis diretamente na grade, redimensionáveis, com Assistente IA integrado, versões e post-its.
  - Mapas mentais expandidos diretamente na grade nos estilos **Círculos** (conceito + explicação arrastável de forma independente) e **Cartões** (ramificações curvas), com edição inline, conexões de ida e volta, alinhamento em linha e exportação **PNG, SVG e PDF**.
  - Elementos visuais e estruturados: post-its nas 6 cores semânticas, textos, formas (`retângulo`, `elipse`, `losango`, `seta`), desenho livre, diagramas **Mermaid**, **Kanban**, **Tabela**, **Linha do tempo**, cronômetro no quadro, **Templates** prontos e páginas em blocos (`/texto`, `/título`, `/tarefa`, `/tabela`, `/imagem`).
  - Grade adaptável ao zoom (`Pontilhado`, `Quadriculado`, `Liso`), alinhamento inteligente com guias temporárias, **Organizar quadro** sem sobreposição, seleção múltipla (`Shift + clique` e área), agrupar/desagrupar, duplicar, bloquear, excluir reversível, menu contextual por botão direito (inclusive em nós do mapa), histórico de Desfazer/Refazer preservando preferências de malha, **Molduras (Frames)**, **Minimapa** e **Modo apresentação em tela cheia** com navegação entre molduras (`ArrowLeft`/`ArrowRight`) e saída por `Escape`.
  - Grafo de conhecimento (Segundo cérebro) exibindo vínculos explícitos e sugestões locais separadamente.

### RF-11 — Espaços Customizados (`/espacos/[slug]`)
- Modal `Criar espaço` com nome e ícone (`Projetos`, `Ideias`, `Metas`, `Leitura`), inclusão imediata na barra lateral e visão dedicada aos itens vinculados.

### RF-12 — Chat IA (`/chat`) e Integração MCP
- **Ajuda local:** ativa por padrão até a conta cadastrar seus próprios modelos; funciona no navegador com fila ordenada, cancelar/parar/limpar e sem chamadas externas nem gravação no histórico.
- **Modelos próprios:** exige configuração em **Configurações → API e chaves / Modelos de IA** (compatível com OpenAI e OmniRoute, priorizando importação `agy` como Hydrogen/Neon/Carbon e permitindo teste isolado sem dados da conta).
- **Recursos assistidos:** propostas estruturadas multi-módulo (`proposals[]`) com confirmação explícita, contexto opcional ("Usar meu dia", "Contexto do projeto", leitura de até 2 links, busca acadêmica Crossref, memória editável), comando `/figura` com prévia validada antes de colar no Diário e leitura por voz (`speechSynthesis`).
- **MCP:** emissão e revogação de tokens em Configurações por senha, `/api/mcp` com controle de revisão/histórico e ponte `/api/omniroute-mcp` com confirmação por execução.

### RF-13 — Diário Pessoal (`/diario`)
- Múltiplos volumes com nome e capa próprios, múltiplas folhas por data (`YYYY-MM-DD`), 15 linhas pautadas por folha, controles fora da área de escrita, controle de escala/zoom, contagem de palavras, exportação Markdown e virada animada (respeitando `prefers-reduced-motion`).
- Figurinhas posicionáveis nos quatro cantos (duplo clique/toque para editar, mover, redimensionar, girar ou excluir; arrasto sobre figura inativa vira a folha), cifradas em repouso (`2 MiB`/figura, `50 MiB`/conta).
- Isolamento absoluto: sem compartilhamento público e nunca enviado ao contexto automático da IA.

### RF-14 — Configurações, Offline, Push e Backup (`/configuracoes`)
- Navegação por seção (Conta e avisos, Aparência e offline, API e chaves, Modelos de IA, Acesso MCP, Lixeira e backup).
- Área offline cifrada com `AES-GCM` no `IndexedDB` e sincronização com mesclagem/resolução explícita de conflitos.
- Web Push opt-in (tarefas no horário, hábitos às 19h, metas segundas às 9h em `America/Sao_Paulo`, sem títulos sensíveis).
- Backup/exportação em JSON e Markdown + restauração de até 10 versões automáticas.

### RF-15 — Páginas Públicas, Institucionais e LGPD
- Rotas estáticas públicas `/privacidade` (LGPD), `/termos`, `/cookies`, `/seguranca`, `/sobre` e `/ajuda` (Central de Ajuda com busca sem acentos e 6 categorias), conectadas ao rodapé da Landing e às telas de Autenticação.

## 4. Requisitos Não Funcionais

- **Acessibilidade (WCAG 2.2 AA):** contraste nos temas claro e escuro, teclado completo, foco visível, rótulos `aria-*`, `prefers-reduced-motion`, zero overflow horizontal de `320 px` a `1440 px` e auditoria `axe-core` limpa.
- **Persistência e Segurança (`ADR-005`, `ADR-006`, `ADR-007`):** suporte a PostgreSQL (Supabase com RLS em 16 tabelas) + Supabase Storage privado com fallback SQLite local; cifragem `AES-256-GCM` em repouso via `CADERNO_DATA_KEY`; rate limits por conta e controle otimista de revisão (`HTTP 409`).
- **Qualidade:** `typecheck`, `lint`, `npm test` (`maxWorkers=2`), `npm run test:sql` (PGlite) e `npm run build` verdes antes de qualquer conclusão.
