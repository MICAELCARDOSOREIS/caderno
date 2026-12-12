import type {
  ColorRoleDoc,
  FeatureResource,
  PreviewAgendaItem,
  PreviewHabit,
} from "../types";

export const INITIAL_FOCUS_SECONDS = 25 * 60;

export const INITIAL_PREVIEW_AGENDA: PreviewAgendaItem[] = [
  {
    id: "agenda-1",
    title: "Reunião de produto",
    subtitle: "Trabalho • Sala 2",
    time: "09:30",
    category: "trabalho",
    completed: true,
  },
  {
    id: "agenda-2",
    title: "Enviar relatório semanal",
    subtitle: "Trabalho • Planilha Q4",
    time: "14:00",
    category: "trabalho",
    completed: false,
  },
  {
    id: "agenda-3",
    title: "Passar no mercado",
    subtitle: "Pessoal • Café e frutas",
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
      "Uma única prioridade ativa em âmbar, com cronômetro integrado para trabalhar sem abrir dez abas.",
    items: [
      "Sessões de 25 minutos",
      "Pausa e retomada rápida",
      "Prioridade única por dia",
      "Silêncio no restante da tela",
    ],
  },
  {
    id: "agenda",
    title: "Agenda em linha",
    description:
      "Horários em linha reta separando entregas de trabalho e rotina pessoal sem misturar contextos.",
    items: [
      "Formato brasileiro 24h",
      "Filtros por responsabilidade",
      "Itens concluídos discretos",
      "Captura rápida de tarefas",
    ],
  },
  {
    id: "habitos",
    title: "Hábitos leves",
    description:
      "Rotinas diárias de água, leitura e movimento acompanhadas com leveza, sem culpa ou ruído.",
    items: [
      "Marcação em um toque",
      "Sequência de dias limpa",
      "Cor celeste exclusiva",
      "Visão integrada ao dia",
    ],
  },
];

export const SISTEMA_DE_CORES: ColorRoleDoc[] = [
  {
    id: "focus",
    name: "Âmbar — Foco do Dia",
    description: "Prioridade ativa e cronômetro",
    example: "25:00",
    task: "Revisar proposta",
    exampleColor: "#99460E",
  },
  {
    id: "work",
    name: "Azul — Trabalho",
    description: "Reuniões, entregas e prazos",
    example: "14:00",
    task: "Enviar relatório semanal",
    exampleColor: "#2957AB",
  },
  {
    id: "personal",
    name: "Violeta — Pessoal",
    description: "Rotina da casa e compromissos fora do trabalho",
    example: "18:30",
    task: "Passar no mercado",
    exampleColor: "#6743AC",
  },
  {
    id: "habit",
    name: "Celeste — Hábitos",
    description: "Constância diária e pequenas metas",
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
    exampleColor: "#60605E",
  },
  {
    id: "urgent",
    name: "Carmesim — Urgente",
    description: "Alertas reais e prazos críticos",
    example: "Hoje",
    task: "Renovar matrícula até as 17h",
    exampleColor: "#AD3030",
  },
];
