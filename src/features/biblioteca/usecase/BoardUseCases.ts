import { newDiagram, studioText, type Diagram } from "@/shared/lib/studio";
import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { LibraryItem, ReviewCard } from "@/shared/types/domain";
import type { ILibraryDataSource } from "../model/ILibraryDataSource";
import type {
  AiConfigPayload,
  BoardAiAction,
  BoardAiExternalRequest,
  BoardAiResult,
  BoardAlignment,
  BoardDistributeAxis,
  BoardHistoryState,
  BoardObject,
  Box,
  FrameProgress,
  Point,
  TemplateDraftItem,
  TemplateId,
} from "../model/libraryTypes";
import {
  boardHistoryStorageKey,
  readBoardHistory,
  removeBoardHistory,
  writeBoardHistory,
} from "./boardHistoryStorage";
import {
  alignObjects,
  arrange,
  containsBox,
  distributeObjects,
  isBoardFrame,
  isKanbanItem,
  isMapItem,
  isMermaidItem,
  isTableItem,
  isTimelineItem,
} from "./boardLayout";
import { buildTemplateItems } from "./boardTemplates";

export interface IBoardUseCases {
  getAiConfig(signal?: AbortSignal): Promise<AiConfigPayload | null>;
  buildLocalAiResult(
    action: BoardAiAction,
    prompt: string,
    selected: LibraryItem[],
    boardTitle: string,
  ): BoardAiResult;
  buildExternalAiInstruction(
    action: BoardAiAction,
    prompt: string,
    selectedItems: LibraryItem[],
    boardTitle: string,
  ): string;
  runExternalAi(
    action: BoardAiAction,
    prompt: string,
    selectedItems: LibraryItem[],
    boardTitle: string,
    request: BoardAiExternalRequest,
  ): Promise<{ result: BoardAiResult; usedFallback: boolean }>;
  buildTemplateDrafts(templateId: TemplateId, boardId: string, origin: Point): TemplateDraftItem[];
  buildDuplicateDrafts(
    selectedObjects: BoardObject[],
    boardId: string,
  ): Omit<LibraryItem, "id" | "addedLabel">[];
  buildArrangeUpdates(boardObjects: BoardObject[]): Array<{ id: string; position: Point }>;
  buildClusterDrafts(
    groups: { title: string; itemIds: string[] }[],
    boardId: string,
    spot: Point,
    items: LibraryItem[],
  ): {
    frames: Array<{
      draft: Omit<LibraryItem, "id" | "addedLabel">;
      members: Array<{ itemId: string; position: Point; groupId: string }>;
    }>;
  };
  buildAiMindmapDraft(
    title: string,
    branches: { title: string; items: string[] }[],
    boardId: string,
    spot: Point,
  ): Omit<LibraryItem, "id" | "addedLabel">;
  buildAiMermaidDraft(
    title: string,
    code: string,
    boardId: string,
    spot: Point,
  ): Omit<LibraryItem, "id" | "addedLabel">;
  buildAiSummaryDraft(
    title: string,
    content: string,
    boardId: string,
    spot: Point,
  ): Omit<LibraryItem, "id" | "addedLabel">;
  computeFreeSpotForMap(boxes: Box[], mapHeaderHeight: number): Point;
  buildAlignUpdates(
    objects: BoardObject[],
    alignment: BoardAlignment,
  ): Array<{ id: string; position: Point }>;
  buildDistributeUpdates(
    objects: BoardObject[],
    axis: BoardDistributeAxis,
  ): Array<{ id: string; position: Point }>;
  computeItemProgress(item: LibraryItem): FrameProgress;
  computeFrameProgress(objects: BoardObject[], frameBox: Box): FrameProgress;
  exportBoardToMarkdown(
    documentItem: LibraryItem,
    objects: BoardObject[],
    frameId?: string,
  ): string;
  parseMarkdownToDrafts(
    markdown: string,
    boardId: string,
    origin: Point,
  ): Omit<LibraryItem, "id" | "addedLabel">[];
  buildFlashcardsFromFrame(
    objects: BoardObject[],
    frameId: string,
    todayIso: string,
  ): ReviewCard[];
  boardHistoryStorageKey(email: string, boardId: string): string;
  readBoardHistory(
    storage: Pick<Storage, "getItem">,
    key: string,
    boardId: string,
  ): { history: BoardHistoryState; message: string };
  writeBoardHistory(
    storage: Pick<Storage, "setItem">,
    key: string,
    boardId: string,
    history: BoardHistoryState,
  ): string;
  removeBoardHistory(storage: Pick<Storage, "removeItem">, key: string): boolean;
}

function parseAiTextToResult(
  action: BoardAiAction,
  text: string,
  fallback: BoardAiResult,
): BoardAiResult {
  if (action === "mermaid") {
    const fence = text.match(/```(?:mermaid)?\s*([\s\S]*?)```/i);
    const code = (fence ? fence[1] : text).trim();
    if (code) return { kind: "mermaid", title: "Fluxograma IA", code };
    return fallback;
  }
  if (action === "mindmap") {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*#\d.\s]+/, "").trim())
      .filter(Boolean);
    if (lines.length >= 2) {
      return {
        kind: "mindmap",
        title: lines[0].slice(0, 48),
        branches: lines.slice(0, 6).map((line) => ({ title: line.slice(0, 36), items: [] })),
      };
    }
    return fallback;
  }
  if (action === "summary") {
    return { kind: "summary", title: "Resumo IA", content: text.trim() };
  }
  return fallback;
}

export class BoardUseCases implements IBoardUseCases {
  constructor(private readonly dataSource: ILibraryDataSource) {}

  async getAiConfig(signal?: AbortSignal): Promise<AiConfigPayload | null> {
    return this.dataSource.getAiConfig(signal);
  }

  buildLocalAiResult(
    action: BoardAiAction,
    prompt: string,
    selected: LibraryItem[],
    boardTitle: string,
  ): BoardAiResult {
    const topic = prompt.trim() || boardTitle || "Tema principal";

    if (action === "mindmap") {
      const parts = topic
        .split(/[,;\n]+/)
        .map((p) => p.trim())
        .filter(Boolean);
      const rootTitle = parts[0] || "Tema";
      const extras =
        parts.length > 1
          ? parts.slice(1, 5).map((p) => ({ title: p.slice(0, 36), items: [] }))
          : [
              { title: "Contexto", items: ["Objetivo central", "Restrições"] },
              { title: "Ideias-chave", items: ["Hipóteses", "Referências"] },
              { title: "Próximos passos", items: ["Ação imediata", "Revisão"] },
            ];
      return {
        kind: "mindmap",
        title: rootTitle.slice(0, 48),
        branches: [{ title: rootTitle.slice(0, 36), items: [] }, ...extras],
      };
    }

    if (action === "mermaid") {
      const clean = topic.replace(/[\[\]\{\}\(\)]/g, "").slice(0, 28) || "Início";
      return {
        kind: "mermaid",
        title: `Fluxo · ${clean}`,
        code: `flowchart LR\n  A[${clean}] --> B{Validar escopo}\n  B -->|Aprovado| C(Executar)\n  B -->|Ajustar| D[Refinar]\n  C --> E((Concluir))`,
      };
    }

    if (action === "summary") {
      const lines = selected.map(
        (i) =>
          `• ${i.title}${i.content ? ` — ${i.content.replace(/\s+/g, " ").slice(0, 90)}` : ""}`,
      );
      return {
        kind: "summary",
        title: `Resumo (${selected.length} ${selected.length === 1 ? "item" : "itens"})`,
        content: lines.join("\n"),
      };
    }

    const toneLabels: Record<string, string> = {
      focus: "Prioridade e Foco",
      work: "Trabalho e Execução",
      personal: "Pessoal e Ideias",
      habit: "Constância e Estudos",
      urgent: "Urgente",
      done: "Referências",
    };
    const buckets = new Map<string, string[]>();
    for (const item of selected) {
      const key = item.mark?.tone ? (toneLabels[item.mark.tone] ?? "Geral") : item.type;
      const list = buckets.get(key) ?? [];
      list.push(item.id);
      buckets.set(key, list);
    }
    return {
      kind: "cluster",
      groups: [...buckets.entries()].map(([title, itemIds]) => ({ title, itemIds })),
    };
  }

  buildExternalAiInstruction(
    action: BoardAiAction,
    prompt: string,
    selectedItems: LibraryItem[],
    boardTitle: string,
  ): string {
    const contextText = selectedItems
      .map((i) => `- ${i.title}${i.content ? `: ${i.content.slice(0, 200)}` : ""}`)
      .join("\n");
    if (action === "mindmap") {
      return `Gere um mapa mental conciso em lista simples (primeira linha: tema central; demais 3 a 5 linhas: ramos principais) sobre: ${prompt || boardTitle}`;
    }
    if (action === "mermaid") {
      return `Gere apenas o código Mermaid (flowchart LR) claro e válido sobre: ${prompt || boardTitle}`;
    }
    return `Resuma em tópicos objetivos os seguintes itens da grade:\n${contextText}`;
  }

  async runExternalAi(
    action: BoardAiAction,
    prompt: string,
    selectedItems: LibraryItem[],
    boardTitle: string,
    request: BoardAiExternalRequest,
  ): Promise<{ result: BoardAiResult; usedFallback: boolean }> {
    const localFallback = this.buildLocalAiResult(action, prompt, selectedItems, boardTitle);
    try {
      const data = await this.dataSource.askAi(
        [{ role: "user", content: request.instruction }],
        { model: request.model },
      );
      if (!data.content?.trim()) {
        throw new DataSourceError("Resposta vazia da IA.");
      }
      return {
        result: parseAiTextToResult(action, data.content, localFallback),
        usedFallback: false,
      };
    } catch {
      return { result: localFallback, usedFallback: true };
    }
  }

  buildTemplateDrafts(
    templateId: TemplateId,
    boardId: string,
    origin: Point,
  ): TemplateDraftItem[] {
    return buildTemplateItems(templateId, boardId, origin);
  }

  buildDuplicateDrafts(
    selectedObjects: BoardObject[],
    boardId: string,
  ): Omit<LibraryItem, "id" | "addedLabel">[] {
    const groupRemap = new Map<string, string>();
    return selectedObjects.map(({ item, origin }) => {
      const clonedLayout = item.layout ? { ...item.layout } : undefined;
      if (clonedLayout) {
        delete clonedLayout.grid;
        delete clonedLayout.snap;
        delete clonedLayout.mini;
        delete clonedLayout.locked;
        if (clonedLayout.frame) clonedLayout.frame = { ...clonedLayout.frame };
        if (clonedLayout.group) {
          const mapped = groupRemap.get(clonedLayout.group) ?? crypto.randomUUID();
          groupRemap.set(clonedLayout.group, mapped);
          clonedLayout.group = mapped;
        }
      }
      const clonedStudio = item.studio
        ? item.studio.kind === "map"
          ? {
              ...item.studio,
              nodes: item.studio.nodes.map((n) => ({
                ...n,
                bodyOffset: n.bodyOffset ? { ...n.bodyOffset } : undefined,
              })),
              edges: item.studio.edges.map((e) => ({ ...e })),
            }
          : item.studio.kind === "page"
            ? {
                ...item.studio,
                blocks: item.studio.blocks.map((b) => ({
                  ...b,
                  id: crypto.randomUUID(),
                  cells: b.cells?.map((row) => [...row]),
                })),
              }
            : item.studio.kind === "sketch"
              ? {
                  ...item.studio,
                  strokes: item.studio.strokes.map((st) => ({
                    ...st,
                    id: crypto.randomUUID(),
                    points: st.points.map((pt) => [pt[0], pt[1]] as [number, number]),
                  })),
                }
              : item.studio.kind === "table"
                ? {
                    ...item.studio,
                    columns: [...item.studio.columns],
                    rows: item.studio.rows.map((r) => [...r]),
                  }
                : item.studio.kind === "kanban"
                  ? {
                      ...item.studio,
                      columns: item.studio.columns.map((c) => ({
                        ...c,
                        id: crypto.randomUUID(),
                        cards: c.cards.map((card) => ({ ...card, id: crypto.randomUUID() })),
                      })),
                    }
                  : item.studio.kind === "timeline"
                    ? {
                        ...item.studio,
                        milestones: item.studio.milestones.map((m) => ({
                          ...m,
                          id: crypto.randomUUID(),
                        })),
                      }
                    : { ...item.studio }
        : undefined;

      const { id: _ignoredId, addedLabel: _ignoredLabel, ...rest } = item;
      void _ignoredId;
      void _ignoredLabel;

      return {
        ...rest,
        boardId,
        position: { x: Math.round(origin.x + 28), y: Math.round(origin.y + 28) },
        layout: clonedLayout && Object.keys(clonedLayout).length ? clonedLayout : undefined,
        mark: item.mark ? { ...item.mark } : undefined,
        studio: clonedStudio,
      };
    });
  }

  buildArrangeUpdates(boardObjects: BoardObject[]): Array<{ id: string; position: Point }> {
    if (!boardObjects.length) return [];
    const nextPositions = arrange(boardObjects);
    const updates: Array<{ id: string; position: Point }> = [];
    for (const [id, point] of nextPositions) {
      updates.push({
        id,
        position: { x: Math.round(point.x), y: Math.round(point.y) },
      });
    }
    return updates;
  }

  buildClusterDrafts(
    groups: { title: string; itemIds: string[] }[],
    boardId: string,
    spot: Point,
    items: LibraryItem[],
  ) {
    let cursorX = Math.round(spot.x);
    const baseY = Math.round(spot.y);
    const frames: Array<{
      draft: Omit<LibraryItem, "id" | "addedLabel">;
      members: Array<{ itemId: string; position: Point; groupId: string }>;
    }> = [];

    for (const group of groups) {
      const groupId = crypto.randomUUID();
      const cols = Math.max(1, Math.min(2, group.itemIds.length));
      const rows = Math.ceil(group.itemIds.length / cols);
      const frameW = Math.max(280, cols * 212 + 48);
      const frameH = Math.max(260, rows * 212 + 76);
      const members: Array<{ itemId: string; position: Point; groupId: string }> = [];

      group.itemIds.forEach((itemId, idx) => {
        const item = items.find((i) => i.id === itemId);
        if (!item || item.layout?.locked || isBoardFrame(item)) return;
        members.push({
          itemId,
          position: {
            x: cursorX + 24 + (idx % cols) * 212,
            y: baseY + 52 + Math.floor(idx / cols) * 212,
          },
          groupId,
        });
      });

      frames.push({
        draft: {
          title: group.title,
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId,
          position: { x: cursorX, y: baseY },
          mark: { kind: "retângulo", tone: "work" },
          layout: { frame: { w: frameW, h: frameH } },
        },
        members,
      });
      cursorX += frameW + 40;
    }

    return { frames };
  }

  buildAiMindmapDraft(
    title: string,
    branches: { title: string; items: string[] }[],
    boardId: string,
    spot: Point,
  ): Omit<LibraryItem, "id" | "addedLabel"> {
    const data: Diagram = newDiagram(branches);
    data.cards = true;
    return {
      title: title || "Mapa IA",
      studio: data,
      content: studioText(data),
      type: "Documento",
      subtitle: "Mapa mental",
      boardId,
      position: spot,
    };
  }

  buildAiMermaidDraft(
    title: string,
    code: string,
    boardId: string,
    spot: Point,
  ): Omit<LibraryItem, "id" | "addedLabel"> {
    return {
      title: title || "Fluxograma IA",
      studio: { kind: "mermaid", code },
      content: code,
      type: "Documento",
      subtitle: "Diagrama Mermaid",
      boardId,
      position: spot,
    };
  }

  buildAiSummaryDraft(
    title: string,
    content: string,
    boardId: string,
    spot: Point,
  ): Omit<LibraryItem, "id" | "addedLabel"> {
    return {
      title: title || "Resumo IA",
      content,
      sticky: true,
      mark: { kind: "nota", tone: "focus" },
      type: "Documento",
      subtitle: "Nota do quadro",
      boardId,
      position: spot,
    };
  }

  computeFreeSpotForMap(boxes: Box[], mapHeaderHeight: number): Point {
    if (!boxes.length) return { x: 140, y: 120 };
    const minX = Math.min(...boxes.map((b) => b.x));
    const maxY = Math.max(...boxes.map((b) => b.y + b.h));
    return { x: Math.round(minX), y: Math.round(maxY + mapHeaderHeight + 56) };
  }

  buildAlignUpdates(
    objects: BoardObject[],
    alignment: BoardAlignment,
  ): Array<{ id: string; position: Point }> {
    return alignObjects(objects, alignment);
  }

  buildDistributeUpdates(
    objects: BoardObject[],
    axis: BoardDistributeAxis,
  ): Array<{ id: string; position: Point }> {
    return distributeObjects(objects, axis);
  }

  computeItemProgress(item: LibraryItem): FrameProgress {
    if (item.studio?.kind === "page") {
      const tasks = item.studio.blocks.filter((b) => b.type === "tarefa");
      return {
        done: tasks.filter((b) => b.done).length,
        total: tasks.length,
      };
    }
    if (isKanbanItem(item)) {
      const cols = item.studio.columns;
      const doneColIds = new Set(
        cols
          .filter((c, index) => /conclu|feito|done/i.test(c.title) || index === cols.length - 1)
          .map((c) => c.id),
      );
      const total = cols.reduce((sum, col) => sum + col.cards.length, 0);
      const done = cols
        .filter((col) => doneColIds.has(col.id))
        .reduce((sum, col) => sum + col.cards.length, 0);
      return { done, total };
    }
    if (isTimelineItem(item)) {
      const milestones = item.studio.milestones;
      return {
        done: milestones.filter((m) => m.status === "concluido").length,
        total: milestones.length,
      };
    }
    return { done: 0, total: 0 };
  }

  computeFrameProgress(objects: BoardObject[], frameBox: Box): FrameProgress {
    let done = 0;
    let total = 0;
    for (const obj of objects) {
      if (isBoardFrame(obj.item)) continue;
      if (!containsBox(frameBox, obj.box)) continue;
      const progress = this.computeItemProgress(obj.item);
      done += progress.done;
      total += progress.total;
    }
    return { done, total };
  }

  exportBoardToMarkdown(
    documentItem: LibraryItem,
    objects: BoardObject[],
    frameId?: string,
  ): string {
    const frames = objects.filter((o) => isBoardFrame(o.item));
    const nonFrames = objects.filter((o) => !isBoardFrame(o.item));

    const formatObject = (item: LibraryItem): string[] => {
      const title = item.title?.trim() || "Sem título";
      const linesOut = [`### ${title}`];
      if (isTableItem(item)) {
        const header = `| ${item.studio.columns.join(" | ")} |`;
        const sep = `| ${item.studio.columns.map(() => "---").join(" | ")} |`;
        const rows = item.studio.rows.map((r) => `| ${r.join(" | ")} |`);
        linesOut.push(header, sep, ...rows);
      } else if (isKanbanItem(item)) {
        for (const col of item.studio.columns) {
          linesOut.push(`- **${col.title}**`);
          for (const card of col.cards) {
            linesOut.push(`  - ${card.title}${card.note ? `: ${card.note}` : ""}`);
          }
        }
      } else if (isTimelineItem(item)) {
        for (const m of item.studio.milestones) {
          linesOut.push(
            `- [${m.status === "concluido" ? "x" : " "}] **${m.period}** — ${m.title}`,
          );
        }
      } else if (isMermaidItem(item)) {
        linesOut.push("```mermaid", item.studio.code, "```");
      } else if (isMapItem(item)) {
        for (const node of item.studio.nodes) {
          linesOut.push(`- **${node.title || "Conceito"}**${node.text ? `: ${node.text}` : ""}`);
        }
      } else if (item.content?.trim()) {
        linesOut.push(item.content.trim());
      }
      return linesOut;
    };

    if (frameId) {
      const targetFrame = frames.find((f) => f.item.id === frameId);
      if (!targetFrame) return `# ${documentItem.title || "Quadro"}\n`;
      const members = nonFrames.filter((o) => containsBox(targetFrame.box, o.box));
      const parts = [`# ${targetFrame.item.title || "Moldura"}`];
      for (const m of members) {
        parts.push("", ...formatObject(m.item));
      }
      return parts.join("\n") + "\n";
    }

    const parts = [`# ${documentItem.title || "Quadro"}`];
    const assigned = new Set<string>();
    for (const frame of frames) {
      const members = nonFrames.filter((o) => containsBox(frame.box, o.box));
      parts.push("", `## ${frame.item.title || "Moldura"}`);
      for (const m of members) {
        assigned.add(m.item.id);
        parts.push("", ...formatObject(m.item));
      }
    }
    const loose = nonFrames.filter((o) => !assigned.has(o.item.id));
    if (loose.length > 0) {
      if (frames.length > 0) parts.push("", "## Materiais avulsos");
      for (const o of loose) {
        parts.push("", ...formatObject(o.item));
      }
    }
    return parts.join("\n") + "\n";
  }

  parseMarkdownToDrafts(
    markdown: string,
    boardId: string,
    origin: Point,
  ): Omit<LibraryItem, "id" | "addedLabel">[] {
    const lines = markdown.replace(/\r\n/g, "\n").split("\n");
    let frameTitle = "Importado de Markdown";
    const sections: Array<{ title: string; body: string[] }> = [];
    let current: { title: string; body: string[] } | null = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith("# ") && frameTitle === "Importado de Markdown") {
        frameTitle = line.slice(2).trim() || frameTitle;
        continue;
      }
      if (/^#{2,3}\s+/.test(line)) {
        if (current) sections.push(current);
        current = { title: line.replace(/^#{2,3}\s+/, "").trim() || "Seção", body: [] };
        continue;
      }
      if (/^[-*]\s+/.test(line) && !current && sections.length < 24) {
        const clean = line.replace(/^[-*]\s+/, "").trim();
        sections.push({ title: clean.slice(0, 60), body: clean.length > 60 ? [clean] : [] });
        continue;
      }
      if (!current) current = { title: "Anotações", body: [] };
      current.body.push(line.replace(/^[-*]\s+/, "• "));
    }
    if (current && (current.body.length > 0 || current.title !== "Anotações")) {
      sections.push(current);
    }

    const items = sections.slice(0, 24);
    const cols = Math.min(3, Math.max(1, items.length));
    const rows = Math.max(1, Math.ceil(items.length / cols));
    const frameW = Math.max(520, cols * 232 + 48);
    const frameH = Math.max(360, rows * 196 + 88);
    const tones = ["work", "personal", "focus", "habit"] as const;

    const frameDraft: Omit<LibraryItem, "id" | "addedLabel"> = {
      title: frameTitle,
      type: "Documento",
      subtitle: "Moldura",
      content: "",
      sticky: true,
      boardId,
      position: { x: Math.round(origin.x), y: Math.round(origin.y) },
      mark: { kind: "retângulo", tone: "work" },
      layout: { frame: { w: frameW, h: frameH } },
    };

    const noteDrafts: Omit<LibraryItem, "id" | "addedLabel">[] = items.map((sec, index) => ({
      title: sec.title.slice(0, 120),
      content: sec.body.join("\n").slice(0, 2000),
      sticky: true,
      type: "Documento",
      subtitle: "Nota do quadro",
      boardId,
      position: {
        x: Math.round(origin.x + 36 + (index % cols) * 232),
        y: Math.round(origin.y + 58 + Math.floor(index / cols) * 196),
      },
      mark: { kind: "nota", tone: tones[index % tones.length] },
    }));

    return [frameDraft, ...noteDrafts];
  }

  buildFlashcardsFromFrame(
    objects: BoardObject[],
    frameId: string,
    todayIso: string,
  ): ReviewCard[] {
    const frame = objects.find((o) => isBoardFrame(o.item) && o.item.id === frameId);
    if (!frame) return [];
    const members = objects.filter((o) => !isBoardFrame(o.item) && containsBox(frame.box, o.box));
    const seen = new Set<string>();
    const cards: ReviewCard[] = [];

    const pushCard = (question: string, answer: string) => {
      const q = question.trim();
      const a = answer.trim();
      if (!q || !a) return;
      const key = `${q.toLowerCase()}::${a.toLowerCase()}`;
      if (seen.has(key) || cards.length >= 30) return;
      seen.add(key);
      cards.push({ id: crypto.randomUUID(), question: q, answer: a, due: todayIso, step: 0 });
    };

    for (const { item } of members) {
      if (isMapItem(item)) {
        for (const node of item.studio.nodes) {
          pushCard(node.title || "Conceito", node.text || item.title || "Conceito do mapa");
        }
        continue;
      }
      if (isTableItem(item)) {
        for (const row of item.studio.rows) {
          if (row.length >= 2) {
            pushCard(row[0], row.slice(1).filter(Boolean).join(" · "));
          }
        }
        continue;
      }
      const title =
        item.title && item.title !== "Sem título" ? item.title : item.subtitle || "Estudo";
      const content = item.content?.trim() || "";
      if (content) {
        pushCard(title, content);
      } else if (title !== "Estudo") {
        pushCard(`O que é "${title}"?`, `Item da moldura ${frame.item.title || "Quadro"}`);
      }
    }

    return cards;
  }

  boardHistoryStorageKey(email: string, boardId: string): string {
    return boardHistoryStorageKey(email, boardId);
  }

  readBoardHistory(
    storage: Pick<Storage, "getItem">,
    key: string,
    boardId: string,
  ): { history: BoardHistoryState; message: string } {
    return readBoardHistory(storage, key, boardId);
  }

  writeBoardHistory(
    storage: Pick<Storage, "setItem">,
    key: string,
    boardId: string,
    history: BoardHistoryState,
  ): string {
    return writeBoardHistory(storage, key, boardId, history);
  }

  removeBoardHistory(storage: Pick<Storage, "removeItem">, key: string): boolean {
    return removeBoardHistory(storage, key);
  }
}
