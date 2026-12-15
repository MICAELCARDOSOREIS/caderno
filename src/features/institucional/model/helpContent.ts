import type { HelpArticle, HelpCategory } from "./institucionalTypes";

export const HELP_CATEGORIES: HelpCategory[] = [
  { id: "todos", label: "Todos os tópicos" },
  { id: "primeiros-passos", label: "Primeiros passos" },
  { id: "rotina", label: "Foco, Agenda & Hábitos" },
  { id: "escrita-estudos", label: "Diário & Biblioteca" },
  { id: "ia-integracoes", label: "Chat IA & Integrações" },
  { id: "conta-dados", label: "Conta, Backup & Offline" },
];

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "comecar-no-caderno",
    category: "primeiros-passos",
    title: "Como começar no Caderno.",
    summary:
      "Entenda a estrutura dos módulos e como montar seu primeiro dia em menos de dois minutos.",
    steps: [
      "Crie sua conta em Criar conta com nome, e-mail e senha de pelo menos 8 caracteres.",
      "No painel Hoje, lance os principais compromissos do dia, defina uma única prioridade em Foco do Dia e adicione dois ou três hábitos simples.",
      "Logo depois, abra Configurações → Recuperação da conta e gere seu código de recuperação para guardar em segurança.",
    ],
    troubleshooting:
      "Quer testar antes de criar conta? Use a prévia ao vivo na página inicial: o cronômetro, os filtros da agenda e os hábitos funcionam direto no navegador.",
    appRoute: { href: "/criar-conta", label: "Criar conta gratuita" },
    keywords: ["inicio", "comecar", "tutorial", "primeiros passos", "cadastro"],
  },
  {
    id: "busca-global-atalhos",
    category: "primeiros-passos",
    title: "Buscar em todo o Caderno (Ctrl + K)",
    summary:
      "Encontre tarefas, ideias, conversas, materiais da Biblioteca e destaques sem sair da tela atual.",
    steps: [
      "Pressione Ctrl + K (ou o atalho escolhido em Configurações → Aparência e offline) em qualquer tela autenticada.",
      "Digite parte do título ou conteúdo, mesmo sem acentos.",
      "Selecione um resultado para abrir diretamente o item, conversa ou documento correspondente.",
    ],
    troubleshooting:
      "Se o atalho não responder, verifique se você não alterou a tecla em Configurações ou se algum campo de formulário está interceptando o atalho do navegador.",
    appRoute: { href: "/hoje", label: "Abrir Hoje" },
    keywords: ["busca", "pesquisar", "ctrl k", "atalho", "encontrar"],
  },
  {
    id: "foco-do-dia",
    category: "rotina",
    title: "Usar o Foco do Dia (blocos de 25 min)",
    summary:
      "Trabalhe em uma prioridade por vez, troque de tela sem perder o relógio e registre seu tempo.",
    steps: [
      "Abra Foco (ou o cartão Foco do Dia em Hoje) e escolha a prioridade principal do dia.",
      "Ajuste a duração se precisar e clique em Iniciar foco.",
      "Você pode navegar para outros módulos ou recarregar a aba: o cronômetro preserva o prazo real e o estado de pausa na conta.",
    ],
    troubleshooting:
      "Se o tempo voltou para 25:00 após fechar o navegador inteiro, confirme se o armazenamento local está liberado no navegador e mantenha a aba aberta durante a sessão.",
    appRoute: { href: "/foco", label: "Abrir Foco" },
    keywords: ["foco", "pomodoro", "cronometro", "timer", "prioridade"],
  },
  {
    id: "agenda-semana-mes",
    category: "rotina",
    title: "Agenda 24h, categorias e recorrência",
    summary:
      "Separe Trabalho e Pessoal por cor semântica, alterne entre semana e mês e agende repetições.",
    steps: [
      "Abra Agenda → Nova tarefa, informe título, data, horário 24h e categoria (Trabalho ou Pessoal).",
      "Se for um compromisso recorrente, escolha recorrência diária ou semanal antes de salvar.",
      "Use os filtros Tudo, Trabalho e Pessoal para enxergar apenas o contexto desejado e alterne entre as visões Semana, Mês e Kanban.",
    ],
    troubleshooting:
      "Não encontrou uma tarefa? Confira a data selecionada no topo da Agenda e verifique se o filtro de categoria não está ocultando a outra etiqueta.",
    appRoute: { href: "/agenda", label: "Abrir Agenda" },
    keywords: ["agenda", "tarefa", "compromisso", "trabalho", "pessoal", "recorrencia", "kanban"],
  },
  {
    id: "habitos-e-metas",
    category: "rotina",
    title: "Acompanhar Hábitos e Metas",
    summary:
      "Registre constância diária em um toque e vincule tarefas ou sessões de foco a metas maiores.",
    steps: [
      "Em Hábitos, crie hábitos diários e marque a conclusão em Hábitos ou diretamente no painel Hoje.",
      "Em Metas, defina valor inicial, alvo e unidade (como capítulos, aulas ou horas).",
      "Ao criar uma tarefa, você pode vinculá-la a uma meta em andamento para avançar o progresso ao concluir.",
    ],
    troubleshooting:
      "Só metas em andamento aparecem para vínculo. Se uma meta atingiu 100%, consulte a aba Concluídas.",
    appRoute: { href: "/habitos", label: "Abrir Hábitos" },
    keywords: ["habitos", "metas", "constancia", "progresso", "objetivos"],
  },
  {
    id: "diario-e-figurinhas",
    category: "escrita-estudos",
    title: "Escrever no Diário e colar figurinhas",
    summary:
      "Mantenha um ou mais volumes de diário, vire folhas pautadas e decore páginas com figurinhas.",
    steps: [
      "Abra Diário para escrever por data em folhas pautadas. Use Nova folha para acrescentar páginas extras no mesmo dia e crie novos volumes pela estante.",
      "Clique em figurinhas para escolher itens da coleção ou gere novas ilustrações no Chat IA usando /figura, /selo ou /poster.",
      "Arraste a folha para virar de página; dê duplo clique ou dois toques sobre uma figurinha para mover, girar ou redimensionar.",
    ],
    troubleshooting:
      "Se excluiu uma folha por engano, clique em Desfazer no aviso exibido ou restaure uma revisão anterior em Configurações → Lixeira e backup. Os textos do Diário não entram no contexto da IA.",
    appRoute: { href: "/diario", label: "Abrir Diário" },
    keywords: ["diario", "folha", "figurinha", "adesivo", "sticker", "/figura", "/selo", "/poster"],
  },
  {
    id: "biblioteca-pdf-mapas",
    category: "escrita-estudos",
    title: "Biblioteca: leitor de PDF, blocos e mapas mentais",
    summary:
      "Importe PDFs, DOCX, Markdown ou TXT (até 15 MB), faça marcações e conecte ideias em mapas no quadro.",
    steps: [
      "Em Biblioteca → Adicionar item, anexe seu arquivo (até 15 MB) ou crie um documento/mapa diretamente pelo Estúdio.",
      "Clique em Quadro no catálogo para abrir o documento com seus mapas mentais expandidos e notas conectadas.",
      "No leitor de PDF, use os marcadores de página para guardar passagens importantes; em documentos de texto, guarde versões explícitas em Versões.",
    ],
    troubleshooting:
      "Se a busca não localizar palavras em um PDF escaneado, confirme se o arquivo possui camada de texto selecionável. Materiais removidos ficam disponíveis na Lixeira da Biblioteca.",
    appRoute: { href: "/biblioteca", label: "Abrir Biblioteca" },
    keywords: ["biblioteca", "pdf", "docx", "mapa mental", "estudio", "blocos", "leitor", "grafo"],
  },
  {
    id: "chat-ia-modelos",
    category: "ia-integracoes",
    title: "Configurar modelos de IA, contexto e Ajuda local",
    summary:
      "Conecte seus próprios modelos de IA, aprove o contexto manualmente e use a Ajuda local gratuita.",
    steps: [
      "Por padrão, o Chat IA inicia em Ajuda local — um assistente automático que funciona no navegador para dúvidas sobre o Caderno.",
      "Para conversar com IA generativa, abra Configurações → API e chaves, informe o endpoint/chave e cadastre ou importe seus modelos.",
      "No Chat, marque Usar meu dia ou selecione um documento apenas quando quiser compartilhar contexto naquele envio. Propostas para a Agenda sempre pedem clique em Aplicar.",
    ],
    troubleshooting:
      "Se receber aviso de cota (429) ou provedor indisponível, aguarde o tempo indicado e revise a URL e o identificador do modelo em Configurações → API e chaves.",
    appRoute: { href: "/chat", label: "Abrir Chat IA" },
    keywords: ["chat", "ia", "modelo", "api", "chave", "omniroute", "ajuda local", "voz"],
  },
  {
    id: "integracoes-mcp-calendar",
    category: "ia-integracoes",
    title: "Google Calendar, Obsidian e acesso MCP",
    summary:
      "Importe horários ocupados do Google Calendar, leia notas locais do Obsidian e gerencie tokens MCP.",
    steps: [
      "Na Agenda, abra Google Calendar para configurar seu ID de cliente OAuth Web e consultar horários do dia selecionado.",
      "Na Biblioteca, use Obsidian Mind para escolher uma pasta local no navegador compatível e visualizar ou criar notas em Markdown.",
      "Em Configurações → MCP, emita um token autenticado por senha para agentes externos e revogue o acesso a qualquer momento.",
    ],
    troubleshooting:
      "Eventos de dia inteiro no Google Calendar não possuem horário fixo e, por isso, não geram bloco automático na grade 24h.",
    appRoute: { href: "/configuracoes", label: "Abrir Configurações" },
    keywords: ["google calendar", "obsidian", "mcp", "integracoes", "token"],
  },
  {
    id: "recuperar-senha",
    category: "conta-dados",
    title: "Gerar código de recuperação e redefinir senha",
    summary:
      "Proteja seu acesso gerando o código único antes de precisar e saiba como usá-lo na tela Entrar.",
    steps: [
      "Conectado à sua conta, abra Configurações → Conta → Recuperação da conta.",
      "Confirme sua senha atual para gerar o código de recuperação e anote-o em local seguro fora do navegador.",
      "Se esquecer a senha no futuro, vá em Entrar → Esqueci minha senha, informe e-mail, código de recuperação e escolha a nova senha.",
    ],
    troubleshooting:
      "Cada código funciona apenas para o e-mail correspondente. Se o código já foi utilizado ou perdido, gere um novo enquanto estiver conectado em Configurações.",
    appRoute: { href: "/entrar", label: "Ir para Entrar" },
    keywords: ["senha", "recuperacao", "esqueci", "codigo", "login", "conta"],
  },
  {
    id: "backup-restauracao-offline",
    category: "conta-dados",
    title: "Exportar backup, restaurar dados e usar offline",
    summary:
      "Leve seus dados em JSON ou Markdown, recupere itens apagados e trabalhe mesmo sem internet.",
    steps: [
      "Abra Configurações → Lixeira e backup → Backup do Caderno para baixar o JSON completo da conta (incluindo tarefas, hábitos, diário, metas, ideias e metadados).",
      "Para trabalhar sem conexão, abra Configurações → Aparência e offline, escolha uma senha local e prepare a cópia cifrada (AES-GCM).",
      "Quando a rede voltar, entre na mesma conta e clique em Sincronizar agora para mesclar edições locais com segurança.",
    ],
    troubleshooting:
      "Antes de restaurar um backup JSON, exporte o estado atual: a restauração substitui os registros da conta após confirmação. Arquivos binários originais anexados na Biblioteca devem ser guardados separadamente.",
    appRoute: { href: "/configuracoes", label: "Abrir Configurações" },
    keywords: ["backup", "exportar", "json", "markdown", "restaurar", "offline", "sincronizar", "lixeira"],
  },
];
