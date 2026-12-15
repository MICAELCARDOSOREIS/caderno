"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { BoardLayout, BoardMark, Diagram } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import { boardUseCases as defaultBoardUseCases } from "../di/container";
import {
  BOARD_CARD_HEIGHT,
  BOARD_CARD_WIDTH,
  MAP_HEADER_HEIGHT,
} from "../model/boardConstants";
import type {
  BoardGridMode,
  BoardObject,
  BoardTool,
  BoardView,
  Box,
  MarkDraft,
  Point,
} from "../model/libraryTypes";
import type { IBoardUseCases } from "../usecase/BoardUseCases";
import {
  containsBox,
  expandSelection,
  gridStep,
  isBoardDocument,
  isBoardFrame,
  isKanbanItem,
  isMapItem,
  isMermaidItem,
  isSketchItem,
  isTableItem,
  isTimelineItem,
  kanbanSize,
  layoutCards,
  markSize,
  mermaidSize,
  sheetHeader,
  sheetWidth,
  tableSize,
  timelineSize,
} from "../usecase/boardLayout";
import { matches } from "../usecase/libraryCatalog";
import { getMapBounds, moveConcept } from "../usecase/mapGeometry";
import { useBoardCommands } from "./useBoardCommands";
import { useBoardHistory } from "./useBoardHistory";
import { useBoardInteractions } from "./useBoardInteractions";

export function frameBoxes(boxes: Box[], size: Point, fit: boolean): BoardView {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const box of boxes) {
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.w);
    bottom = Math.max(bottom, box.y + box.h);
  }
  if (!boxes.length) return { x: 0, y: 0, zoom: 1 };
  const w = Math.max(1, right - left);
  const h = Math.max(1, bottom - top);
  const inset = size.x <= 660 ? 120 : 88;
  const rail = size.x <= 660 ? 0 : 74;
  const zoom = Math.min(
    1,
    (size.x - rail - 40) / (fit ? w : BOARD_CARD_WIDTH),
    (size.y - inset - 84) / (fit ? h : BOARD_CARD_HEIGHT),
  );
  return {
    x: Math.max(rail + 20, (size.x + rail - w * zoom) / 2) - left * zoom,
    y: Math.max(inset, (size.y - h * zoom) / 2) - top * zoom,
    zoom,
  };
}

export function useLibraryBoardViewModel(
  params: {
    documentItem: LibraryItem;
    items: LibraryItem[];
    pageId: string;
    read: (id: string) => void;
    open: (id: string) => void;
  },
  boardUseCases: IBoardUseCases = defaultBoardUseCases,
) {
  const { documentItem, items, pageId, read, open } = params;
  const { state, toggleLink, addLibraryItem, updateLibraryItem, deleteLibraryItem } = useCaderno();
  const boardHistory = useBoardHistory(documentItem.id, boardUseCases);
  const root = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ x: 960, y: 640 });
  const [tool, setTool] = useState<BoardTool>("select");
  const [source, connect] = useState("");
  const [query, search] = useState("");
  const page = items.find((item) => item.id === pageId && item.studio?.kind === "page");
  const [side, setSide] = useState<HTMLDivElement | null>(null);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const [selectedSheet, selectSheet] = useState(pageId);
  const [note, write] = useState<MarkDraft>();
  const [focusId, focus] = useState("");
  const [camera, move] = useState<BoardView>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<Point | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [voting, setVoting] = useState(false);
  const [drawTone, setDrawTone] = useState<BoardMark["tone"]>("done");
  const [drawWidth, setDrawWidth] = useState(4.5);
  const [smooth, setSmooth] = useState(false);
  const presentingRef = useRef(false);
  presentingRef.current = presenting;
  const [selectedNode, setSelectedNode] = useState<{ itemId: string; nodeId: string } | null>(
    null,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [moveByClick, setMoveByClick] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [resizingSize, setResizingSize] = useState<{ id: string; width: number }>();
  const [resizingFrameSize, setResizingFrameSize] = useState<{
    id: string;
    size: { w: number; h: number };
  }>();

  const boardLayout: BoardLayout = documentItem.layout ?? {};
  const gridMode: BoardGridMode = boardLayout.grid ?? "dots";
  const snapEnabled = boardLayout.snap !== false;
  const miniOpen = boardLayout.mini !== false;

  const searching = !!query.trim();
  const visible = useMemo(() => items.filter((i) => matches(i, query)), [items, query]);
  const visibleIds = useMemo(() => new Set(visible.map((i) => i.id)), [visible]);
  const selectedSet = useMemo(
    () => new Set(selectedIds.filter((id) => visibleIds.has(id))),
    [selectedIds, visibleIds],
  );

  const regularItems = useMemo(() => visible.filter((i) => !isMapItem(i)), [visible]);
  const frameItems = useMemo(() => regularItems.filter(isBoardFrame), [regularItems]);
  const cardItems = useMemo(() => regularItems.filter((i) => !isBoardFrame(i)), [regularItems]);
  const mapItems = useMemo(() => visible.filter(isMapItem), [visible]);
  const activeSheet =
    regularItems.find((item) => item.id === selectedSheet && isBoardDocument(item)) ??
    regularItems.find(isBoardDocument);

  useEffect(() => {
    selectSheet(pageId);
  }, [pageId]);

  const mainIsMap = isMapItem(documentItem);

  const mainMapReserved = useMemo(() => {
    if (!mainIsMap) return [] as Box[];
    const main = mapItems.find((m) => m.id === documentItem.id);
    if (!main) return [] as Box[];
    const bounds = getMapBounds(
      main.studio.nodes,
      main.position ?? { x: 0, y: 0 },
      main.studio.cards,
    );
    return [
      {
        x: bounds.x,
        y: bounds.y - MAP_HEADER_HEIGHT - 10,
        w: bounds.w,
        h: bounds.h + MAP_HEADER_HEIGHT + 10,
      },
    ];
  }, [mainIsMap, mapItems, documentItem.id]);

  const measure = useCallback((id: string, value: number) => {
    setHeights((old) => (old[id] === value ? old : { ...old, [id]: value }));
  }, []);

  const sizes = useMemo(
    () =>
      new Map(
        regularItems.map((item) => {
          if (isBoardFrame(item)) {
            const frameDim =
              resizingFrameSize?.id === item.id ? resizingFrameSize.size : item.layout!.frame!;
            return [item.id, frameDim];
          }
          if (isSketchItem(item)) return [item.id, { w: item.studio.w, h: item.studio.h }];
          if (isMermaidItem(item)) return [item.id, mermaidSize(item, false)];
          if (isTableItem(item)) return [item.id, tableSize(item)];
          if (isKanbanItem(item)) return [item.id, kanbanSize(item)];
          if (isTimelineItem(item)) return [item.id, timelineSize(item)];
          const w =
            resizingSize?.id === item.id ? resizingSize.width : (item.sheetWidth ?? sheetWidth);
          return [
            item.id,
            isBoardDocument(item)
              ? { w, h: sheetHeader + ((heights[item.id] || 1040) * w) / sheetWidth }
              : item.sticky
                ? markSize(item.mark)
                : { w: BOARD_CARD_WIDTH, h: BOARD_CARD_HEIGHT },
          ];
        }),
      ),
    [regularItems, heights, resizingSize, resizingFrameSize],
  );

  const columns = Math.max(
    1,
    Math.min(
      4,
      Math.floor(size.x / 304),
      Math.ceil(Math.sqrt(Math.max(1, regularItems.length))),
    ),
  );
  const cardPositions = useMemo(
    () => layoutCards(regularItems, columns, searching, mainMapReserved, sizes),
    [regularItems, columns, searching, mainMapReserved, sizes],
  );

  const mapOrigins = useMemo(() => {
    const origins = new Map<string, Point>();
    let nextY = regularItems.length
      ? Math.max(...Array.from(cardPositions, ([id, p]) => p.y + sizes.get(id)!.h)) +
        MAP_HEADER_HEIGHT +
        56
      : 0;
    const baseX = regularItems.length
      ? Math.min(...Array.from(cardPositions.values()).map((p) => p.x))
      : 0;

    for (const item of mapItems) {
      if (item.id === documentItem.id) {
        origins.set(item.id, !searching && item.position ? item.position : { x: 0, y: 0 });
        continue;
      }
      if (!searching && item.position) {
        origins.set(item.id, item.position);
        continue;
      }
      const localBounds = getMapBounds(item.studio.nodes, { x: 0, y: 0 }, item.studio.cards);
      const origin = { x: baseX - localBounds.x, y: nextY - localBounds.y };
      origins.set(item.id, origin);
      nextY += localBounds.h + MAP_HEADER_HEIGHT + 64;
    }
    return origins;
  }, [mapItems, regularItems.length, cardPositions, documentItem.id, searching, sizes]);

  const boardObjects = useMemo<BoardObject[]>(() => {
    const list: BoardObject[] = [];
    for (const item of regularItems) {
      const origin = cardPositions.get(item.id);
      if (!origin) continue;
      list.push({ item, origin, box: { x: origin.x, y: origin.y, ...sizes.get(item.id)! } });
    }
    for (const item of mapItems) {
      const origin = mapOrigins.get(item.id) ?? { x: 0, y: 0 };
      const bounds = getMapBounds(item.studio.nodes, origin, item.studio.cards);
      const padX = Math.max(0, 480 - bounds.w) / 2;
      list.push({
        item,
        origin,
        box: {
          x: bounds.x - padX,
          y: bounds.y - MAP_HEADER_HEIGHT - 10,
          w: Math.max(480, bounds.w),
          h: bounds.h + MAP_HEADER_HEIGHT + 10,
        },
      });
    }
    return list;
  }, [regularItems, cardPositions, mapItems, mapOrigins, sizes]);

  const selectedObjects = useMemo(
    () => boardObjects.filter((o) => selectedSet.has(o.item.id)),
    [boardObjects, selectedSet],
  );

  const orderedFrameSlides = useMemo(
    () =>
      boardObjects
        .filter((o) => isBoardFrame(o.item))
        .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x),
    [boardObjects],
  );

  const frameMemberCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const nonFrames = boardObjects.filter((o) => !isBoardFrame(o.item));
    for (const obj of boardObjects) {
      if (!isBoardFrame(obj.item)) continue;
      const count = nonFrames.filter((other) => containsBox(obj.box, other.box)).length;
      counts.set(obj.item.id, count);
    }
    return counts;
  }, [boardObjects]);

  const allBoxes = useMemo(() => {
    const list: Box[] = [];
    for (const item of regularItems) {
      const p = cardPositions.get(item.id);
      if (p) list.push({ x: p.x, y: p.y, ...sizes.get(item.id)! });
    }
    for (const item of mapItems) {
      const bounds = getMapBounds(
        item.studio.nodes,
        mapOrigins.get(item.id) ?? { x: 0, y: 0 },
        item.studio.cards,
      );
      list.push({
        x: bounds.x - Math.max(0, 540 - bounds.w) / 2,
        y: bounds.y - MAP_HEADER_HEIGHT - 10,
        w: Math.max(540, bounds.w),
        h: bounds.h + MAP_HEADER_HEIGHT + 10,
      });
    }
    return list;
  }, [regularItems, cardPositions, mapItems, mapOrigins, sizes]);

  const hasSheet = regularItems.some(isBoardDocument);
  const home = frameBoxes(
    allBoxes,
    size,
    mainIsMap || hasSheet || !!mapItems.length || regularItems.some((i) => i.sticky),
  );
  if (activeSheet && home.zoom < 0.32) {
    const first = allBoxes[regularItems.indexOf(activeSheet)];
    home.zoom = Math.min(0.32, (size.x - 40) / first.w);
    home.x = (size.x - first.w * home.zoom) / 2 - first.x * home.zoom;
    home.y = (size.x <= 660 ? 120 : 88) - first.y * home.zoom;
  }
  if (!mapItems.length && !hasSheet && !regularItems.some((i) => i.sticky)) {
    const first = cardPositions.get(documentItem.id) ?? cardPositions.values().next().value;
    if (
      first &&
      (home.x + (first.x + BOARD_CARD_WIDTH) * home.zoom > size.x ||
        home.y + (first.y + BOARD_CARD_HEIGHT) * home.zoom > size.y - 70)
    ) {
      home.x = (size.x - BOARD_CARD_WIDTH * home.zoom) / 2 - first.x * home.zoom;
      home.y = (size.y - BOARD_CARD_HEIGHT * home.zoom) / 2 - first.y * home.zoom;
    }
  }
  const focused =
    focusId && focusId === activeSheet?.id
      ? allBoxes[regularItems.indexOf(activeSheet)]
      : undefined;
  if (focused) {
    home.zoom = Math.min(2, (size.x - 50) / focused.w, 960 / focused.w);
    home.x = (size.x - focused.w * home.zoom) / 2 - focused.x * home.zoom;
    home.y = (size.x <= 660 ? 125 : 80) - focused.y * home.zoom;
  }
  const view = camera ?? home;

  useEffect(() => {
    if (!root.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      resize({ x: entry.contentRect.width, y: entry.contentRect.height });
      if (!presentingRef.current) move(undefined);
    });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!presenting) return;
    setSmooth(true);
    if (!orderedFrameSlides.length) {
      move(frameBoxes(allBoxes, size, true));
      return;
    }
    const clamped =
      ((slideIndex % orderedFrameSlides.length) + orderedFrameSlides.length) %
      orderedFrameSlides.length;
    move(frameBoxes([orderedFrameSlides[clamped].box], size, true));
  }, [presenting, slideIndex, size, orderedFrameSlides, allBoxes]);

  const newest = items[1]?.id;
  useEffect(() => {
    search("");
    move(undefined);
    connect("");
  }, [newest]);

  function choose(next: BoardTool) {
    setMoveByClick(false);
    setTool(next);
    connect("");
    setSelectedNode(null);
    setContextMenu(null);
    if (next === "link" || next === "pan" || next === "pen" || next === "highlighter") {
      setSelectedIds([]);
    }
    if (next === "pen") {
      setDrawWidth(4.5);
      if (drawTone === "focus") setDrawTone("done");
    } else if (next === "highlighter") {
      setDrawWidth(20);
      if (drawTone === "done") setDrawTone("focus");
    }
  }

  function patchBoardLayout(patch: BoardLayout) {
    updateLibraryItem(documentItem.id, {
      layout: { ...documentItem.layout, ...patch },
    });
  }

  function zoom(factor: number, x = size.x / 2, y = size.y / 2, animate = false) {
    setSmooth(animate);
    const scale = Math.max(Math.min(view.zoom, 0.05), Math.min(2, view.zoom * factor));
    move({
      x: x - ((x - view.x) * scale) / view.zoom,
      y: y - ((y - view.y) * scale) / view.zoom,
      zoom: scale,
    });
  }

  function selectItem(id: string, additive: boolean) {
    setSelectedNode(null);
    setContextMenu(null);
    const expanded = expandSelection(boardObjects, [id], false).map((o) => o.item.id);
    setSelectedIds((prev) => {
      if (!additive) return expanded;
      const next = new Set(prev);
      const already = expanded.every((memberId) => next.has(memberId));
      for (const memberId of expanded) {
        if (already) next.delete(memberId);
        else next.add(memberId);
      }
      return [...next];
    });
  }

  function activate(item: LibraryItem, additive = false) {
    if (tool === "pan" || presenting) return;
    if (tool === "link") {
      if (!source) connect(item.id);
      else {
        if (source !== item.id) toggleLink("lib:" + source, "lib:" + item.id);
        choose("select");
      }
      return;
    }
    if (additive) {
      selectItem(item.id, true);
      return;
    }
    if (item.sticky) {
      write({ ...item, title: item.title === "Sem título" ? "" : item.title });
    } else if (item.studio?.kind === "page") read(item.id);
    else open(item.id);
  }

  const historyRef = useRef(new Map<string, { undo: Diagram[]; redo: Diagram[] }>());

  const commands = useBoardCommands({
    boardUseCases,
    documentId: documentItem.id,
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
  });

  const interactions = useBoardInteractions({
    root,
    documentId: documentItem.id,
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
    focusSlide: commands.focusSlide,
    runCommand: commands.runCommand,
    saveDiagram: commands.saveDiagram,
    addLibraryItem,
    updateLibraryItem,
  });

  useEffect(() => {
    setResizingSize(interactions.resizing);
  }, [interactions.resizing]);

  useEffect(() => {
    setResizingFrameSize(interactions.resizingFrame);
  }, [interactions.resizingFrame]);

  const cardPoint = (id: string) =>
    interactions.movingItems?.get(id) ?? cardPositions.get(id);
  const mapOrigin = (id: string) =>
    interactions.movingItems?.get(id) ?? mapOrigins.get(id) ?? { x: 0, y: 0 };

  function linkAnchor(id: string): Point | undefined {
    const p = cardPoint(id);
    if (p) return { x: p.x + sizes.get(id)!.w / 2, y: p.y + sizes.get(id)!.h / 2 };
    const mapItem = mapItems.find((m) => m.id === id);
    if (!mapItem) return undefined;
    const origin = mapOrigin(id);
    const activeNodes =
      interactions.movingNode?.itemId === id
        ? mapItem.studio.nodes.map((n) =>
            n.id === interactions.movingNode!.nodeId
              ? moveConcept(n, interactions.movingNode!.point, interactions.movingNode!.body)
              : n,
          )
        : mapItem.studio.nodes;
    const b = getMapBounds(activeNodes, origin, mapItem.studio.cards);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

  const activeMap = selectedNode ? mapItems.find((m) => m.id === selectedNode.itemId) : undefined;
  const activeConcept = activeMap?.studio.nodes.find((n) => n.id === selectedNode?.nodeId);
  const stepPx = gridStep(view.zoom) * view.zoom;
  const isDrawing = tool === "pen" || tool === "highlighter";
  const itemTool: "select" | "marquee" | "pan" | "link" =
    presenting || isDrawing ? "pan" : tool;
  const currentSlide = orderedFrameSlides[slideIndex];

  return {
    root,
    state,
    boardHistory,
    size,
    tool,
    source,
    query,
    page,
    side,
    footer,
    activeSheet,
    note,
    focused,
    view,
    movingItems: interactions.movingItems,
    guides: interactions.guides,
    marqueeBox: interactions.marqueeBox,
    settingsOpen,
    contextMenu,
    presenting,
    slideIndex,
    currentSlide,
    templatesOpen,
    aiOpen,
    timerOpen,
    voting,
    drawTone,
    drawWidth,
    activeStroke: interactions.activeStroke,
    smooth,
    movingNode: interactions.movingNode,
    selectedNode,
    moveByClick,
    boardLayout,
    gridMode,
    miniOpen,
    searching,
    visible,
    selectedSet,
    regularItems,
    frameItems,
    cardItems,
    mapItems,
    sizes,
    boardObjects,
    selectedObjects,
    orderedFrameSlides,
    frameMemberCounts,
    allBoxes,
    activeMap,
    activeConcept,
    stepPx,
    isDrawing,
    itemTool,
    historyRef,
    cardPoint,
    mapOrigin,
    linkAnchor,
    setSide,
    setFooter,
    selectSheet,
    write,
    focus,
    move,
    setSettingsOpen,
    setContextMenu,
    setPresenting,
    setTemplatesOpen,
    setAiOpen,
    setTimerOpen,
    setVoting,
    setDrawTone,
    setDrawWidth,
    setSmooth,
    setSelectedNode,
    setSelectedIds,
    setMoveByClick,
    connect,
    search,
    measure,
    choose,
    patchBoardLayout,
    zoom,
    selectItem,
    activate,
    addLibraryItem,
    updateLibraryItem,
    frameBoxes,
    handleContextMenu: interactions.handleContextMenu,
    startPointer: interactions.startPointer,
    placeSelectionByClick: interactions.placeSelectionByClick,
    slidePointer: interactions.slidePointer,
    releasePointer: interactions.releasePointer,
    ...commands,
  };
}
