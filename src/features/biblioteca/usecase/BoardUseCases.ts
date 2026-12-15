import { newDiagram, studioText, type Diagram } from "@/shared/lib/studio";
import { DataSourceError } from "@/shared/model/errors/DomainErrors";
import type { LibraryItem } from "@/shared/types/domain";
import type { ILibraryDataSource } from "../model/ILibraryDataSource";
import type {
  AiConfigPayload,
  BoardAiAction,
  BoardAiExternalRequest,
  BoardAiResult,
  BoardHistoryState,
  BoardObject,
  Box,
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
import { arrange, isBoardFrame } from "./boardLayout";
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
