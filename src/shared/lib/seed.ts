import { getTodayISO } from "./date";
import type { CadernoState } from "@/shared/types/domain";

export const DEFAULT_TODAY_ISO = getTodayISO();

export const INITIAL_CADERNO_STATE: CadernoState = {
  user: {
    name: "Marina",
    email: "marina@caderno.app",
    authenticated: true,
  },
  tasks: [
    {
      id: "task-1",
      title: "Reunião de produto",
      subtitle: "Sala 2",
      category: "work",
      date: DEFAULT_TODAY_ISO,
      time: "09:30",
      completed: true,
    },
    {
      id: "task-2",
      title: "Enviar relatório semanal",
      subtitle: "Planilha Q4",
      category: "work",
      date: DEFAULT_TODAY_ISO,
      time: "14:00",
      completed: false,
    },
    {
      id: "task-3",
      title: "Passar no mercado",
      subtitle: "Café e frutas",
      category: "personal",
      date: DEFAULT_TODAY_ISO,
      time: "18:30",
      completed: false,
    },
  ],
  focus: {
    priorityTitle: "Revisar proposta de arquitetura",
    priorityDescription:
      "Finalizar escopo e cronograma antes da reunião das 11:00.",
    durationMinutes: 25,
  },
  habits: [
    {
      id: "habit-1",
      title: "Água 2L",
      description: "Beber 2 L de água ao longo do dia.",
      frequency: "Diário",
      completedToday: true,
    },
    {
      id: "habit-2",
      title: "Leitura 20 min",
      description: "Reservar 20 minutos para ler.",
      frequency: "Diário",
      completedToday: false,
    },
  ],
  ideas: [
    {
      id: "idea-1",
      title: "Checklist da proposta",
      content:
        "Revisar os entregáveis, conferir o cronograma e listar as decisões para a reunião.",
      category: "work",
      pinned: true,
      draft: false,
      dateLabel: "11 dez",
    },
    {
      id: "idea-2",
      title: "Roteiro de revisão",
      content:
        "Anotar as dúvidas sobre a proposta e separar os pontos que precisam de aprovação.",
      category: "work",
      pinned: false,
      draft: false,
      dateLabel: "11 dez",
    },
    {
      id: "idea-3",
      title: "Leituras para explorar",
      content: "Guardar livros e artigos para os próximos blocos de leitura.",
      category: "personal",
      pinned: false,
      draft: true,
      dateLabel: "10 dez",
    },
    {
      id: "idea-4",
      title: "Rotina sem pressa",
      content:
        "Testar uma pausa entre reuniões e reservar um horário fixo para ler.",
      category: "personal",
      pinned: false,
      draft: false,
      dateLabel: "9 dez",
    },
  ],
  goals: [
    {
      id: "goal-1",
      title: "Entregar a proposta de arquitetura",
      description: "Avance na revisão do escopo e do cronograma.",
      badgeLabel: "Projeto",
      role: "work",
      current: 2,
      target: 4,
      unitLabel: "etapas",
    },
    {
      id: "goal-2",
      title: "Completar 10 sessões de foco",
      description: "Conte as sessões de 25 minutos concluídas.",
      badgeLabel: "Foco",
      role: "focus",
      current: 6,
      target: 10,
      unitLabel: "sessões",
    },
    {
      id: "goal-3",
      title: "Ler 4 livros no trimestre",
      description: "Registre cada livro finalizado na Biblioteca.",
      badgeLabel: "Leitura",
      role: "personal",
      current: 2,
      target: 4,
      unitLabel: "livros",
    },
  ],
  library: [
    {
      id: "lib-1",
      type: "Documento",
      title: "Proposta de arquitetura",
      subtitle: "Escopo e cronograma do projeto",
      addedLabel: "11 dez",
    },
    {
      id: "lib-2",
      type: "Documento",
      title: "Planilha Q4",
      subtitle: "Referência para o relatório semanal",
      addedLabel: "11 dez",
    },
    {
      id: "lib-3",
      type: "Livro",
      title: "A arte de fazer acontecer",
      subtitle: "David Allen",
      addedLabel: "10 dez",
    },
    {
      id: "lib-4",
      type: "Link",
      title: "Referências de arquitetura",
      subtitle: "Coleção de referências para o projeto",
      addedLabel: "9 dez",
      url: "https://nextjs.org/docs",
    },
  ],
  spaces: [],
  conversations: [
    {
      id: "conv-1",
      title: "Organizar minha tarde",
      dateLabel: "Hoje",
      messages: [
        {
          id: "msg-1",
          sender: "user",
          content: "Como posso encaixar a revisão da planilha antes das 16h?",
          timestamp: "13:10",
        },
        {
          id: "msg-2",
          sender: "assistant",
          content:
            "Você tem um bloco livre às 14:00 para enviar o relatório semanal. Sugiro reservar 15:00 para revisar os indicadores antes de fechar o dia.",
          timestamp: "13:10",
          suggestedTask: {
            title: "Revisar indicadores Q4",
            subtitle: "Bloco sugerido pelo Chat IA",
            category: "work",
            time: "15:00",
            applied: false,
          },
        },
      ],
    },
    {
      id: "conv-2",
      title: "Roteiro da proposta",
      dateLabel: "Ontem",
      messages: [],
    },
    {
      id: "conv-3",
      title: "Lista de leituras",
      dateLabel: "9 dez",
      messages: [],
    },
  ],
};
