import { newDiagram, studioText, type BoardMark, type Diagram } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import { DEFAULT_MERMAID_CODE } from "./mermaidParser";
import type { Point } from "./mapGeometry";

export type TemplateId = "brainstorm" | "swot" | "fluxograma" | "estudo" | "projeto";

export interface BoardTemplate {
  id: TemplateId;
  name: string;
  category: string;
  description: string;
  tone: BoardMark["tone"];
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: "brainstorm",
    name: "Brainstorm em 3 etapas",
    category: "Ideação",
    description: "Moldura pronta com notas adesivas para ideias, prioridades, dúvidas e próximos passos.",
    tone: "focus",
  },
  {
    id: "swot",
    name: "Matriz SWOT",
    category: "Estratégia",
    description: "Quatro quadrantes visuais para Forças, Fraquezas, Oportunidades e Ameaças.",
    tone: "work",
  },
  {
    id: "fluxograma",
    name: "Fluxograma de processo",
    category: "Diagrama",
    description: "Diagrama Mermaid editável pronto para mapear decisões e etapas de um fluxo.",
    tone: "habit",
  },
  {
    id: "estudo",
    name: "Mapa de estudo",
    category: "Aprendizado",
    description: "Mapa mental em cartões com tema central, conceitos-chave, exemplos e revisão.",
    tone: "personal",
  },
  {
    id: "projeto",
    name: "Quadro de projeto (3 colunas)",
    category: "Execução",
    description: "Moldura com colunas A fazer, Em andamento e Concluído usando notas na grade.",
    tone: "work",
  },
];

export type TemplateDraftItem = Omit<LibraryItem, "id" | "addedLabel">;

export function buildTemplateItems(
  templateId: TemplateId,
  boardId: string,
  origin: Point,
): TemplateDraftItem[] {
  const x = Math.round(origin.x);
  const y = Math.round(origin.y);

  switch (templateId) {
    case "brainstorm":
      return [
        {
          title: "Brainstorm",
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId,
          position: { x, y },
          mark: { kind: "retângulo", tone: "focus" },
          layout: { frame: { w: 680, h: 480 } },
        },
        {
          title: "Ideias iniciais",
          content: "Liste todas as possibilidades sem filtrar.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 58 },
          mark: { kind: "nota", tone: "focus" },
        },
        {
          title: "Dúvidas abertas",
          content: "O que precisamos validar antes de decidir?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 246, y: y + 58 },
          mark: { kind: "nota", tone: "personal" },
        },
        {
          title: "Prioridade",
          content: "Escolha 1 ideia para testar esta semana.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 456, y: y + 58 },
          mark: { kind: "nota", tone: "work" },
        },
        {
          title: "Próximos passos",
          content: "Defina a primeira ação de 25 minutos.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 268 },
          mark: { kind: "nota", tone: "habit" },
        },
      ];

    case "swot":
      return [
        {
          title: "Matriz SWOT",
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId,
          position: { x, y },
          mark: { kind: "retângulo", tone: "work" },
          layout: { frame: { w: 480, h: 480 } },
        },
        {
          title: "Forças",
          content: "O que funciona muito bem hoje?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 58 },
          mark: { kind: "nota", tone: "habit" },
        },
        {
          title: "Fraquezas",
          content: "Onde perdemos tempo ou clareza?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 248, y: y + 58 },
          mark: { kind: "nota", tone: "urgent" },
        },
        {
          title: "Oportunidades",
          content: "Que mudanças podemos aproveitar?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 268 },
          mark: { kind: "nota", tone: "work" },
        },
        {
          title: "Ameaças",
          content: "Quais riscos exigem plano B?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 248, y: y + 268 },
          mark: { kind: "nota", tone: "focus" },
        },
      ];

    case "fluxograma":
      return [
        {
          title: "Fluxograma de processo",
          type: "Documento",
          subtitle: "Diagrama Mermaid",
          content: DEFAULT_MERMAID_CODE,
          studio: { kind: "mermaid", code: DEFAULT_MERMAID_CODE },
          boardId,
          position: { x, y },
        },
      ];

    case "estudo": {
      const data: Diagram = newDiagram();
      data.cards = true;
      const root = data.nodes[0];
      root.title = "Tema de estudo";
      const branches = [
        ["Conceitos-chave", "marrom", 340, -100, "Definições essenciais"],
        ["Exemplos", "azul", 340, 0, "Casos práticos"],
        ["Perguntas", "vermelho", 340, 100, "O que revisar depois"],
      ] as const;
      for (const [title, color, dx, dy, text] of branches) {
        const id = crypto.randomUUID();
        data.nodes.push({ id, title, text, color, x: root.x + dx, y: root.y + dy });
        data.edges.push({ id: crypto.randomUUID(), from: root.id, to: id, label: "" });
      }
      return [
        {
          title: "Mapa de estudo",
          studio: data,
          content: studioText(data),
          type: "Documento",
          subtitle: "Mapa mental",
          boardId,
          position: { x, y },
        },
      ];
    }

    case "projeto":
      return [
        {
          title: "Quadro de projeto",
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId,
          position: { x, y },
          mark: { kind: "retângulo", tone: "work" },
          layout: { frame: { w: 720, h: 420 } },
        },
        {
          title: "A fazer",
          content: "• Definir escopo\n• Reunir referências",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 60 },
          mark: { kind: "nota", tone: "personal" },
        },
        {
          title: "Em andamento",
          content: "• Rascunho principal",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 260, y: y + 60 },
          mark: { kind: "nota", tone: "focus" },
        },
        {
          title: "Concluído",
          content: "• Briefing aprovado",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 484, y: y + 60 },
          mark: { kind: "nota", tone: "done" },
        },
      ];
  }
}
