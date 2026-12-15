import { newDiagram, studioText, type Diagram } from "@/shared/lib/studio";
import { BOARD_TEMPLATES, DEFAULT_MERMAID_CODE } from "../model/boardConstants";
import type { Point, TemplateDraftItem, TemplateId } from "../model/libraryTypes";

export { BOARD_TEMPLATES };
export type { TemplateDraftItem, TemplateId };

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

    case "cornell":
      return [
        {
          title: "Método Cornell",
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId,
          position: { x, y },
          mark: { kind: "retângulo", tone: "personal" },
          layout: { frame: { w: 660, h: 520 } },
        },
        {
          title: "Tópicos-chave",
          content: "Perguntas centrais e palavras-chave da aula.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 60 },
          mark: { kind: "nota", tone: "focus" },
        },
        {
          title: "Anotações principais",
          content: "Ideias, exemplos e explicações detalhadas.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 280, y: y + 60 },
          mark: { kind: "nota", tone: "personal" },
        },
        {
          title: "Resumo final",
          content: "Síntese do tema em 3 frases com suas próprias palavras.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 290 },
          mark: { kind: "nota", tone: "habit" },
        },
      ];

    case "eisenhower":
      return [
        {
          title: "Matriz de Prioridades",
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId,
          position: { x, y },
          mark: { kind: "retângulo", tone: "urgent" },
          layout: { frame: { w: 500, h: 480 } },
        },
        {
          title: "Fazer agora",
          content: "Urgente e importante.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 58 },
          mark: { kind: "nota", tone: "urgent" },
        },
        {
          title: "Agendar",
          content: "Importante, mas sem urgência imediata.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 266, y: y + 58 },
          mark: { kind: "nota", tone: "work" },
        },
        {
          title: "Delegar",
          content: "Urgente, mas de baixo impacto estratégico.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 268 },
          mark: { kind: "nota", tone: "focus" },
        },
        {
          title: "Eliminar",
          content: "Distrações e tarefas sem valor.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 266, y: y + 268 },
          mark: { kind: "nota", tone: "done" },
        },
      ];

    case "weekly-review":
      return [
        {
          title: "Revisão Semanal",
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId,
          position: { x, y },
          mark: { kind: "retângulo", tone: "habit" },
          layout: { frame: { w: 720, h: 460 } },
        },
        {
          title: "Conquistas",
          content: "O que avançou bem nesta semana?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 58 },
          mark: { kind: "nota", tone: "done" },
        },
        {
          title: "Pendências",
          content: "O que ficou aberto para retomar?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 260, y: y + 58 },
          mark: { kind: "nota", tone: "urgent" },
        },
        {
          title: "Aprendizados",
          content: "O que ajustar no ritmo ou método?",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 484, y: y + 58 },
          mark: { kind: "nota", tone: "personal" },
        },
        {
          title: "Foco da próxima semana",
          content: "Defina 1 a 3 metas principais.",
          sticky: true,
          type: "Documento",
          subtitle: "Nota do quadro",
          boardId,
          position: { x: x + 36, y: y + 258 },
          mark: { kind: "nota", tone: "focus" },
        },
      ];
  }
}
