import type {
  ColorRoleDoc,
  FaqItem,
  FeatureResource,
  HowItWorksStep,
  MindNode,
  PreviewAgendaItem,
  PreviewHabit,
  ProofPillar,
} from "./landingTypes";

export const INITIAL_FOCUS_SECONDS = 25 * 60;

export const INITIAL_PREVIEW_AGENDA: PreviewAgendaItem[] = [
  {
    id: "agenda-1",
    title: "Reunião de produto",
    subtitle: "Trabalho · Sala 2",
    time: "09:30",
    category: "trabalho",
    completed: true,
  },
  {
    id: "agenda-2",
    title: "Enviar relatório semanal",
    subtitle: "Trabalho · Planilha Q4",
    time: "14:00",
    category: "trabalho",
    completed: false,
  },
  {
    id: "agenda-3",
    title: "Passar no mercado",
    subtitle: "Pessoal · Café e frutas",
    time: "18:30",
    category: "pessoal",
    completed: false,
  },
];

export const INITIAL_PREVIEW_HABITS: PreviewHabit[] = [
  { id: "habit-water", label: "Água 2L", completed: true },
  { id: "habit-read", label: "Leitura 20 min", completed: false },
];

export const HERO_MIND_MAP_NODES: MindNode[] = [
  {
    id: "foco",
    label: "Foco do Dia · 25:00",
    tag: "Âmbar · Prioridade única",
    detail: "Bloco de 25 min persistente entre telas e recargas.",
    stroke: "#E89B54",
    ink: "#99460E",
    bg: "#FFF5EB",
    y: 52,
  },
  {
    id: "agenda",
    label: "Agenda 24h · Trabalho",
    tag: "Azul · Linha do tempo",
    detail: "Compromissos por horário com semana, mês e recorrência.",
    stroke: "#5B8DEF",
    ink: "#2957AB",
    bg: "#F0F5FF",
    y: 128,
  },
  {
    id: "diario",
    label: "Diário pautado · Folhas",
    tag: "Violeta · Escrita privada",
    detail: "Folhas que viram, figurinhas /figura e isolamento da IA.",
    stroke: "#9B7EDE",
    ink: "#6743AC",
    bg: "#F5F1FF",
    y: 204,
  },
  {
    id: "habitos",
    label: "Hábitos · Constância",
    tag: "Celeste · Rotina diária",
    detail: "Marcação em um toque vinculada às suas metas.",
    stroke: "#67B7DC",
    ink: "#145E81",
    bg: "#EDF8FC",
    y: 280,
  },
];

export const HERO_MIND_MAP_ZOOM_STEPS = [90, 100, 110] as const;

export const PILARES_PROVA: ProofPillar[] = [
  {
    number: "01",
    title: "Foco e Agenda 24h",
    detail: "Prioridade única em blocos de 25 min e semana organizada por cor.",
    role: "focus",
  },
  {
    number: "02",
    title: "Diário e Hábitos",
    detail: "Folhas pautadas com figurinhas, constância diária e metas claras.",
    role: "personal",
  },
  {
    number: "03",
    title: "Estúdio e Chat IA",
    detail: "Leitor de PDF, mapas mentais abertos e IA só com contexto aprovado.",
    role: "work",
  },
  {
    number: "04",
    title: "Dados sob seu controle",
    detail: "Sem anúncios, backup livre em JSON/Markdown e cópia offline cifrada.",
    role: "habit",
  },
];

export const RECURSOS: FeatureResource[] = [
  {
    id: "diario",
    eyebrow: "Escrita diária",
    title: "Diário em caderno",
    description:
      "Escreva em folhas pautadas que viram de verdade, organize vários volumes na estante e cole figurinhas ilustradas mantendo seus textos privados fora da IA.",
    meta: "Privado · Virada de folha · Figurinhas",
    role: "personal",
    featured: true,
  },
  {
    id: "biblioteca",
    eyebrow: "Estúdio e referências",
    title: "Biblioteca e mapas",
    description:
      "Importe PDFs, DOCX, Markdown ou TXT, marque páginas importantes e expanda mapas mentais diretamente no quadro de cada material.",
    meta: "PDF até 15 MB · Mapas PNG/SVG/PDF · Grafo",
    role: "work",
    featured: true,
  },
  {
    id: "foco",
    eyebrow: "Prioridade única",
    title: "Foco do Dia",
    description:
      "Escolha uma prioridade por vez, trabalhe em blocos de 25 minutos e mantenha a sessão ativa mesmo ao navegar entre telas ou recarregar.",
    meta: "25:00 · Pausa persistente",
    role: "focus",
  },
  {
    id: "agenda",
    eyebrow: "Linha do tempo 24h",
    title: "Agenda em linha",
    description:
      "Veja compromissos em ordem de horário, separe Trabalho e Pessoal com um toque e alterne entre semana, mês e Kanban.",
    meta: "Semana · Mês · Recorrência",
    role: "work",
  },
  {
    id: "habitos",
    eyebrow: "Constância sem pressão",
    title: "Hábitos leves",
    description:
      "Marque hábitos do dia em segundos, acompanhe a semana em celeste e conecte tarefas ou blocos de foco às suas metas.",
    meta: "1 toque · Progresso vinculado",
    role: "habit",
  },
  {
    id: "chat",
    eyebrow: "Apoio com seu contexto",
    title: "Chat IA e figurinhas",
    description:
      "Comece na Ajuda local ou conecte seus modelos de IA, aprove o contexto manualmente e gere figurinhas com /figura para colar no diário.",
    meta: "Contexto optativo · /figura",
    role: "habit",
  },
];

export const COMO_FUNCIONA: HowItWorksStep[] = [
  {
    number: "01",
    role: "focus",
    title: "Crie sua conta gratuita",
    description:
      "Entre em menos de um minuto em uma base limpa, sem anúncios, e gere seu código de recuperação.",
  },
  {
    number: "02",
    role: "work",
    title: "Organize prioridade e pauta",
    description:
      "Defina o foco de 25 minutos, separe compromissos de trabalho e rotina pessoal e marque seus hábitos.",
  },
  {
    number: "03",
    role: "habit",
    title: "Escreva, estude e exporte",
    description:
      "Registre o dia no diário pautado, estude com mapas na biblioteca e baixe seu backup quando quiser.",
  },
];

export const DUVIDAS_FREQUENTES: FaqItem[] = [
  {
    number: "01",
    question: "Preciso de conta para testar?",
    answer:
      "Não. O cronômetro de 25 minutos, os filtros da agenda, os hábitos e as abas de Diário, Estúdio e Chat IA funcionam direto na prévia desta página. Crie conta só quando quiser salvar sua rotina.",
  },
  {
    number: "02",
    question: "Como começo uma sessão de foco?",
    answer:
      "Defina a tarefa principal do dia e clique em Iniciar foco. O bloco começa em 25 minutos, preserva o andamento ao trocar de tela e pode ser pausado ou retomado quando precisar.",
  },
  {
    number: "03",
    question: "Como separo trabalho e vida pessoal?",
    answer:
      "Cada compromisso recebe uma cor semântica na agenda — azul para trabalho e violeta para rotina pessoal. Use os filtros Trabalho, Pessoal ou Tudo para enxergar só o contexto atual.",
  },
  {
    number: "04",
    question: "Consigo exportar minhas anotações?",
    answer:
      "Sim. Em Configurações, você exporta o backup completo da conta em JSON ou suas notas e folhas em Markdown sempre que quiser guardar uma cópia fora da plataforma.",
  },
  {
    number: "05",
    question: "Funciona no celular e sem internet?",
    answer:
      "Sim. A interface foi pensada para telas estreitas e desktop. Você também pode preparar uma cópia offline cifrada por senha no navegador e sincronizar quando a conexão voltar.",
  },
  {
    number: "06",
    question: "A IA lê meu caderno automaticamente?",
    answer:
      "Não. O envio de contexto no Chat IA é sempre opcional e explícito — você escolhe se quer incluir o dia ou um documento antes de enviar, e seu diário fica fora do contexto automático.",
  },
];

export const SISTEMA_DE_CORES: ColorRoleDoc[] = [
  {
    id: "focus",
    name: "Âmbar — Foco do Dia",
    hex: "#E89B54",
    description: "Prioridade ativa e cronômetro em andamento",
    rule: "Aparece apenas na tarefa escolhida para o bloco atual de foco.",
    example: "25:00",
    task: "Revisar proposta de arquitetura",
    exampleColor: "#99460E",
  },
  {
    id: "work",
    name: "Azul — Trabalho",
    hex: "#5B8DEF",
    description: "Reuniões, entregas e prazos profissionais",
    rule: "Separa compromissos profissionais, documentos e projetos do resto do dia.",
    example: "14:00",
    task: "Enviar relatório semanal",
    exampleColor: "#2957AB",
  },
  {
    id: "personal",
    name: "Violeta — Pessoal",
    hex: "#9B7EDE",
    description: "Rotina da casa e compromissos fora do expediente",
    rule: "Marca compromissos pessoais, livros e leituras sem misturar com trabalho.",
    example: "18:30",
    task: "Passar no mercado",
    exampleColor: "#6743AC",
  },
  {
    id: "habit",
    name: "Celeste — Hábitos",
    hex: "#67B7DC",
    description: "Constância diária e metas de repetição",
    rule: "Sinaliza hábitos concluídos, progresso diário e constância da semana.",
    example: "7 dias",
    task: "Ler por 20 minutos",
    exampleColor: "#145E81",
  },
  {
    id: "done",
    name: "Grafite — Concluído",
    hex: "#7A7A78",
    description: "Itens finalizados que recuam da vista",
    rule: "Tira peso visual do que já terminou para destacar o que ainda falta.",
    example: "09:30",
    task: "Reunião de produto",
    exampleColor: "#525250",
  },
  {
    id: "urgent",
    name: "Carmesim — Urgente",
    hex: "#D95B5B",
    description: "Alertas reais e prazos críticos do dia",
    rule: "Reservado estritamente para prazos inadiáveis e alertas reais.",
    example: "Hoje",
    task: "Renovar matrícula até as 17h",
    exampleColor: "#AD3030",
  },
];
