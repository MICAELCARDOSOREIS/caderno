import type {
  ColorRoleDoc,
  FaqItem,
  FeatureResource,
  PreviewAgendaItem,
  PreviewHabit,
} from "../types";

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

export const RECURSOS: FeatureResource[] = [
  {
    id: "foco",
    title: "Foco do Dia",
    description:
      "Escolha uma prioridade e inicie um bloco de 25 minutos. Pause quando precisar e retome do ponto em que parou.",
  },
  {
    id: "agenda",
    title: "Agenda em linha",
    description:
      "Veja seus compromissos em ordem de horário. Alterne entre trabalho e vida pessoal com um clique.",
  },
  {
    id: "habitos",
    title: "Hábitos leves",
    description:
      "Marque a leitura ou a meta de água do dia e acompanhe a sequência semanal de cada hábito.",
  },
  {
    id: "biblioteca",
    title: "Biblioteca e mapas",
    description:
      "Guarde referências, escreva páginas em blocos e desenhe mapas mentais em folha de papel com grafo de conexões.",
  },
];

export const DUVIDAS_FREQUENTES: FaqItem[] = [
  {
    question: "Preciso de conta para testar?",
    answer:
      "Não. O cronômetro, os filtros da agenda e os hábitos funcionam direto na prévia desta página. Crie uma conta quando quiser salvar sua rotina.",
  },
  {
    question: "Como começo uma sessão de foco?",
    answer:
      "Defina a tarefa principal do dia e clique em Iniciar foco. O bloco começa em 25 minutos e pode ser pausado ou retomado a qualquer hora.",
  },
  {
    question: "Como separo trabalho e vida pessoal?",
    answer:
      "Cada compromisso recebe uma categoria com cor própria na agenda. Use os filtros Trabalho, Pessoal ou Tudo para ver apenas o contexto atual.",
  },
  {
    question: "Consigo exportar minhas anotações?",
    answer:
      "Sim. Em Configurações, você exporta seus dados completos em JSON ou Markdown sempre que precisar fazer backup fora da plataforma.",
  },
];

export const SISTEMA_DE_CORES: ColorRoleDoc[] = [
  {
    id: "focus",
    name: "Âmbar — Foco do Dia",
    description: "Prioridade ativa e cronômetro em andamento",
    example: "25:00",
    task: "Revisar proposta de arquitetura",
    exampleColor: "#99460E",
  },
  {
    id: "work",
    name: "Azul — Trabalho",
    description: "Reuniões, entregas e prazos profissionais",
    example: "14:00",
    task: "Enviar relatório semanal",
    exampleColor: "#2957AB",
  },
  {
    id: "personal",
    name: "Violeta — Pessoal",
    description: "Rotina da casa e compromissos fora do expediente",
    example: "18:30",
    task: "Passar no mercado",
    exampleColor: "#6743AC",
  },
  {
    id: "habit",
    name: "Celeste — Hábitos",
    description: "Constância diária e metas de repetição",
    example: "7 dias",
    task: "Ler por 20 minutos",
    exampleColor: "#145E81",
  },
  {
    id: "done",
    name: "Grafite — Concluído",
    description: "Itens finalizados que recuam da vista",
    example: "09:30",
    task: "Reunião de produto",
    exampleColor: "#525250",
  },
  {
    id: "urgent",
    name: "Carmesim — Urgente",
    description: "Alertas reais e prazos críticos do dia",
    example: "Hoje",
    task: "Renovar matrícula até as 17h",
    exampleColor: "#AD3030",
  },
];
