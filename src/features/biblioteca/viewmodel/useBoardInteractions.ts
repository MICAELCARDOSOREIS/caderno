"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  type SetStateAction,
} from "react";
import { inLasso } from "../usecase/boardTransform";
import { studioText, type BoardMark, type Diagram } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import type {
  BoardCommand,
  BoardObject,
  BoardTool,
  BoardView,
  Box,
  Guides,
  MapLibraryItem,
  MarkDraft,
  Point,
} from "../model/libraryTypes";
import {
  alignDrag,
  containsBox,
  createSketchFromStroke,
  enclosing,
  expandSelection,
  gridStep,
  intersects,
  isBoardFrame,
  limitFrameSize,
  limitWidth,
  sheetWidth,
} from "../usecase/boardLayout";
import { localDelta } from "../usecase/boardTransform";
import { moveConcept } from "../usecase/mapGeometry";

export type DragState =
  | {
      kind: "resize";
      pointer: number;
      start: Point;
      itemId: string;
      width: number;
      moved: boolean;
      latest?: number;
    }
  | {
      kind: "frame-resize";
      pointer: number;
      start: Point;
      itemId: string;
      originSize: { w: number; h: number };
      moved: boolean;
      latest?: { w: number; h: number };
    }
  | { kind: "pan"; pointer: number; start: Point; origin: Point; moved: boolean }
  | {
      kind: "marquee";
      path?: Point[];
      pointer: number;
      start: Point;
      current: Point;
      additive: boolean;
      moved: boolean;
    }
  | { kind: "draw"; pointer: number; points: Point[]; moved: boolean }
  | {
      kind: "items";
      pointer: number;
      start: Point;
      itemId: string;
      members: BoardObject[];
      groupBox: Box;
      otherBoxes: Box[];
      moved: boolean;
      latest?: Map<string, Point>;
    }
  | {
      kind: "node";
      body: boolean;
      pointer: number;
      start: Point;
      origin: Point;
      itemId: string;
      nodeId: string;
      moved: boolean;
      latest?: Point;
    };

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest("input,textarea,select,[contenteditable='true'],[contenteditable='']"),
  );
}

type UseBoardInteractionsParams = {
  root: RefObject<HTMLDivElement | null>;
  documentId: string;
  items: LibraryItem[];
  mapItems: MapLibraryItem[];
  boardObjects: BoardObject[];
  selectedObjects: BoardObject[];
  selectedSet: Set<string>;
  sizes: Map<string, { w: number; h: number }>;
  heights: Record<string, number>;
  view: BoardView;
  tool: BoardTool;
  searching: boolean;
  snapEnabled: boolean;
  presenting: boolean;
  slideIndex: number;
  moveByClick: boolean;
  note?: MarkDraft;
  drawTone: BoardMark["tone"];
  drawWidth: number;
  boardHistory: {
    canUndo: boolean;
    canRedo: boolean;
    restore: (action: "undo" | "redo") => void;
  };
  move: Dispatch<SetStateAction<BoardView | undefined>>;
  setTool: Dispatch<SetStateAction<BoardTool>>;
  setSmooth: Dispatch<SetStateAction<boolean>>;
  setContextMenu: Dispatch<SetStateAction<Point | null>>;
  setSettingsOpen: Dispatch<SetStateAction<boolean>>;
  setPresenting: Dispatch<SetStateAction<boolean>>;
  setMoveByClick: Dispatch<SetStateAction<boolean>>;
  setSelectedNode: Dispatch<SetStateAction<{ itemId: string; nodeId: string } | null>>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  choose: (next: BoardTool) => void;
  selectItem: (id: string, additive: boolean) => void;
  focusSlide: (index: number) => void;
  runCommand: (action: BoardCommand) => void;
  saveDiagram: (itemId: string, studio: Diagram, action?: "undo" | "redo") => void;
  deleteLibraryItem: (id: string) => void;
  addLibraryItem: (input: Omit<LibraryItem, "id" | "addedLabel">) => string;
  updateLibraryItem: (id: string, patch: Partial<Omit<LibraryItem, "id">>) => void;
  onToggleCommandPalette?: () => void;
};

export function useBoardInteractions(params: UseBoardInteractionsParams) {
  const {
    root,
    documentId,
    items,
    mapItems,
    boardObjects,
    selectedObjects,
    selectedSet,
    sizes,
    heights,
    view,
    tool,
    searching,
    snapEnabled,
    presenting,
    slideIndex,
    moveByClick,
    note,
    drawTone,
    drawWidth,
    boardHistory,
    move,
    setTool,
    setSmooth,
    setContextMenu,
    setSettingsOpen,
    setPresenting,
    setMoveByClick,
    setSelectedNode,
    setSelectedIds,
    choose,
    selectItem,
    focusSlide,
    runCommand,
    saveDiagram,
    deleteLibraryItem,
    addLibraryItem,
    updateLibraryItem,
    onToggleCommandPalette,
  } = params;

  const [movingItems, setMovingItems] = useState<Map<string, Point>>();
  const [guides, setGuides] = useState<Guides>({});
  const [marquee, setMarquee] = useState<{ start: Point; current: Point; path?:Point[] } | null>(null);
  const [activeStroke, setActiveStroke] = useState<Point[] | null>(null);
  const [movingNode, setMovingNode] = useState<{
    itemId: string;
    nodeId: string;
    body: boolean;
    point: Point;
  }>();
  const [resizing, setResizing] = useState<{ id: string; width: number }>();
  const [resizingFrame, setResizingFrame] = useState<{
    id: string;
    size: { w: number; h: number };
  }>();
  const drag = useRef<DragState | null>(null);

  function clientToWorld(clientX: number, clientY: number): Point {
    const rect = root.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - view.x) / view.zoom,
      y: (clientY - rect.top - view.y) / view.zoom,
    };
  }

  function handleContextMenu(e: MouseEvent<HTMLDivElement>) {
    if (presenting) return;
    const target = e.target as HTMLElement;
    const inMapNode = Boolean(target.closest("[data-map-node]"));
    const hasTextSelection =
      target instanceof HTMLTextAreaElement && target.selectionStart !== target.selectionEnd;
    if (isEditableTarget(target) && (!inMapNode || hasTextSelection)) {
      return;
    }
    if (inMapNode && target instanceof HTMLTextAreaElement) {
      target.blur();
    }
    const rect = root.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    setSettingsOpen(false);
    const cardEl = target.closest<HTMLElement>("[data-card],[data-map-item]");
    if (cardEl) {
      const itemId = cardEl.dataset.card || cardEl.dataset.mapItem || "";
      if (itemId && !selectedSet.has(itemId)) {
        selectItem(itemId, false);
      }
    }
    const x = Math.min(Math.max(12, e.clientX - rect.left), Math.max(12, rect.width - 210));
    const y = Math.min(Math.max(12, e.clientY - rect.top), Math.max(12, rect.height - 260));
    setContextMenu({ x, y });
  }

  function startPointer(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || drag.current || !e.currentTarget.contains(e.target as Node)) return;
    setSmooth(false);
    setContextMenu(null);
    setSettingsOpen(false);
    const target = e.target as HTMLElement;

    if (moveByClick) return;

    if (presenting) {
      drag.current = {
        kind: "pan",
        pointer: e.pointerId,
        start: { x: e.clientX, y: e.clientY },
        origin: view,
        moved: false,
      };
      return;
    }

    if (tool === "eraser") {
      const strokeId = target.closest("[data-stroke]")?.getAttribute("data-stroke");
      const sketchId = target.closest("[data-sketch]")?.getAttribute("data-sketch");
      const item = items.find(i => i.id === sketchId);
      if (!strokeId || !item || item.layout?.locked || item.studio?.kind !== "sketch") return;
      const strokes = item.studio.strokes.filter(stroke => stroke.id !== strokeId);
      move(view);
      if (strokes.length) updateLibraryItem(item.id, {studio: {...item.studio, strokes}});
      else if (item.id !== documentId) deleteLibraryItem(item.id);
      return;
    }

    if (tool === "pen" || tool === "highlighter") {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      setSelectedNode(null);
      setSelectedIds([]);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      drag.current = {
        kind: "draw",
        pointer: e.pointerId,
        points: [worldPt],
        moved: false,
      };
      setActiveStroke([worldPt]);
      return;
    }

    if (tool === "marquee") {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      setSelectedNode(null);
      drag.current = {
        kind: "marquee",
        path:e.altKey?[worldPt]:undefined,
        pointer: e.pointerId,
        start: worldPt,
        current: worldPt,
        additive: e.shiftKey,
        moved: false,
      };
      return;
    }

    const nodeEl = tool === "pan" ? null : target.closest<HTMLElement>("[data-map-node]");
    if (nodeEl) {
      const itemId = nodeEl.dataset.mapItem || "";
      const nodeId = nodeEl.dataset.mapNode || "";
      if (tool === "link") return;
      setSelectedIds([]);
      setSelectedNode({ itemId, nodeId });
      const body = !!target.closest("[data-map-body]");
      if (target.closest("input,select,button:not([data-map-grip])")) return;
      if (target.closest("textarea") && target === document.activeElement) return;
      const mapItem = mapItems.find((m) => m.id === itemId);
      if (mapItem?.layout?.locked) return;
      const concept = mapItem?.studio.nodes.find((n) => n.id === nodeId);
      if (!concept) return;
      drag.current = {
        kind: "node",
        pointer: e.pointerId,
        start: { x: e.clientX, y: e.clientY },
        body,
        origin: body ? (concept.bodyOffset ?? { x: 0, y: 0 }) : { x: concept.x, y: concept.y },
        itemId,
        nodeId,
        moved: false,
      };
      return;
    }

    if (!target.closest("[data-map-header]")) setSelectedNode(null);
    const cardEl = tool === "pan" ? null : target.closest<HTMLElement>("[data-card]");
    if (cardEl) {
      const itemId = cardEl.dataset.card || "";
      if (searching || tool === "link") return;

      if (target.closest("[data-frame-resize]")) {
        const frameItem = items.find((i) => i.id === itemId);
        if (frameItem?.layout?.locked) return;
        drag.current = {
          kind: "frame-resize",
          pointer: e.pointerId,
          itemId,
          originSize: sizes.get(itemId)!,
          start: { x: e.clientX, y: e.clientY },
          moved: false,
        };
        return;
      }

      if (target.closest("[data-resize]")) {
        const docItem = items.find((i) => i.id === itemId);
        if (docItem?.layout?.locked) return;
        drag.current = {
          kind: "resize",
          pointer: e.pointerId,
          itemId,
          width: sizes.get(itemId)!.w,
          start: { x: e.clientX, y: e.clientY },
          moved: false,
        };
        return;
      }

      if (cardEl.hasAttribute("data-frame") && !target.closest("[data-grip]")) {
        if (e.shiftKey) {
          const worldPt = clientToWorld(e.clientX, e.clientY);
          drag.current = {
            kind: "marquee",
            pointer: e.pointerId,
            start: worldPt,
            current: worldPt,
            additive: true,
            moved: false,
          };
          return;
        }
        drag.current = {
          kind: "pan",
          pointer: e.pointerId,
          start: { x: e.clientX, y: e.clientY },
          origin: view,
          moved: false,
        };
        return;
      }

      if (
        target.closest(
          "[data-options],[data-editor],input,textarea,select,a,button:not([data-grip])",
        )
      ) {
        return;
      }

      const targetObj = boardObjects.find((o) => o.item.id === itemId);
      if (!targetObj) return;
      if (targetObj.item.layout?.locked) {
        selectItem(itemId, e.shiftKey);
        return;
      }

      const seedIds =
        selectedSet.has(itemId) && selectedSet.size > 1 ? [...selectedSet] : [itemId];
      const members = expandSelection(boardObjects, seedIds, true).filter(
        (m) => !m.item.layout?.locked,
      );
      if (!members.length) return;
      const memberSet = new Set(members.map((m) => m.item.id));
      const groupBox = enclosing(members.map((m) => m.box));
      const otherBoxes = boardObjects
        .filter((o) => !memberSet.has(o.item.id))
        .map((o) => o.box);

      drag.current = {
        kind: "items",
        pointer: e.pointerId,
        start: { x: e.clientX, y: e.clientY },
        itemId,
        members,
        groupBox,
        otherBoxes,
        moved: false,
      };
      return;
    }

    if (tool === "select" && e.shiftKey) {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      drag.current = {
        kind: "marquee",
        pointer: e.pointerId,
        start: worldPt,
        current: worldPt,
        additive: true,
        moved: false,
      };
      return;
    }

    drag.current = {
      kind: "pan",
      pointer: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      origin: view,
      moved: false,
    };
  }

  function placeSelectionByClick(e: MouseEvent<HTMLDivElement>) {
    if (!moveByClick) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        "[data-card],[data-map-item],button,input,textarea,select,a,[contenteditable=true]",
      )
    ) {
      return;
    }
    const movable = selectedObjects.filter(
      (o) => o.item.id !== documentId && !o.item.layout?.locked,
    );
    if (!movable.length) {
      setMoveByClick(false);
      return;
    }
    const bounds = enclosing(movable.map((o) => o.box));
    const destination = clientToWorld(e.clientX, e.clientY);
    const dx = destination.x - (bounds.x + bounds.w / 2);
    const dy = destination.y - (bounds.y + bounds.h / 2);
    for (const object of movable) {
      updateLibraryItem(object.item.id, {
        position: {
          x: Math.round(object.origin.x + dx),
          y: Math.round(object.origin.y + dy),
        },
      });
    }
    setMoveByClick(false);
  }

  function slidePointer(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !e.buttons) return;

    if (d.kind === "draw") {
      const pt = clientToWorld(e.clientX, e.clientY);
      const last = d.points[d.points.length - 1];
      if (Math.hypot((pt.x - last.x) * view.zoom, (pt.y - last.y) * view.zoom) < 1.5) return;
      d.moved = true;
      d.points.push(pt);
      setActiveStroke([...d.points]);
      return;
    }

    if (d.kind === "marquee") {
      const current = clientToWorld(e.clientX, e.clientY);
      if (
        !d.moved &&
        Math.hypot((current.x - d.start.x) * view.zoom, (current.y - d.start.y) * view.zoom) < 5
      ) {
        return;
      }
      if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId);
      d.moved = true;
      d.current = current;
      d.path?.push(current);
      setMarquee({ start: d.start, current, path:d.path });
      return;
    }

    const dx = e.clientX - d.start.x;
    const dy = e.clientY - d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved && d.kind === "node" && document.activeElement instanceof HTMLTextAreaElement) {
      document.activeElement.blur();
    }
    if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId);
    d.moved = true;

    if (d.kind === "resize") {
      const ratio = sheetWidth / (heights[d.itemId] || 1040);
      d.latest = limitWidth(
        d.width + (Math.abs(dx) >= Math.abs(dy) ? dx : dy * ratio) / view.zoom,
      );
      move(view);
      setResizing({ id: d.itemId, width: d.latest });
    } else if (d.kind === "frame-resize") {
      const rawW = d.originSize.w + dx / view.zoom;
      const rawH = d.originSize.h + dy / view.zoom;
      const step = gridStep(view.zoom);
      const nextW = snapEnabled && !e.altKey ? Math.round(rawW / step) * step : rawW;
      const nextH = snapEnabled && !e.altKey ? Math.round(rawH / step) * step : rawH;
      d.latest = limitFrameSize(nextW, nextH);
      move(view);
      setResizingFrame({ id: d.itemId, size: d.latest });
    } else if (d.kind === "node") {
      const item = mapItems.find(m => m.id === d.itemId);
      if (!item) return;
      const delta = localDelta(item, dx / view.zoom, dy / view.zoom);
      const next = { x: Math.round(d.origin.x + delta.x), y: Math.round(d.origin.y + delta.y) };
      d.latest = next;
      move(view);
      setMovingNode({ itemId: d.itemId, nodeId: d.nodeId, body: d.body, point: next });
    } else if (d.kind === "items") {
      const rawDelta = { x: dx / view.zoom, y: dy / view.zoom };
      let delta = rawDelta;
      if (snapEnabled && !e.altKey) {
        const aligned = alignDrag(d.groupBox, d.otherBoxes, rawDelta, view.zoom);
        delta = aligned.delta;
        setGuides(aligned.guides);
      } else {
        setGuides({});
      }
      const nextMap = new Map<string, Point>();
      for (const m of d.members) {
        nextMap.set(m.item.id, {
          x: Math.round(m.origin.x + delta.x),
          y: Math.round(m.origin.y + delta.y),
        });
      }
      d.latest = nextMap;
      move(view);
      setMovingItems(nextMap);
    } else {
      move({ ...view, x: d.origin.x + dx, y: d.origin.y + dy });
    }
  }

  function releasePointer(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    if (e.type === "pointerup") {
      if (d.kind === "draw") {
        const inkTool = tool === "highlighter" ? "highlighter" : "pen";
        const created = createSketchFromStroke(d.points, inkTool, drawTone, drawWidth);
        if (created) {
          addLibraryItem({
            title: inkTool === "highlighter" ? "Marcação" : "Desenho",
            type: "Documento",
            subtitle: "Desenho livre",
            studio: created.studio,
            content: studioText(created.studio),
            boardId: documentId,
            position: created.position,
          });
          move(view);
        }
      } else if (d.kind === "marquee") {
        if (d.moved) {
          const rect: Box = {
            x: Math.min(d.start.x, d.current.x),
            y: Math.min(d.start.y, d.current.y),
            w: Math.abs(d.current.x - d.start.x),
            h: Math.abs(d.current.y - d.start.y),
          };
          const hits = boardObjects
            .filter((o) => {
              if (d.path) return inLasso(d.path,o.box);
              if (isBoardFrame(o.item)) {
                const headerBox: Box = { x: o.box.x, y: o.box.y, w: o.box.w, h: 40 };
                return intersects(rect, headerBox) || containsBox(rect, o.box);
              }
              return intersects(rect, o.box);
            })
            .map((o) => o.item.id);
          const expanded = expandSelection(boardObjects, hits, false).map((o) => o.item.id);
          setSelectedIds((prev) =>
            d.additive ? [...new Set([...prev, ...expanded])] : expanded,
          );
        } else if (!d.additive) {
          setSelectedIds([]);
        }
        if (tool === "marquee") setTool("select");
      } else if (d.kind === "resize" && d.latest) {
        updateLibraryItem(d.itemId, { sheetWidth: d.latest });
      } else if (d.kind === "frame-resize" && d.latest) {
        const frameItem = items.find((i) => i.id === d.itemId);
        updateLibraryItem(d.itemId, { layout: { ...frameItem?.layout, frame: d.latest } });
      } else if (d.kind === "node" && d.latest) {
        const mapItem = mapItems.find((m) => m.id === d.itemId);
        if (mapItem) {
          saveDiagram(mapItem.id, {
            ...mapItem.studio,
            nodes: mapItem.studio.nodes.map((n) =>
              n.id === d.nodeId ? moveConcept(n, d.latest!, d.body) : n,
            ),
          });
        }
      } else if (d.kind === "items" && d.latest) {
        for (const [id, point] of d.latest) {
          updateLibraryItem(id, { position: point });
        }
      } else if (d.kind === "pan" && !d.moved) {
        setSelectedNode(null);
        setSelectedIds([]);
      }
    }
    drag.current = null;
    setResizing(undefined);
    setResizingFrame(undefined);
    setMovingItems(undefined);
    setMovingNode(undefined);
    setGuides({});
    setMarquee(null);
    setActiveStroke(null);
  }

  const keyHandlerRef = useRef<(e: globalThis.KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || note) return;
    if (typeof document !== "undefined" && document.querySelector("[role='dialog']")) return;

    if (e.key === "Escape") {
      if (moveByClick) {
        e.preventDefault();
        setMoveByClick(false);
        return;
      }
      if (presenting) {
        e.preventDefault();
        setPresenting(false);
        setSmooth(true);
        move(undefined);
        return;
      }
      setContextMenu(null);
      setSettingsOpen(false);
      choose("select");
      setSelectedIds([]);
      return;
    }

    if (presenting) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        focusSlide(slideIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        focusSlide(slideIndex - 1);
      }
      return;
    }

    if (isEditableTarget(e.target)) return;

    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (mod && key === "z" && !e.shiftKey) {
      if (boardHistory.canUndo) {
        e.preventDefault();
        boardHistory.restore("undo");
      }
      return;
    }
    if ((mod && key === "z" && e.shiftKey) || (mod && key === "y")) {
      if (boardHistory.canRedo) {
        e.preventDefault();
        boardHistory.restore("redo");
      }
      return;
    }
    if (mod && key === "d" && selectedObjects.length) {
      e.preventDefault();
      runCommand("duplicate");
      return;
    }
    if (mod && key === "g" && selectedObjects.length) {
      e.preventDefault();
      runCommand(e.shiftKey ? "ungroup" : "group");
      return;
    }
    if (mod && key === "k" && onToggleCommandPalette) {
      e.preventDefault();
      onToggleCommandPalette();
      return;
    }
    if (e.shiftKey && !mod && !e.altKey && key === "f") {
      e.preventDefault();
      runCommand("frame");
      return;
    }
    if (mod && key === "a") {
      e.preventDefault();
      runCommand("all");
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && selectedObjects.length) {
      e.preventDefault();
      runCommand("delete");
    }
  };

  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const marqueeBox = marquee
    ? {
        x: Math.min(marquee.start.x, marquee.current.x),
        y: Math.min(marquee.start.y, marquee.current.y),
        w: Math.abs(marquee.current.x - marquee.start.x),
        h: Math.abs(marquee.current.y - marquee.start.y),
      }
    : null;

  return {
    movingItems,
    guides,
    marqueeBox:marquee?.path?null:marqueeBox,
    lasso:marquee?.path,
    activeStroke,
    movingNode,
    resizing,
    resizingFrame,
    handleContextMenu,
    startPointer,
    placeSelectionByClick,
    slidePointer,
    releasePointer,
  };
}
