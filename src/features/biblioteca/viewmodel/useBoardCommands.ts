"use client";

import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import {
  newBoardKanban,
  newBoardTable,
  newBoardTimeline,
  newDiagram,
  studioText,
  type Diagram,
} from "@/shared/lib/studio";
import type { ActionCue } from "@/shared/lib/caderno-store";
import type { AgendaTask, GoalItem, LibraryItem } from "@/shared/types/domain";
import { newSheet } from "@/shared/ui/studio/PageEditor";
import { EMPTY_MERMAID_CODE, MAP_HEADER_HEIGHT } from "../model/boardConstants";
import type {
  BoardAiResult,
  BoardCommand,
  BoardObject,
  BoardTool,
  BoardView,
  Box,
  MapLibraryItem,
  MarkDraft,
  Point,
  TemplateId,
} from "../model/libraryTypes";
import type { IBoardUseCases } from "../usecase/BoardUseCases";
import { enclosing, isBoardFrame, limitFrameSize, markSize } from "../usecase/boardLayout";
import {
  getMapBounds,
  nextConceptPosition,
  siblingConceptPosition,
} from "../usecase/mapGeometry";

type UseBoardCommandsParams = {
  boardUseCases: IBoardUseCases;
  documentId: string;
  documentItem: LibraryItem;
  items: LibraryItem[];
  visible: LibraryItem[];
  frameItems: LibraryItem[];
  mapItems: MapLibraryItem[];
  boardObjects: BoardObject[];
  selectedObjects: BoardObject[];
  orderedFrameSlides: BoardObject[];
  allBoxes: Box[];
  size: Point;
  view: BoardView;
  note?: MarkDraft;
  selectedNode: { itemId: string; nodeId: string } | null;
  historyRef: MutableRefObject<Map<string, { undo: Diagram[]; redo: Diagram[] }>>;
  frameBoxes: (boxes: Box[], size: Point, fit: boolean) => BoardView;
  choose: (next: BoardTool) => void;
  search: Dispatch<SetStateAction<string>>;
  move: Dispatch<SetStateAction<BoardView | undefined>>;
  write: Dispatch<SetStateAction<MarkDraft | undefined>>;
  selectSheet: Dispatch<SetStateAction<string>>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  setSelectedNode: Dispatch<SetStateAction<{ itemId: string; nodeId: string } | null>>;
  setContextMenu: Dispatch<SetStateAction<Point | null>>;
  setSettingsOpen: Dispatch<SetStateAction<boolean>>;
  setSmooth: Dispatch<SetStateAction<boolean>>;
  setSlideIndex: Dispatch<SetStateAction<number>>;
  setPresenting: Dispatch<SetStateAction<boolean>>;
  read: (id: string) => void;
  addLibraryItem: (input: Omit<LibraryItem, "id" | "addedLabel">) => string;
  updateLibraryItem: (id: string, patch: Partial<Omit<LibraryItem, "id">>) => void;
  deleteLibraryItem: (id: string) => void;
  hasManualCamera: () => boolean;
  addTask?: (input: Omit<AgendaTask, "id" | "completed">) => string | void;
  addGoal?: (input: Omit<GoalItem, "id">) => string | void;
  triggerActionCue?: (cue: Omit<ActionCue, "id">) => void;
  onExport?: (format: "md" | "png", frameId?: string) => void;
};

function localTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

export function useBoardCommands(params: UseBoardCommandsParams) {
  const {
    boardUseCases,
    documentId,
    documentItem,
    items,
    visible,
    frameItems,
    mapItems,
    boardObjects,
    selectedObjects,
    orderedFrameSlides,
    allBoxes,
    size,
    view,
    note,
    selectedNode,
    historyRef,
    frameBoxes,
    choose,
    search,
    move,
    write,
    selectSheet,
    setSelectedIds,
    setSelectedNode,
    setContextMenu,
    setSettingsOpen,
    setSmooth,
    setSlideIndex,
    setPresenting,
    read,
    addLibraryItem,
    updateLibraryItem,
    deleteLibraryItem,
    hasManualCamera,
    addTask,
    addGoal,
    triggerActionCue,
    onExport,
  } = params;

  function resetHomeIfAuto() {
    if (!hasManualCamera()) move(undefined);
  }

  function saveDiagram(itemId: string, studio: Diagram, action?: "undo" | "redo") {
    const previous = mapItems.find((item) => item.id === itemId)?.studio;
    if (!previous) return;
    const changes = historyRef.current.get(itemId) ?? { undo: [], redo: [] };
    const next = action ? changes[action].pop() : studio;
    if (!next) return;
    const stack = action === "undo" ? changes.redo : changes.undo;
    stack.push(previous);
    if (stack.length > 40) stack.shift();
    if (!action) changes.redo = [];
    historyRef.current.set(itemId, changes);
    updateLibraryItem(itemId, { studio: next, content: studioText(next) });
  }

  function createMermaid() {
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    const id = addLibraryItem({
      title: "Diagrama Mermaid",
      type: "Documento",
      subtitle: "Diagrama Mermaid",
      content: EMPTY_MERMAID_CODE,
      studio: { kind: "mermaid", code: EMPTY_MERMAID_CODE },
      boardId: documentId,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    resetHomeIfAuto();
  }

  function createTableFromSelection() {
    const stickySelected = selectedObjects
      .map((o) => o.item)
      .filter((i) => i.sticky && !isBoardFrame(i));
    const studio = stickySelected.length
      ? newBoardTable(
          ["Título", "Conteúdo", "Status"],
          stickySelected.map((i) => [
            i.title === "Sem título" ? "" : i.title,
            i.content ?? "",
            "Importado",
          ]),
        )
      : newBoardTable();
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    const id = addLibraryItem({
      title: stickySelected.length ? "Tabela de notas" : "Tabela",
      type: "Documento",
      subtitle: "Tabela do quadro",
      studio,
      content: studioText(studio),
      boardId: documentId,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    resetHomeIfAuto();
  }

  function createKanbanFromSelection() {
    const stickySelected = selectedObjects
      .map((o) => o.item)
      .filter((i) => i.sticky && !isBoardFrame(i));
    const studio = newBoardKanban(
      stickySelected.length
        ? stickySelected.map((i) => ({
            id: crypto.randomUUID(),
            title: (i.title !== "Sem título" ? i.title : i.content?.slice(0, 60)) || "Nota",
            note: i.content,
            tone: i.mark?.tone ?? "work",
          }))
        : undefined,
    );
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    const id = addLibraryItem({
      title: "Quadro Kanban",
      type: "Documento",
      subtitle: "Kanban",
      studio,
      content: studioText(studio),
      boardId: documentId,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    resetHomeIfAuto();
  }

  function createTimeline() {
    const studio = newBoardTimeline();
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    const id = addLibraryItem({
      title: "Roadmap",
      type: "Documento",
      subtitle: "Linha do tempo",
      studio,
      content: studioText(studio),
      boardId: documentId,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    resetHomeIfAuto();
  }

  function applyTemplate(templateId: TemplateId) {
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    const drafts = boardUseCases.buildTemplateDrafts(templateId, documentId, spot);
    const createdIds = drafts.map((draft) => addLibraryItem(draft));
    choose("select");
    search("");
    if (createdIds.length) setSelectedIds([createdIds[0]]);
    resetHomeIfAuto();
  }

  function adjustVote(item: LibraryItem, delta: 1 | -1) {
    const current = item.layout?.votes ?? 0;
    const next = Math.max(0, Math.min(99, current + delta));
    const nextLayout = { ...item.layout };
    if (next === 0) delete nextLayout.votes;
    else nextLayout.votes = next;
    updateLibraryItem(item.id, {
      layout: Object.keys(nextLayout).length ? nextLayout : undefined,
    });
  }

  function highlightTopVoted() {
    const ranked = boardObjects
      .map((o) => ({ obj: o, votes: o.item.layout?.votes ?? 0 }))
      .filter((entry) => entry.votes > 0);
    if (!ranked.length) return;
    const maxVotes = Math.max(...ranked.map((r) => r.votes));
    const top = ranked.filter((r) => r.votes === maxVotes).map((r) => r.obj);
    setSelectedIds(top.map((t) => t.item.id));
    move(frameBoxes(top.map((t) => t.box), size, true));
  }

  function clearAllVotes() {
    for (const item of visible) {
      if (!item.layout?.votes) continue;
      const nextLayout = { ...item.layout };
      delete nextLayout.votes;
      updateLibraryItem(item.id, {
        layout: Object.keys(nextLayout).length ? nextLayout : undefined,
      });
    }
  }

  function applyAiResult(result: BoardAiResult) {
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    if (result.kind === "mindmap") {
      const id = addLibraryItem(
        boardUseCases.buildAiMindmapDraft(result.title, result.branches, documentId, spot),
      );
      setSelectedIds([id]);
      resetHomeIfAuto();
      return;
    }
    if (result.kind === "mermaid") {
      const id = addLibraryItem(
        boardUseCases.buildAiMermaidDraft(result.title, result.code, documentId, spot),
      );
      setSelectedIds([id]);
      resetHomeIfAuto();
      return;
    }
    if (result.kind === "summary") {
      const id = addLibraryItem(
        boardUseCases.buildAiSummaryDraft(result.title, result.content, documentId, spot),
      );
      setSelectedIds([id]);
      resetHomeIfAuto();
      return;
    }
    if (result.kind === "cluster") {
      const { frames } = boardUseCases.buildClusterDrafts(
        result.groups,
        documentId,
        spot,
        items,
      );
      const createdFrameIds: string[] = [];
      for (const group of frames) {
        createdFrameIds.push(addLibraryItem(group.draft));
        for (const member of group.members) {
          const item = items.find((i) => i.id === member.itemId);
          updateLibraryItem(member.itemId, {
            position: member.position,
            layout: { ...item?.layout, group: member.groupId },
          });
        }
      }
      if (createdFrameIds.length) setSelectedIds(createdFrameIds);
      resetHomeIfAuto();
    }
  }

  function createFrame(wrapSelection = false) {
    const frameIndex = frameItems.length + 1;
    let position: Point;
    let frameSize = { w: 620, h: 420 };

    const targets = wrapSelection
      ? selectedObjects.filter((o) => !isBoardFrame(o.item))
      : [];

    if (targets.length) {
      const box = enclosing(targets.map((t) => t.box));
      const padX = 36;
      const padTop = 52;
      const padBottom = 36;
      position = { x: Math.round(box.x - padX), y: Math.round(box.y - padTop) };
      frameSize = limitFrameSize(box.w + padX * 2, box.h + padTop + padBottom);
    } else {
      const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
      position = { x: Math.round(spot.x), y: Math.round(spot.y) };
    }

    const id = addLibraryItem({
      title: `Moldura ${frameIndex}`,
      type: "Documento",
      subtitle: "Moldura",
      content: "",
      sticky: true,
      boardId: documentId,
      position,
      mark: { kind: "retângulo", tone: "done" },
      layout: { frame: frameSize },
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    move(view);
  }

  function duplicateSelected() {
    if (!selectedObjects.length) return;
    const drafts = boardUseCases.buildDuplicateDrafts(selectedObjects, documentId);
    const createdIds = drafts.map((draft) => addLibraryItem(draft));
    move(view);
    setSelectedIds(createdIds);
  }

  function focusSlide(index: number) {
    setSmooth(true);
    if (!orderedFrameSlides.length) {
      move(frameBoxes(allBoxes, size, true));
      return;
    }
    const clamped =
      ((index % orderedFrameSlides.length) + orderedFrameSlides.length) %
      orderedFrameSlides.length;
    setSlideIndex(clamped);
    move(frameBoxes([orderedFrameSlides[clamped].box], size, true));
  }

  function runCommand(action: BoardCommand) {
    setContextMenu(null);
    switch (action) {
      case "center": {
        setSmooth(true);
        if (selectedObjects.length) {
          move(frameBoxes(selectedObjects.map((o) => o.box), size, true));
        }
        break;
      }
      case "duplicate": {
        duplicateSelected();
        break;
      }
      case "group": {
        if (selectedObjects.length < 2) break;
        const groupId = crypto.randomUUID();
        for (const { item } of selectedObjects) {
          updateLibraryItem(item.id, { layout: { ...item.layout, group: groupId } });
        }
        break;
      }
      case "ungroup": {
        for (const { item } of selectedObjects) {
          if (!item.layout?.group) continue;
          const nextLayout = { ...item.layout };
          delete nextLayout.group;
          updateLibraryItem(item.id, {
            layout: Object.keys(nextLayout).length ? nextLayout : undefined,
          });
        }
        break;
      }
      case "lock": {
        const anyLocked = selectedObjects.some((o) => o.item.layout?.locked);
        for (const { item } of selectedObjects) {
          const nextLayout = { ...item.layout };
          if (anyLocked) delete nextLayout.locked;
          else nextLayout.locked = true;
          updateLibraryItem(item.id, {
            layout: Object.keys(nextLayout).length ? nextLayout : undefined,
          });
        }
        break;
      }
      case "delete": {
        const removable = selectedObjects.filter(
          (o) => o.item.id !== documentId && !o.item.layout?.locked,
        );
        for (const { item } of removable) deleteLibraryItem(item.id);
        setSelectedIds([]);
        break;
      }
      case "frame": {
        createFrame(selectedObjects.length > 0);
        break;
      }
      case "all": {
        setSelectedNode(null);
        setSelectedIds(visible.map((i) => i.id));
        break;
      }
      case "arrange": {
        const updates = boardUseCases.buildArrangeUpdates(boardObjects);
        if (!updates.length) break;
        for (const { id, position } of updates) {
          updateLibraryItem(id, { position });
        }
        move(undefined);
        break;
      }
      case "fit": {
        setSmooth(true);
        move(frameBoxes(allBoxes, size, true));
        break;
      }
      case "present": {
        setSettingsOpen(false);
        setSelectedNode(null);
        setSelectedIds([]);
        setSmooth(true);
        setSlideIndex(0);
        setPresenting(true);
        break;
      }
      case "align-left":
      case "align-center":
      case "align-top": {
        const alignment =
          action === "align-left" ? "left" : action === "align-center" ? "center" : "top";
        const updates = boardUseCases.buildAlignUpdates(selectedObjects, alignment);
        for (const { id, position } of updates) {
          updateLibraryItem(id, { position });
        }
        break;
      }
      case "distribute-h":
      case "distribute-v": {
        const axis = action === "distribute-h" ? "horizontal" : "vertical";
        const updates = boardUseCases.buildDistributeUpdates(selectedObjects, axis);
        for (const { id, position } of updates) {
          updateLibraryItem(id, { position });
        }
        break;
      }
      case "promote-task": {
        const target = selectedObjects[0]?.item;
        if (!target) break;
        const title =
          target.title && target.title !== "Sem título"
            ? target.title
            : target.content?.trim().slice(0, 60) || "Item do quadro";
        const taskId = addTask?.({
          title,
          subtitle: target.subtitle || "Quadro",
          category: "work",
          date: localTodayIso(),
          time: "09:00",
        });
        if (typeof taskId === "string" && taskId) {
          updateLibraryItem(target.id, {
            layout: { ...target.layout, linkedTaskId: taskId },
          });
        }
        triggerActionCue?.({
          label: "Enviado para Agenda",
          detail: title,
          role: "work",
          color: "var(--role-work)",
          route: "/agenda",
          routeLabel: "Agenda",
        });
        break;
      }
      case "promote-goal": {
        const target = selectedObjects[0]?.item;
        if (!target) break;
        const title =
          target.title && target.title !== "Sem título"
            ? target.title
            : target.content?.trim().slice(0, 60) || "Meta do quadro";
        const goalId = addGoal?.({
          title,
          description: target.content?.trim().slice(0, 140) || "Criada a partir do quadro",
          badgeLabel: "Projeto",
          role: "work",
          current: 0,
          target: 1,
          unitLabel: "etapa",
        });
        if (typeof goalId === "string" && goalId) {
          updateLibraryItem(target.id, {
            layout: { ...target.layout, linkedGoalId: goalId },
          });
        }
        triggerActionCue?.({
          label: "Transformado em Meta",
          detail: title,
          role: "focus",
          color: "var(--role-focus)",
          route: "/metas",
          routeLabel: "Metas",
        });
        break;
      }
      case "frame-flashcards": {
        const frame = selectedObjects.length === 1 ? selectedObjects[0].item : undefined;
        if (!frame || !isBoardFrame(frame)) break;
        const generated = boardUseCases.buildFlashcardsFromFrame(
          boardObjects,
          frame.id,
          localTodayIso(),
        );
        if (!generated.length) break;
        const existing = documentItem.reviews ?? [];
        const known = new Set(
          existing.map((r) => `${r.question.trim().toLowerCase()}::${r.answer.trim().toLowerCase()}`),
        );
        const fresh = generated.filter(
          (r) => !known.has(`${r.question.trim().toLowerCase()}::${r.answer.trim().toLowerCase()}`),
        );
        if (fresh.length) {
          updateLibraryItem(documentItem.id, { reviews: [...existing, ...fresh] });
        }
        triggerActionCue?.({
          label:
            fresh.length > 0
              ? `${fresh.length} flashcard(s) criados`
              : "Flashcards já atualizados",
          detail: frame.title || "Moldura",
          role: "habit",
          color: "var(--role-habit)",
          route: "/biblioteca",
          routeLabel: "Biblioteca",
        });
        break;
      }
      case "export-md":
      case "export-png": {
        const singleFrame =
          selectedObjects.length === 1 && isBoardFrame(selectedObjects[0].item)
            ? selectedObjects[0].item.id
            : undefined;
        onExport?.(action === "export-md" ? "md" : "png", singleFrame);
        break;
      }
    }
  }

  function markPosition(mark: LibraryItem["mark"]) {
    const { w, h } = markSize(mark);
    const candidates = allBoxes.flatMap((b) => [
      { x: b.x + b.w + 42, y: b.y },
      { x: b.x, y: b.y + b.h + 42 },
      { x: b.x - w - 42, y: b.y },
    ]);
    const distance = (p: Point) =>
      Math.hypot(
        p.x + w / 2 - (size.x / 2 - view.x) / view.zoom,
        p.y + h / 2 - (size.y / 2 - view.y) / view.zoom,
      );
    return candidates
      .sort((a, b) => distance(a) - distance(b))
      .find((p) =>
        allBoxes.every(
          (b) =>
            p.x + w + 24 <= b.x ||
            b.x + b.w + 24 <= p.x ||
            p.y + h + 24 <= b.y ||
            b.y + b.h + 24 <= p.y,
        ),
      );
  }

  function createMap(cards: boolean) {
    const data: Diagram = newDiagram();
    if (cards) data.cards = true;
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    const bounds = getMapBounds(data.nodes, { x: 0, y: 0 }, cards);
    addLibraryItem({
      title: "Novo mapa",
      studio: data,
      content: studioText(data),
      type: "Documento",
      subtitle: "Mapa mental",
      boardId: documentId,
      position: { x: spot.x - bounds.x, y: spot.y - bounds.y },
    });
    choose("select");
    search("");
    resetHomeIfAuto();
  }

  function addMapConcept(mapItem: { id: string; studio: Diagram }) {
    resetHomeIfAuto();
    const ref =
      (selectedNode?.itemId === mapItem.id
        ? mapItem.studio.nodes.find((n) => n.id === selectedNode.nodeId)
        : undefined) ?? mapItem.studio.nodes.at(-1);
    const pos = nextConceptPosition(mapItem.studio, ref);
    const next = {
      id: crypto.randomUUID(),
      title: "Novo conceito",
      text: "",
      x: pos.x,
      y: pos.y,
      color: "azul" as const,
    };
    saveDiagram(mapItem.id, {
      ...mapItem.studio,
      nodes: [...mapItem.studio.nodes, next],
      edges: ref
        ? [
            ...mapItem.studio.edges,
            { id: crypto.randomUUID(), from: ref.id, to: next.id, label: "" },
          ]
        : mapItem.studio.edges,
    });
    setSelectedIds([]);
    setSelectedNode({ itemId: mapItem.id, nodeId: next.id });
  }

  function addMapChild(mapItem: { id: string; studio: Diagram }, parentId: string) {
    const parent = mapItem.studio.nodes.find((n) => n.id === parentId);
    if (!parent) return;
    const pos = nextConceptPosition(mapItem.studio, parent);
    const next = {
      id: crypto.randomUUID(),
      title: "Novo conceito",
      text: "",
      x: pos.x,
      y: pos.y,
      color: "azul" as const,
    };
    saveDiagram(mapItem.id, {
      ...mapItem.studio,
      nodes: [
        ...mapItem.studio.nodes.map((n) =>
          n.id === parentId && n.collapsed ? { ...n, collapsed: false } : n,
        ),
        next,
      ],
      edges: [
        ...mapItem.studio.edges,
        { id: crypto.randomUUID(), from: parent.id, to: next.id, label: "" },
      ],
    });
    setSelectedIds([]);
    setSelectedNode({ itemId: mapItem.id, nodeId: next.id });
  }

  function addMapSibling(mapItem: { id: string; studio: Diagram }, nodeId: string) {
    const node = mapItem.studio.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const parentEdge = mapItem.studio.edges.find((e) => e.to === nodeId);
    const parent = parentEdge
      ? mapItem.studio.nodes.find((n) => n.id === parentEdge.from)
      : undefined;
    const pos = parent
      ? siblingConceptPosition(mapItem.studio, node)
      : nextConceptPosition(mapItem.studio, node);
    const next = {
      id: crypto.randomUUID(),
      title: "Novo conceito",
      text: "",
      x: pos.x,
      y: pos.y,
      color: node.color,
    };
    const sourceId = parent ? parent.id : node.id;
    saveDiagram(mapItem.id, {
      ...mapItem.studio,
      nodes: [...mapItem.studio.nodes, next],
      edges: [
        ...mapItem.studio.edges,
        { id: crypto.randomUUID(), from: sourceId, to: next.id, label: "" },
      ],
    });
    setSelectedIds([]);
    setSelectedNode({ itemId: mapItem.id, nodeId: next.id });
  }

  function createSheet() {
    const id = addLibraryItem({
      title: "Novo documento",
      type: "Documento",
      subtitle: "Folha de texto",
      content: "",
      boardId: documentId,
    });
    choose("select");
    search("");
    selectSheet(id);
  }

  function createPage() {
    const studio = newSheet();
    const id = addLibraryItem({
      title: "Nova página",
      studio,
      content: studioText(studio),
      type: "Documento",
      subtitle: "Página em blocos",
      boardId: documentId,
    });
    search("");
    choose("select");
    read(id);
  }

  function insertMark(mark: NonNullable<LibraryItem["mark"]>) {
    const id = addLibraryItem({
      title: "Sem título",
      type: "Documento",
      subtitle: "Elemento do quadro",
      sticky: true,
      mark,
      boardId: documentId,
      position: markPosition(mark) ?? { x: 0, y: 0 },
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    resetHomeIfAuto();
  }

  function saveMarkDraft(data: Pick<MarkDraft, "title" | "content" | "mark">) {
    if (!note) return;
    if (note.id) updateLibraryItem(note.id, data);
    else {
      addLibraryItem({
        ...data,
        position: markPosition(data.mark),
        boardId: documentId,
        sticky: true,
        type: "Documento",
        subtitle: data.mark?.kind === "nota" ? "Nota do quadro" : "Elemento do quadro",
      });
    }
    choose("select");
    write(undefined);
  }

  function importMarkdown(markdown: string): number {
    if (!markdown.trim()) return 0;
    const spot = boardUseCases.computeFreeSpotForMap(allBoxes, MAP_HEADER_HEIGHT);
    const drafts = boardUseCases.parseMarkdownToDrafts(markdown, documentId, spot);
    const createdIds = drafts.map((draft) => addLibraryItem(draft));
    choose("select");
    search("");
    if (createdIds.length) setSelectedIds([createdIds[0]]);
    resetHomeIfAuto();
    return createdIds.length;
  }

  return {
    saveDiagram,
    createMermaid,
    createTableFromSelection,
    createKanbanFromSelection,
    createTimeline,
    applyTemplate,
    importMarkdown,
    adjustVote,
    highlightTopVoted,
    clearAllVotes,
    applyAiResult,
    createFrame,
    focusSlide,
    runCommand,
    createMap,
    addMapConcept,
    addMapChild,
    addMapSibling,
    createSheet,
    createPage,
    insertMark,
    saveMarkDraft,
  };
}
