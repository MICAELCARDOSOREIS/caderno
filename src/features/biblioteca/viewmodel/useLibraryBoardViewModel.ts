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
  BoardKindFilter,
  BoardLinkMeta,
  BoardMode,
  BoardObject,
  BoardTool,
  BoardView,
  Box,
  FrameProgress,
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
import { materialsForMode, modeForItem } from "../usecase/boardMode";
import { matches } from "../usecase/libraryCatalog";
import { getMapBounds } from "../usecase/mapGeometry";
import { buildBlockItem } from "../usecase/workspaceBlocks";
import type { BlockKind } from "@/shared/lib/workspace-block";
import { scaledBox } from "../usecase/boardTransform";
import { useObjectTransform } from "./useObjectTransform";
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
    onExport?: (format: "md" | "png", frameId?: string) => void;
  },
  boardUseCases: IBoardUseCases = defaultBoardUseCases,
) {
  const { documentItem, items:allItems, pageId, read, open } = params;
  const [section,setSection]=useState("");
  const sections=documentItem.layout?.sections??[];
  const activeSection=sections.includes(section)?section:"";
  const items=useMemo(()=>allItems.filter(item=>(item.layout?.section??"")===activeSection),[allItems,activeSection]);
  const {
    state,
    toggleLink,
    addLibraryItem: addItem,
    updateLibraryItem,
    deleteLibraryItem,
    addTask,
    addGoal,
    triggerActionCue,
  } = useCaderno();
  const addLibraryItem:typeof addItem = draft=>addItem(activeSection?{...draft,layout:{...draft.layout,section:activeSection}}:draft);
  const boardHistory = useBoardHistory(documentItem.id, boardUseCases);
  const root = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ x: 960, y: 640 });
  const [tool, setTool] = useState<BoardTool>("select");
  const [source, connect] = useState("");
  const [query, search] = useState("");
  const [mode, setMode] = useState<BoardMode>(() => modeForItem(documentItem));
  const [documentTools, setDocumentTools] = useState<HTMLDivElement | null>(null);
  const [camera, move] = useState<BoardView>();
  const cameraRef = useRef<BoardView | undefined>(camera);
  cameraRef.current = camera;
  const transform = useObjectTransform(updateLibraryItem, move);
  const scopedItems = useMemo(
    () => tool === "link" && mode === "planning" ? items : materialsForMode(items, mode, state.links),
    [items, mode, tool, state.links],
  );
  const page = mode === "documents" ? scopedItems.find(item => item.id === pageId && item.studio?.kind === "page") : undefined;
  const [side, setSide] = useState<HTMLDivElement | null>(null);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const [selectedSheet, selectSheet] = useState(pageId);
  const [note, write] = useState<MarkDraft>();
  const [focusId, focus] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<Point | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [voting, setVoting] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [importMdOpen, setImportMdOpen] = useState(false);
  const [toneFilter, setToneFilter] = useState<BoardMark["tone"] | "">("");
  const [kindFilter, setKindFilter] = useState<BoardKindFilter>("all");
  const matchCursorRef = useRef(0);
  const [drawTone, setDrawTone] = useState<BoardMark["tone"]>("done");
  const [drawWidth, setDrawWidth] = useState(4.5);
  const [smooth, setSmooth] = useState(false);
  const presentingRef = useRef(false);
  presentingRef.current = presenting;
  const [selectedNode, setSelectedNode] = useState<{ itemId: string; nodeId: string } | null>(
    null,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedLink, setSelectedLink] = useState<{ key: string; from: string; to: string } | null>(
    null,
  );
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
  const hasVisualFilter = searching || toneFilter !== "" || kindFilter !== "all";
  const visible = useMemo(
    () =>
      scopedItems
        .filter((i) => {
          if (!matches(i, query)) return false;
          if (toneFilter && i.mark?.tone !== toneFilter) return false;
          if (kindFilter === "notes") return Boolean(i.sticky && !isBoardFrame(i));
          if (kindFilter === "frames") return isBoardFrame(i);
          if (kindFilter === "maps") return isMapItem(i) || isMermaidItem(i);
          if (kindFilter === "structured") {
            return (
              isTableItem(i) ||
              isKanbanItem(i) ||
              isTimelineItem(i) ||
              isBoardDocument(i) ||
              i.studio?.kind === "page"
            );
          }
          return true;
        })
        .map((item) =>
          transform.preview?.id === item.id ? { ...item, ...transform.preview.patch } : item,
        ),
    [scopedItems, query, toneFilter, kindFilter, transform.preview],
  );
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

  const mainIsMap = isMapItem(documentItem) && visibleIds.has(documentItem.id);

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
      scaledBox(main, {
        x: bounds.x,
        y: bounds.y - MAP_HEADER_HEIGHT - 10,
        w: bounds.w,
        h: bounds.h + MAP_HEADER_HEIGHT + 10,
      }),
    ];
  }, [mainIsMap, mapItems, documentItem.id]);

  const measure = useCallback((id: string, value: number) => {
    setHeights((old) => (old[id] === value ? old : { ...old, [id]: value }));
  }, []);

  const naturalSizes = useMemo(
    () =>
      new Map(
        regularItems.map((item) => {
          if (item.block) return [item.id, {w:660,h:455}];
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

  const sizes = useMemo(() => new Map(regularItems.map(item => {
    const { w, h } = scaledBox(item, {x:0, y:0, ...naturalSizes.get(item.id)!});
    return [item.id, {w,h}];
  })), [regularItems, naturalSizes]);

  const columns = Math.max(
    1,
    Math.min(
      4,
      Math.floor(size.x / 304),
      Math.ceil(Math.sqrt(Math.max(1, regularItems.length))),
    ),
  );
  const autoArrange = searching || (mode==="planning" && tool==="link");
  const cardPositions = useMemo(
    () => layoutCards(regularItems, columns, autoArrange, mainMapReserved, sizes),
    [regularItems, columns, autoArrange, mainMapReserved, sizes],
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
        origins.set(item.id, !autoArrange && item.position ? item.position : { x: 0, y: 0 });
        continue;
      }
      if (!autoArrange && item.position) {
        origins.set(item.id, item.position);
        continue;
      }
      const localBounds = getMapBounds(item.studio.nodes, { x: 0, y: 0 }, item.studio.cards);
      const origin = { x: baseX - localBounds.x, y: nextY - localBounds.y };
      origins.set(item.id, origin);
      nextY += scaledBox(item, localBounds).h + MAP_HEADER_HEIGHT + 64;
    }
    return origins;
  }, [mapItems, regularItems.length, cardPositions, documentItem.id, autoArrange, sizes]);

  const boardObjects = useMemo<BoardObject[]>(() => {
    const list: BoardObject[] = [];
    for (const item of regularItems) {
      const origin = cardPositions.get(item.id);
      if (!origin) continue;
      const rawBox = { ...origin, ...naturalSizes.get(item.id)! };
      list.push({ item, origin, rawBox, box: scaledBox(item, rawBox) });
    }
    for (const item of mapItems) {
      const origin = mapOrigins.get(item.id) ?? { x: 0, y: 0 };
      const bounds = getMapBounds(item.studio.nodes, origin, item.studio.cards);
      const rawBox = {
        x: bounds.x - Math.max(0, 480 - bounds.w) / 2,
        y: bounds.y - MAP_HEADER_HEIGHT - 10,
        w: Math.max(480, bounds.w),
        h: bounds.h + MAP_HEADER_HEIGHT + 10,
      };
      list.push({ item, origin, rawBox, box: scaledBox(item, rawBox) });
    }
    return list;
  }, [regularItems, cardPositions, mapItems, mapOrigins, naturalSizes]);
  const objectById = useMemo(() => new Map(boardObjects.map(o => [o.item.id, o])), [boardObjects]);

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

  const frameProgress = useMemo(() => {
    const map = new Map<string, FrameProgress>();
    for (const obj of boardObjects) {
      if (!isBoardFrame(obj.item)) continue;
      map.set(obj.item.id, boardUseCases.computeFrameProgress(boardObjects, obj.box));
    }
    return map;
  }, [boardObjects, boardUseCases]);

  const allBoxes = useMemo(() => boardObjects.map(o => o.box), [boardObjects]);

  const hasSheet = regularItems.some(isBoardDocument);
  const home = frameBoxes(
    allBoxes,
    size,
    mainIsMap || hasSheet || !!mapItems.length || regularItems.some((i) => i.sticky || i.block || i.layout?.scale || i.layout?.angle),
  );
  if (activeSheet && home.zoom < 0.32) {
    const first = allBoxes[regularItems.indexOf(activeSheet)];
    home.zoom = Math.min(0.32, (size.x - 40) / first.w);
    home.x = (size.x - first.w * home.zoom) / 2 - first.x * home.zoom;
    home.y = (size.x <= 660 ? 120 : 88) - first.y * home.zoom;
  }
  if (!mapItems.length && !hasSheet && !regularItems.some((i) => i.sticky || i.block || i.layout?.scale || i.layout?.angle)) {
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

  const previousIds = useRef(new Set(allItems.map(item => item.id)));
  useEffect(() => {
    const added = allItems.find(item => !previousIds.current.has(item.id));
    previousIds.current = new Set(allItems.map(item => item.id));
    if (added && activeSection && !added.layout?.section && added.boardId===documentItem.id) {
      updateLibraryItem(added.id,{layout:{...added.layout,section:activeSection}});
    }
    if (added && !added.studio && !added.sticky && modeForItem(added) !== mode) {
      setMode(modeForItem(added));
      setTool("select");
      setSelectedIds([]);
      setSelectedNode(null);
      setAiOpen(false);
    }
  }, [allItems, mode, activeSection,documentItem.id,updateLibraryItem]);

  const newest = items[1]?.id;
  useEffect(() => {
    search("");
    if (!cameraRef.current) move(undefined);
    connect("");
  }, [newest]);

  function choose(next: BoardTool) {
    setMoveByClick(false);
    setTool(next);
    connect("");
    setSelectedNode(null);
    setSelectedLink(null);
    setContextMenu(null);
    if (next === "link" || next === "pan" || next === "eraser" || next === "pen" || next === "highlighter") {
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

  function updateLinkMeta(key: string, patch: BoardLinkMeta | null) {
    const current = { ...(documentItem.layout?.linkMeta ?? {}) };
    const merged = patch ? { ...current[key], ...patch } : {};
    if (
      !patch ||
      (!merged.label?.trim() && (!merged.style || merged.style === "dashed") && !merged.arrow)
    ) {
      delete current[key];
    } else {
      current[key] = {
        ...(merged.label ? { label: merged.label } : {}),
        ...(merged.style ? { style: merged.style } : {}),
        ...(merged.arrow ? { arrow: true } : {}),
      };
    }
    patchBoardLayout({ linkMeta: Object.keys(current).length ? current : undefined });
  }

  function removeSelectedLink() {
    if (!selectedLink) return;
    toggleLink(selectedLink.from, selectedLink.to);
    updateLinkMeta(selectedLink.key, null);
    setSelectedLink(null);
  }

  function exportMarkdown(frameId?: string) {
    return boardUseCases.exportBoardToMarkdown(documentItem, boardObjects, frameId);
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
    setSelectedLink(null);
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
    if (item.sticky && item.mark && item.mark.kind !== "nota") {
      selectItem(item.id, false);
    } else if (item.sticky) {
      write({ ...item, title: item.title === "Sem título" ? "" : item.title });
    } else if (item.studio?.kind === "page") read(item.id);
    else open(item.id);
  }

  const historyRef = useRef(new Map<string, { undo: Diagram[]; redo: Diagram[] }>());

  const commands = useBoardCommands({
    boardUseCases,
    documentId: documentItem.id,
    documentItem,
    items: visible,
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
    hasManualCamera: () => Boolean(cameraRef.current),
    addTask,
    addGoal,
    triggerActionCue,
    onExport: params.onExport,
  });

  const interactions = useBoardInteractions({
    root,
    documentId: documentItem.id,
    items: visible,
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
    deleteLibraryItem,
    addLibraryItem,
    updateLibraryItem,
    onToggleCommandPalette: () => setPaletteOpen((prev) => !prev),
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

  function linkBox(id: string): Box | undefined {
    const p = cardPoint(id);
    if (p) {
      const dims = sizes.get(id);
      if (dims) return { x: p.x, y: p.y, w: dims.w, h: dims.h };
    }
    const mapItem = mapItems.find((m) => m.id === id);
    if (!mapItem) return undefined;
    const origin = mapOrigin(id);
    const obj = objectById.get(id);
    if (!obj) return undefined;
    return {
      x: obj.box.x + origin.x - obj.origin.x,
      y: obj.box.y + origin.y - obj.origin.y,
      w: obj.box.w,
      h: obj.box.h,
    };
  }

  function focusNextMatch() {
    if (!boardObjects.length) return;
    const idx = matchCursorRef.current % boardObjects.length;
    matchCursorRef.current = idx + 1;
    const target = boardObjects[idx];
    setSelectedIds([target.item.id]);
    setSmooth(true);
    move(frameBoxes([target.box], size, true));
  }

  const linkedBadgeByItemId = useMemo(() => {
    const badges = new Map<string, string>();
    const tasksById = new Map(state.tasks.map((t) => [t.id, t]));
    const goalsById = new Map(state.goals.map((g) => [g.id, g]));
    for (const item of visible) {
      if (item.layout?.linkedTaskId) {
        const task = tasksById.get(item.layout.linkedTaskId);
        if (task) {
          badges.set(item.id, task.completed ? "Agenda · Concluída" : "Agenda · Pendente");
          continue;
        }
      }
      if (item.layout?.linkedGoalId) {
        const goal = goalsById.get(item.layout.linkedGoalId);
        if (goal) {
          badges.set(item.id, `Meta · ${goal.current}/${goal.target}`);
        }
      }
    }
    return badges;
  }, [visible, state.tasks, state.goals]);

  function linkAnchor(id: string): Point | undefined {
    const p = cardPoint(id);
    if (p) return { x: p.x + sizes.get(id)!.w / 2, y: p.y + sizes.get(id)!.h / 2 };
    const mapItem = mapItems.find((m) => m.id === id);
    if (!mapItem) return undefined;
    const origin = mapOrigin(id);
    const obj = objectById.get(id)!;
    return { x: obj.box.x + obj.box.w / 2 + origin.x - obj.origin.x,
      y: obj.box.y + obj.box.h / 2 + origin.y - obj.origin.y };
  }

  function changeMode(next: BoardMode) {
    if (mode === next) return;
    setMode(next);
    choose("select");
    setSelectedIds([]);
    setSettingsOpen(false);
    setAiOpen(false);
    setVoting(false);
    setSlideIndex(0);
    focus("");
    search("");
    move(undefined);
  }

  function switchSection(name:string,transfer=false){
    if(!sections.includes(name)&&name){
      if(sections.length>=50)return;
      updateLibraryItem(documentItem.id,{layout:{...documentItem.layout,sections:[...sections,name]}});
    }
    if(transfer)for(const {item} of selectedObjects){
      if(item.id!==documentItem.id&&!item.layout?.locked)updateLibraryItem(item.id,{layout:{...item.layout,section:name}});
    }
    setSection(name);setSelectedIds([]);setSelectedNode(null);choose("select");
    focus("");search("");move(undefined);setAiOpen(false);selectSheet("");
  }

  function createBlock(kind: BlockKind, source?: LibraryItem) {
    changeMode(kind);
    choose("select");
    search("");
    const id = addLibraryItem(buildBlockItem(kind, documentItem.id, source));
    setSelectedIds([id]);
    move(undefined);
  }

  const activeMap = selectedNode ? mapItems.find((m) => m.id === selectedNode.itemId) : undefined;
  const activeConcept = activeMap?.studio.nodes.find((n) => n.id === selectedNode?.nodeId);
  const stepPx = gridStep(view.zoom) * view.zoom;
  const isDrawing = tool === "pen" || tool === "highlighter";
  const itemTool: "select" | "marquee" | "pan" | "link" =
    presenting || isDrawing || tool === "eraser" ? "pan" : tool;
  const currentSlide = orderedFrameSlides[slideIndex];

  return {
    root,
    sections, activeSection, switchSection, boardId:documentItem.id,
    mode, changeMode, createBlock, documentTools, setDocumentTools, transform, naturalSizes, objectById,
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
    lasso: interactions.lasso,
    settingsOpen,
    contextMenu,
    presenting,
    slideIndex,
    currentSlide,
    templatesOpen,
    aiOpen,
    timerOpen,
    voting,
    paletteOpen,
    importMdOpen,
    toneFilter,
    kindFilter,
    hasVisualFilter,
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
    frameProgress,
    linkedBadgeByItemId,
    selectedLink,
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
    linkBox,
    focusNextMatch,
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
    setPaletteOpen,
    setImportMdOpen,
    setToneFilter,
    setKindFilter,
    setDrawTone,
    setDrawWidth,
    setSmooth,
    setSelectedNode,
    setSelectedIds,
    setSelectedLink,
    updateLinkMeta,
    removeSelectedLink,
    exportMarkdown,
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
