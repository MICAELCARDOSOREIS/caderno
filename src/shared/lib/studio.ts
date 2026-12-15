import { z } from "zod";
const id = z.string().min(1);
const color = z.enum(["marrom","azul","vermelho"]);
export const boardLayoutSchema = z.object({
  group: z.string().optional(),
  locked: z.boolean().optional(),
  frame: z.object({ w: z.number().positive(), h: z.number().positive() }).optional(),
  grid: z.enum(["dots", "lines", "none"]).optional(),
  snap: z.boolean().optional(),
  mini: z.boolean().optional(),
  votes: z.number().int().min(0).max(99).optional(),
});
export type BoardLayout = z.infer<typeof boardLayoutSchema>;
export const boardMarkSchema = z.object({
  kind: z.enum(["nota", "texto", "retângulo", "elipse", "losango", "seta"]),
  tone: z.enum(["work", "focus", "personal", "habit", "urgent", "done"]),
});
export type BoardMark = z.infer<typeof boardMarkSchema>;
const node = z.object({
  id,
  title: z.string(),
  text: z.string(),
  x: z.number(),
  y: z.number(),
  color,
  collapsed: z.boolean().optional(),
  bodyOffset: z.object({ x: z.number(), y: z.number() }).optional(),
});
const edge = z.object({ id, from: id, to: id, label: z.string() });
export const graphLink = z.object({ from: id, to: id });
export const diagramSchema = z.object({
  kind: z.literal("map"),
  cards: z.boolean().optional(),
  nodes: z.array(node).min(1),
  edges: z.array(edge),
});
const block = z.object({
  id,
  type: z.enum(["texto", "título", "tabela", "imagem", "tarefa"]),
  text: z.string(),
  done: z.boolean().optional(),
  image: z.string().regex(/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i).optional(),
  cells: z.array(z.array(z.string()).min(1)).min(1).optional(),
});
export const pageSchema = z.object({
  kind: z.literal("page"),
  icon: z.enum(["Livro", "Estrela", "Pasta", "Caderno"]),
  cover: z.enum(["Papel", "Linhas", "Grade", "Grafite"]),
  columns: z.boolean(),
  blocks: z.array(block),
});
export const mermaidSchema = z.object({
  kind: z.literal("mermaid"),
  code: z.string().max(12000),
});
export const strokeSchema = z.object({
  id,
  tool: z.enum(["pen", "highlighter"]),
  tone: z.enum(["work", "focus", "personal", "habit", "urgent", "done"]),
  width: z.number().min(1).max(32),
  points: z.array(z.tuple([z.number(), z.number()])).min(2).max(2000),
});
export const sketchSchema = z.object({
  kind: z.literal("sketch"),
  w: z.number().positive(),
  h: z.number().positive(),
  strokes: z.array(strokeSchema).min(1).max(500),
});
const roleTone = z.enum(["work", "focus", "personal", "habit", "urgent", "done"]);
export const tableSchema = z.object({
  kind: z.literal("table"),
  columns: z.array(z.string()).min(1).max(12),
  rows: z.array(z.array(z.string())).max(100),
});
export const kanbanCardSchema = z.object({
  id,
  title: z.string(),
  note: z.string().optional(),
  tone: roleTone.optional(),
});
export const kanbanColumnSchema = z.object({
  id,
  title: z.string(),
  tone: roleTone.optional(),
  cards: z.array(kanbanCardSchema).max(100),
});
export const kanbanSchema = z.object({
  kind: z.literal("kanban"),
  columns: z.array(kanbanColumnSchema).min(1).max(8),
});
export const timelineMilestoneSchema = z.object({
  id,
  title: z.string(),
  period: z.string(),
  status: z.enum(["planejado", "andamento", "concluido"]),
  tone: roleTone.optional(),
});
export const timelineSchema = z.object({
  kind: z.literal("timeline"),
  milestones: z.array(timelineMilestoneSchema).max(40),
});
export const studioSchema = z.union([
  diagramSchema,
  pageSchema,
  mermaidSchema,
  sketchSchema,
  tableSchema,
  kanbanSchema,
  timelineSchema,
]);
export type Diagram = z.infer<typeof diagramSchema>;
export type Sheet = z.infer<typeof pageSchema>;
export type MermaidDiagram = z.infer<typeof mermaidSchema>;
export type InkStroke = z.infer<typeof strokeSchema>;
export type Sketch = z.infer<typeof sketchSchema>;
export type BoardTableData = z.infer<typeof tableSchema>;
export type KanbanCard = z.infer<typeof kanbanCardSchema>;
export type KanbanColumn = z.infer<typeof kanbanColumnSchema>;
export type BoardKanbanData = z.infer<typeof kanbanSchema>;
export type TimelineMilestone = z.infer<typeof timelineMilestoneSchema>;
export type BoardTimelineData = z.infer<typeof timelineSchema>;
export type StudioData = z.infer<typeof studioSchema>;
export type Concept = Diagram["nodes"][number];
export type Block = Sheet["blocks"][number];
export function newBoardTable(
  columns: string[] = ["Item", "Responsável", "Status"],
  rows: string[][] = [
    ["Definir escopo", "Você", "Em andamento"],
    ["Revisar referências", "Você", "Pendente"],
  ],
): BoardTableData {
  return { kind: "table", columns, rows };
}
export function newBoardKanban(initialCards?: KanbanCard[]): BoardKanbanData {
  const todoCards: KanbanCard[] =
    initialCards && initialCards.length
      ? initialCards
      : [
          { id: crypto.randomUUID(), title: "Mapear prioridades", tone: "personal" },
          { id: crypto.randomUUID(), title: "Separar referências", tone: "work" },
        ];
  return {
    kind: "kanban",
    columns: [
      { id: crypto.randomUUID(), title: "A fazer", tone: "personal", cards: todoCards },
      {
        id: crypto.randomUUID(),
        title: "Em andamento",
        tone: "focus",
        cards: [{ id: crypto.randomUUID(), title: "Bloco de foco principal", tone: "focus" }],
      },
      {
        id: crypto.randomUUID(),
        title: "Concluído",
        tone: "done",
        cards: [],
      },
    ],
  };
}
export function newBoardTimeline(): BoardTimelineData {
  return {
    kind: "timeline",
    milestones: [
      { id: crypto.randomUUID(), period: "Semana 1", title: "Pesquisa e estrutura", status: "concluido", tone: "done" },
      { id: crypto.randomUUID(), period: "Semana 2", title: "Construção principal", status: "andamento", tone: "focus" },
      { id: crypto.randomUUID(), period: "Semana 3", title: "Revisão e entrega", status: "planejado", tone: "work" },
    ],
  };
}
export function newDiagram(branches: { title: string; items: string[]; relation?: string; reverse?: string }[] = [{ title: "Tema", items: [] }]) {
  const nodes: Concept[] = branches.map((b, i) => ({
    id: crypto.randomUUID(),
    title: b.title,
    text: b.items.join("\n"),
    x: 140 + i * 310,
    y: 100,
    color: i && i === branches.length - 1 ? "vermelho" : i < Math.ceil((branches.length - 1) / 2) ? "marrom" : "azul",
  }));
  const edges: Diagram["edges"] = [];
  branches.slice(0, -1).forEach((b, i) => {
    const from = nodes[i].id, to = nodes[i + 1].id;
    if (b.relation || !b.reverse) edges.push({ id: crypto.randomUUID(), from, to, label: b.relation || "" });
    if (b.reverse) edges.push({ id: crypto.randomUUID(), from: to, to: from, label: b.reverse });
  });
  return { kind: "map" as const, nodes, edges };
}
export function studioText(data: StudioData) {
  if (data.kind === "page") {
    return data.blocks
      .map(b => {
        if (b.type === "tabela") return b.cells?.map(row => row.join(" | ")).join("\n");
        return (b.type === "título" ? "## " : b.type === "tarefa" ? (b.done ? "- [x] " : "- [ ] ") : "") + b.text;
      })
      .join("\n\n");
  }
  if (data.kind === "mermaid") return data.code;
  if (data.kind === "sketch") return `Desenho (${data.strokes.length} traço${data.strokes.length === 1 ? "" : "s"})`;
  if (data.kind === "table") {
    return [data.columns.join(" | "), ...data.rows.map(r => r.join(" | "))].join("\n");
  }
  if (data.kind === "kanban") {
    return data.columns
      .map(c => `## ${c.title}\n` + c.cards.map(card => `- ${card.title}`).join("\n"))
      .join("\n\n");
  }
  if (data.kind === "timeline") {
    return data.milestones.map(m => `${m.period}: ${m.title} (${m.status})`).join("\n");
  }
  const labels = new Map(data.nodes.map(n => [n.id, n.title]));
  return [
    ...data.nodes.map(n => "## " + n.title + "\n" + n.text),
    ...data.edges.map(e => labels.get(e.from) + " → " + labels.get(e.to) + " · " + e.label),
  ].join("\n\n");
}
