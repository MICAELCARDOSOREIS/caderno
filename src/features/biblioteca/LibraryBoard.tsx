import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  BoxSelect,
  CalendarRange,
  Ellipsis,
  FilePlus2,
  FileText,
  Frame,
  GitBranch,
  GripHorizontal,
  Hand,
  Highlighter,
  Kanban,
  LayoutTemplate,
  Link2,
  List,
  Lock,
  Maximize,
  Minus,
  MousePointer2,
  Network,
  Paperclip,
  PenTool,
  Plus,
  Search,
  Shapes,
  Sparkles,
  StickyNote,
  Table2,
  ThumbsUp,
  Timer,
  Type,
  Workflow,
  X,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import {
  newBoardKanban,
  newBoardTable,
  newBoardTimeline,
  newDiagram,
  studioText,
  type BoardLayout,
  type BoardMark,
  type Diagram,
} from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import { newSheet } from "@/shared/ui/studio/PageEditor";
import { Studio } from "@/shared/ui/studio/Studio";
import { BoardAiPanel, type BoardAiResult } from "./BoardAiPanel";
import { BoardActions, BoardControls, MiniMap, type BoardCommand } from "./BoardControls";
import { BoardDocument, isBoardDocument, limitWidth, sheetHeader, sheetWidth } from "./BoardDocument";
import { BoardFrame, isBoardFrame, limitFrameSize } from "./BoardFrame";
import { BoardKanban, isKanbanItem, kanbanSize } from "./BoardKanban";
import { BoardMapGroup, MapConnectBar, type MapLibraryItem } from "./BoardMap";
import { MarkContent, MarkEditor, markSize, type MarkDraft } from "./BoardMarks";
import { BoardMermaid, isMermaidItem, mermaidSize } from "./BoardMermaid";
import {
  BoardSketch,
  DrawOptionsBar,
  createSketchFromStroke,
  isSketchItem,
  pointsToPath,
  strokeColor,
} from "./BoardSketch";
import { BoardTable, isTableItem, tableSize } from "./BoardTable";
import { BoardTemplatesModal } from "./BoardTemplatesModal";
import { BoardTimeline, isTimelineItem, timelineSize } from "./BoardTimeline";
import { BoardTimer } from "./BoardTimer";
import { buildTemplateItems, type TemplateId } from "./boardTemplates";
import { DEFAULT_MERMAID_CODE } from "./mermaidParser";
import {
  alignDrag,
  arrange,
  enclosing,
  expandSelection,
  gridStep,
  intersects,
  type BoardObject,
  type Guides,
} from "./boardLayout";
import { matches, percent } from "./library";
import {
  MAP_HEADER_HEIGHT,
  getMapBounds,
  moveConcept,
  nextConceptPosition,
  siblingConceptPosition,
  type Box,
  type Point,
} from "./mapGeometry";
import { readerLabel } from "./readerLinks";
import { useBoardHistory } from "./useBoardHistory";
import s from "./board.module.css";

type View = Point & { zoom: number };
type Tool = "select" | "marquee" | "pan" | "link" | "pen" | "highlighter";
type GridMode = NonNullable<BoardLayout["grid"]>;

type Props = {
  documentItem: LibraryItem;
  items: LibraryItem[];
  read: (id: string) => void;
  open: (id: string) => void;
  pageId: string;
  closePage: () => void;
  options: (id: string) => void;
  add: () => void;
  catalog: () => void;
};

type DragState =
  | { kind: "resize"; pointer: number; start: Point; itemId: string; width: number; moved: boolean; latest?: number }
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
  | { kind: "marquee"; pointer: number; start: Point; current: Point; additive: boolean; moved: boolean }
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

const width = 256;
const height = 186;
const tools = [
  ["select", MousePointer2, "Selecionar"],
  ["marquee", BoxSelect, "Selecionar área"],
  ["pan", Hand, "Mover quadro"],
  ["link", Link2, "Conectar materiais"],
] as const;

function isMapItem(item: LibraryItem): item is MapLibraryItem {
  return item.studio?.kind === "map";
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("input,textarea,select,[contenteditable='true'],[contenteditable='']"));
}

function containsBox(outer: Box, inner: Box) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

function layoutCards(
  items: LibraryItem[],
  columns: number,
  searching: boolean,
  reservedBoxes: Box[],
  sizes: Map<string, { w: number; h: number }>,
) {
  const placed = new Map<string, Point>();
  const occupied = [...reservedBoxes];
  const baseY = reservedBoxes.length ? Math.max(...reservedBoxes.map(b => b.y + b.h)) + 64 : 0;
  for (const item of items) {
    if (searching || !item.position) continue;
    placed.set(item.id, item.position);
    occupied.push({ ...item.position, ...sizes.get(item.id)! });
  }
  let slot = 0;
  for (const item of items) {
    if (placed.has(item.id)) continue;
    const { w, h } = sizes.get(item.id)!;
    let box: Box;
    do {
      box = { x: (slot % columns) * 304, y: baseY + Math.floor(slot / columns) * 234, w, h };
      slot++;
    } while (
      occupied.some(
        b =>
          box.x < b.x + b.w + 24 &&
          box.x + w + 24 > b.x &&
          box.y < b.y + b.h + 24 &&
          box.y + h + 24 > b.y,
      )
    );
    placed.set(item.id, { x: box.x, y: box.y });
    occupied.push(box);
  }
  return placed;
}

function frame(boxes: Box[], size: Point, fit: boolean): View {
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
    (size.x - rail - 40) / (fit ? w : width),
    (size.y - inset - 84) / (fit ? h : height),
  );
  return {
    x: Math.max(rail + 20, (size.x + rail - w * zoom) / 2) - left * zoom,
    y: Math.max(inset, (size.y - h * zoom) / 2) - top * zoom,
    zoom,
  };
}

function freeSpotForMap(boxes: Box[]): Point {
  if (!boxes.length) return { x: 140, y: 120 };
  const minX = Math.min(...boxes.map(b => b.x));
  const maxY = Math.max(...boxes.map(b => b.y + b.h));
  return { x: Math.round(minX), y: Math.round(maxY + MAP_HEADER_HEIGHT + 56) };
}

export function LibraryBoard({
  documentItem,
  items,
  open,
  pageId,
  closePage,
  options,
  read,
  add,
  catalog,
}: Props) {
  const { state, toggleLink, addLibraryItem, updateLibraryItem, deleteLibraryItem } = useCaderno();
  const boardHistory = useBoardHistory(documentItem.id);
  const root = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ x: 960, y: 640 });
  const [tool, setTool] = useState<Tool>("select");
  const [source, connect] = useState("");
  const [query, search] = useState("");
  const page = items.find(item => item.id === pageId && item.studio?.kind === "page");
  const [side, setSide] = useState<HTMLDivElement | null>(null);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const [selectedSheet, selectSheet] = useState(pageId);
  const [note, write] = useState<MarkDraft>();
  const [focusId, focus] = useState("");
  const [camera, move] = useState<View>();
  const [movingItems, setMovingItems] = useState<Map<string, Point>>();
  const [guides, setGuides] = useState<Guides>({});
  const [marquee, setMarquee] = useState<{ start: Point; current: Point } | null>(null);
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
  const [activeStroke, setActiveStroke] = useState<Point[] | null>(null);
  const [smooth, setSmooth] = useState(false);
  const presentingRef = useRef(false);
  presentingRef.current = presenting;
  const [movingNode, setMovingNode] = useState<{
    itemId: string;
    nodeId: string;
    body: boolean;
    point: Point;
  }>();
  const [selectedNode, setSelectedNode] = useState<{ itemId: string; nodeId: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const drag = useRef<DragState | null>(null);

  const boardLayout: BoardLayout = documentItem.layout ?? {};
  const gridMode: GridMode = boardLayout.grid ?? "dots";
  const snapEnabled = boardLayout.snap !== false;
  const miniOpen = boardLayout.mini !== false;

  const searching = !!query.trim();
  const visible = useMemo(() => items.filter(i => matches(i, query)), [items, query]);
  const visibleIds = useMemo(() => new Set(visible.map(i => i.id)), [visible]);
  const selectedSet = useMemo(
    () => new Set(selectedIds.filter(id => visibleIds.has(id))),
    [selectedIds, visibleIds],
  );

  const regularItems = useMemo(() => visible.filter(i => !isMapItem(i)), [visible]);
  const frameItems = useMemo(() => regularItems.filter(isBoardFrame), [regularItems]);
  const cardItems = useMemo(() => regularItems.filter(i => !isBoardFrame(i)), [regularItems]);
  const mapItems = useMemo(() => visible.filter(isMapItem), [visible]);
  const activeSheet =
    regularItems.find(item => item.id === selectedSheet && isBoardDocument(item)) ??
    regularItems.find(isBoardDocument);
  useEffect(() => {
    selectSheet(pageId);
  }, [pageId]);
  const mainIsMap = isMapItem(documentItem);

  const mainMapReserved = useMemo(() => {
    if (!mainIsMap) return [] as Box[];
    const main = mapItems.find(m => m.id === documentItem.id);
    if (!main) return [] as Box[];
    const bounds = getMapBounds(main.studio.nodes, main.position ?? { x: 0, y: 0 }, main.studio.cards);
    return [
      {
        x: bounds.x,
        y: bounds.y - MAP_HEADER_HEIGHT - 10,
        w: bounds.w,
        h: bounds.h + MAP_HEADER_HEIGHT + 10,
      },
    ];
  }, [mainIsMap, mapItems, documentItem.id]);

  const [heights, setHeights] = useState<Record<string, number>>({});
  const [resizing, setResizing] = useState<{ id: string; width: number }>();
  const [resizingFrame, setResizingFrame] = useState<{ id: string; size: { w: number; h: number } }>();
  const measure = useCallback((id: string, value: number) => {
    setHeights(old => (old[id] === value ? old : { ...old, [id]: value }));
  }, []);

  const sizes = useMemo(
    () =>
      new Map(
        regularItems.map(item => {
          if (isBoardFrame(item)) {
            const frameDim = resizingFrame?.id === item.id ? resizingFrame.size : item.layout!.frame!;
            return [item.id, frameDim];
          }
          if (isSketchItem(item)) {
            return [item.id, { w: item.studio.w, h: item.studio.h }];
          }
          if (isMermaidItem(item)) {
            return [item.id, mermaidSize(item, false)];
          }
          if (isTableItem(item)) {
            return [item.id, tableSize(item)];
          }
          if (isKanbanItem(item)) {
            return [item.id, kanbanSize(item)];
          }
          if (isTimelineItem(item)) {
            return [item.id, timelineSize(item)];
          }
          const w = resizing?.id === item.id ? resizing.width : item.sheetWidth ?? sheetWidth;
          return [
            item.id,
            isBoardDocument(item)
              ? { w, h: sheetHeader + ((heights[item.id] || 1040) * w) / sheetWidth }
              : item.sticky
                ? markSize(item.mark)
                : { w: width, h: height },
          ];
        }),
      ),
    [regularItems, heights, resizing, resizingFrame],
  );

  const columns = Math.max(
    1,
    Math.min(4, Math.floor(size.x / 304), Math.ceil(Math.sqrt(Math.max(1, regularItems.length)))),
  );
  const cardPositions = useMemo(
    () => layoutCards(regularItems, columns, searching, mainMapReserved, sizes),
    [regularItems, columns, searching, mainMapReserved, sizes],
  );

  const mapOrigins = useMemo(() => {
    const origins = new Map<string, Point>();
    let nextY = regularItems.length
      ? Math.max(...Array.from(cardPositions, ([id, p]) => p.y + sizes.get(id)!.h)) + MAP_HEADER_HEIGHT + 56
      : 0;
    const baseX = regularItems.length
      ? Math.min(...Array.from(cardPositions.values()).map(p => p.x))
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

  const cardPoint = (id: string) => movingItems?.get(id) ?? cardPositions.get(id);
  const mapOrigin = (id: string) => movingItems?.get(id) ?? mapOrigins.get(id) ?? { x: 0, y: 0 };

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
    () => boardObjects.filter(o => selectedSet.has(o.item.id)),
    [boardObjects, selectedSet],
  );

  const orderedFrameSlides = useMemo(
    () =>
      boardObjects
        .filter(o => isBoardFrame(o.item))
        .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x),
    [boardObjects],
  );

  const frameMemberCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const nonFrames = boardObjects.filter(o => !isBoardFrame(o.item));
    for (const obj of boardObjects) {
      if (!isBoardFrame(obj.item)) continue;
      const count = nonFrames.filter(other => containsBox(obj.box, other.box)).length;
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
      const bounds = getMapBounds(item.studio.nodes, mapOrigins.get(item.id) ?? { x: 0, y: 0 }, item.studio.cards);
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
  const home = frame(
    allBoxes,
    size,
    mainIsMap || hasSheet || !!mapItems.length || regularItems.some(i => i.sticky),
  );
  if (activeSheet && home.zoom < 0.32) {
    const first = allBoxes[regularItems.indexOf(activeSheet)];
    home.zoom = Math.min(0.32, (size.x - 40) / first.w);
    home.x = (size.x - first.w * home.zoom) / 2 - first.x * home.zoom;
    home.y = (size.x <= 660 ? 120 : 88) - first.y * home.zoom;
  }
  if (!mapItems.length && !hasSheet && !regularItems.some(i => i.sticky)) {
    const first = cardPositions.get(documentItem.id) ?? cardPositions.values().next().value;
    if (
      first &&
      (home.x + (first.x + width) * home.zoom > size.x ||
        home.y + (first.y + height) * home.zoom > size.y - 70)
    ) {
      home.x = (size.x - width * home.zoom) / 2 - first.x * home.zoom;
      home.y = (size.y - height * home.zoom) / 2 - first.y * home.zoom;
    }
  }
  const focused =
    focusId && focusId === activeSheet?.id ? allBoxes[regularItems.indexOf(activeSheet)] : undefined;
  if (focused) {
    home.zoom = Math.min(2, (size.x - 50) / focused.w, 960 / focused.w);
    home.x = (size.x - focused.w * home.zoom) / 2 - focused.x * home.zoom;
    home.y = (size.x <= 660 ? 125 : 80) - focused.y * home.zoom;
  }
  const view = camera ?? home;

  function linkAnchor(id: string): Point | undefined {
    const p = cardPoint(id);
    if (p) return { x: p.x + sizes.get(id)!.w / 2, y: p.y + sizes.get(id)!.h / 2 };
    const mapItem = mapItems.find(m => m.id === id);
    if (!mapItem) return undefined;
    const origin = mapOrigin(id);
    const activeNodes =
      movingNode?.itemId === id
        ? mapItem.studio.nodes.map(n =>
            n.id === movingNode.nodeId ? moveConcept(n, movingNode.point, movingNode.body) : n,
          )
        : mapItem.studio.nodes;
    const b = getMapBounds(activeNodes, origin, mapItem.studio.cards);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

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
      move(frame(allBoxes, size, true));
      return;
    }
    const clamped =
      ((slideIndex % orderedFrameSlides.length) + orderedFrameSlides.length) %
      orderedFrameSlides.length;
    move(frame([orderedFrameSlides[clamped].box], size, true));
  }, [presenting, slideIndex, size, orderedFrameSlides, allBoxes]);

  const newest = items[1]?.id;
  useEffect(() => {
    search("");
    move(undefined);
    connect("");
  }, [newest]);

  function choose(next: Tool) {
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

  function createMermaid() {
    const spot = freeSpotForMap(allBoxes);
    const id = addLibraryItem({
      title: "Diagrama Mermaid",
      type: "Documento",
      subtitle: "Diagrama Mermaid",
      content: DEFAULT_MERMAID_CODE,
      studio: { kind: "mermaid", code: DEFAULT_MERMAID_CODE },
      boardId: documentItem.id,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    move(undefined);
  }

  function createTableFromSelection() {
    const stickySelected = selectedObjects
      .map(o => o.item)
      .filter(i => i.sticky && !isBoardFrame(i));
    const studio = stickySelected.length
      ? newBoardTable(
          ["Título", "Conteúdo", "Status"],
          stickySelected.map(i => [
            i.title === "Sem título" ? "" : i.title,
            i.content ?? "",
            "Importado",
          ]),
        )
      : newBoardTable();
    const spot = freeSpotForMap(allBoxes);
    const id = addLibraryItem({
      title: stickySelected.length ? "Tabela de notas" : "Tabela",
      type: "Documento",
      subtitle: "Tabela do quadro",
      studio,
      content: studioText(studio),
      boardId: documentItem.id,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    move(undefined);
  }

  function createKanbanFromSelection() {
    const stickySelected = selectedObjects
      .map(o => o.item)
      .filter(i => i.sticky && !isBoardFrame(i));
    const studio = newBoardKanban(
      stickySelected.length
        ? stickySelected.map(i => ({
            id: crypto.randomUUID(),
            title: (i.title !== "Sem título" ? i.title : i.content?.slice(0, 60)) || "Nota",
            note: i.content,
            tone: i.mark?.tone ?? "work",
          }))
        : undefined,
    );
    const spot = freeSpotForMap(allBoxes);
    const id = addLibraryItem({
      title: "Quadro Kanban",
      type: "Documento",
      subtitle: "Kanban",
      studio,
      content: studioText(studio),
      boardId: documentItem.id,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    move(undefined);
  }

  function createTimeline() {
    const studio = newBoardTimeline();
    const spot = freeSpotForMap(allBoxes);
    const id = addLibraryItem({
      title: "Roadmap",
      type: "Documento",
      subtitle: "Linha do tempo",
      studio,
      content: studioText(studio),
      boardId: documentItem.id,
      position: spot,
    });
    choose("select");
    search("");
    setSelectedIds([id]);
    move(undefined);
  }

  function applyTemplate(templateId: TemplateId) {
    const spot = freeSpotForMap(allBoxes);
    const drafts = buildTemplateItems(templateId, documentItem.id, spot);
    const createdIds = drafts.map(draft => addLibraryItem(draft));
    choose("select");
    search("");
    if (createdIds.length) setSelectedIds([createdIds[0]]);
    move(undefined);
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
      .map(o => ({ obj: o, votes: o.item.layout?.votes ?? 0 }))
      .filter(entry => entry.votes > 0);
    if (!ranked.length) return;
    const maxVotes = Math.max(...ranked.map(r => r.votes));
    const top = ranked.filter(r => r.votes === maxVotes).map(r => r.obj);
    setSelectedIds(top.map(t => t.item.id));
    move(frame(top.map(t => t.box), size, true));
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
    const spot = freeSpotForMap(allBoxes);
    if (result.kind === "mindmap") {
      const data: Diagram = newDiagram(result.branches);
      data.cards = true;
      const id = addLibraryItem({
        title: result.title || "Mapa IA",
        studio: data,
        content: studioText(data),
        type: "Documento",
        subtitle: "Mapa mental",
        boardId: documentItem.id,
        position: spot,
      });
      setSelectedIds([id]);
      move(undefined);
      return;
    }
    if (result.kind === "mermaid") {
      const id = addLibraryItem({
        title: result.title || "Fluxograma IA",
        studio: { kind: "mermaid", code: result.code },
        content: result.code,
        type: "Documento",
        subtitle: "Diagrama Mermaid",
        boardId: documentItem.id,
        position: spot,
      });
      setSelectedIds([id]);
      move(undefined);
      return;
    }
    if (result.kind === "summary") {
      const id = addLibraryItem({
        title: result.title || "Resumo IA",
        content: result.content,
        sticky: true,
        mark: { kind: "nota", tone: "focus" },
        type: "Documento",
        subtitle: "Nota do quadro",
        boardId: documentItem.id,
        position: spot,
      });
      setSelectedIds([id]);
      move(undefined);
      return;
    }
    if (result.kind === "cluster") {
      let cursorX = Math.round(spot.x);
      const baseY = Math.round(spot.y);
      const createdFrameIds: string[] = [];
      for (const group of result.groups) {
        const groupId = crypto.randomUUID();
        const cols = Math.max(1, Math.min(2, group.itemIds.length));
        const rows = Math.ceil(group.itemIds.length / cols);
        const frameW = Math.max(280, cols * 212 + 48);
        const frameH = Math.max(260, rows * 212 + 76);
        const frameId = addLibraryItem({
          title: group.title,
          type: "Documento",
          subtitle: "Moldura",
          content: "",
          sticky: true,
          boardId: documentItem.id,
          position: { x: cursorX, y: baseY },
          mark: { kind: "retângulo", tone: "work" },
          layout: { frame: { w: frameW, h: frameH } },
        });
        createdFrameIds.push(frameId);
        group.itemIds.forEach((itemId, idx) => {
          const item = items.find(i => i.id === itemId);
          if (!item || item.layout?.locked) return;
          updateLibraryItem(itemId, {
            position: {
              x: cursorX + 24 + (idx % cols) * 212,
              y: baseY + 52 + Math.floor(idx / cols) * 212,
            },
            layout: { ...item.layout, group: groupId },
          });
        });
        cursorX += frameW + 40;
      }
      if (createdFrameIds.length) setSelectedIds(createdFrameIds);
      move(undefined);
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
    const expanded = expandSelection(boardObjects, [id], false).map(o => o.item.id);
    setSelectedIds(prev => {
      if (!additive) return expanded;
      const next = new Set(prev);
      const already = expanded.every(memberId => next.has(memberId));
      for (const memberId of expanded) {
        if (already) next.delete(memberId);
        else next.add(memberId);
      }
      return [...next];
    });
  }

  function createFrame(wrapSelection = false) {
    const frameIndex = frameItems.length + 1;
    let position: Point;
    let frameSize = { w: 620, h: 420 };

    const targets = wrapSelection
      ? selectedObjects.filter(o => !isBoardFrame(o.item))
      : [];

    if (targets.length) {
      const box = enclosing(targets.map(t => t.box));
      const padX = 36;
      const padTop = 52;
      const padBottom = 36;
      position = { x: Math.round(box.x - padX), y: Math.round(box.y - padTop) };
      frameSize = limitFrameSize(box.w + padX * 2, box.h + padTop + padBottom);
    } else {
      const spot = freeSpotForMap(allBoxes);
      position = { x: Math.round(spot.x), y: Math.round(spot.y) };
    }

    const id = addLibraryItem({
      title: `Moldura ${frameIndex}`,
      type: "Documento",
      subtitle: "Moldura",
      content: "",
      sticky: true,
      boardId: documentItem.id,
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
    const groupRemap = new Map<string, string>();
    const createdIds: string[] = [];
    for (const obj of selectedObjects) {
      const { item, origin } = obj;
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
              nodes: item.studio.nodes.map(n => ({
                ...n,
                bodyOffset: n.bodyOffset ? { ...n.bodyOffset } : undefined,
              })),
              edges: item.studio.edges.map(e => ({ ...e })),
            }
          : item.studio.kind === "page"
            ? {
                ...item.studio,
                blocks: item.studio.blocks.map(b => ({
                  ...b,
                  id: crypto.randomUUID(),
                  cells: b.cells?.map(row => [...row]),
                })),
              }
            : item.studio.kind === "sketch"
              ? {
                  ...item.studio,
                  strokes: item.studio.strokes.map(st => ({
                    ...st,
                    id: crypto.randomUUID(),
                    points: st.points.map(pt => [pt[0], pt[1]] as [number, number]),
                  })),
                }
              : item.studio.kind === "table"
                ? {
                    ...item.studio,
                    columns: [...item.studio.columns],
                    rows: item.studio.rows.map(r => [...r]),
                  }
                : item.studio.kind === "kanban"
                  ? {
                      ...item.studio,
                      columns: item.studio.columns.map(c => ({
                        ...c,
                        id: crypto.randomUUID(),
                        cards: c.cards.map(card => ({ ...card, id: crypto.randomUUID() })),
                      })),
                    }
                  : item.studio.kind === "timeline"
                    ? {
                        ...item.studio,
                        milestones: item.studio.milestones.map(m => ({
                          ...m,
                          id: crypto.randomUUID(),
                        })),
                      }
                    : { ...item.studio }
        : undefined;

      const { id: _ignoredId, addedLabel: _ignoredLabel, ...rest } = item;
      void _ignoredId;
      void _ignoredLabel;
      const newId = addLibraryItem({
        ...rest,
        boardId: documentItem.id,
        position: { x: Math.round(origin.x + 28), y: Math.round(origin.y + 28) },
        layout: clonedLayout && Object.keys(clonedLayout).length ? clonedLayout : undefined,
        mark: item.mark ? { ...item.mark } : undefined,
        studio: clonedStudio,
      });
      createdIds.push(newId);
    }
    move(view);
    setSelectedIds(createdIds);
  }

  function focusSlide(index: number) {
    setSmooth(true);
    if (!orderedFrameSlides.length) {
      move(frame(allBoxes, size, true));
      return;
    }
    const clamped = ((index % orderedFrameSlides.length) + orderedFrameSlides.length) % orderedFrameSlides.length;
    setSlideIndex(clamped);
    move(frame([orderedFrameSlides[clamped].box], size, true));
  }

  function runCommand(action: BoardCommand) {
    setContextMenu(null);
    switch (action) {
      case "center": {
        setSmooth(true);
        if (selectedObjects.length) move(frame(selectedObjects.map(o => o.box), size, true));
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
        const anyLocked = selectedObjects.some(o => o.item.layout?.locked);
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
          o => o.item.id !== documentItem.id && !o.item.layout?.locked,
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
        setSelectedIds(visible.map(i => i.id));
        break;
      }
      case "arrange": {
        if (!boardObjects.length) break;
        const nextPositions = arrange(boardObjects);
        for (const [id, point] of nextPositions) {
          updateLibraryItem(id, { position: { x: Math.round(point.x), y: Math.round(point.y) } });
        }
        move(undefined);
        break;
      }
      case "fit": {
        setSmooth(true);
        move(frame(allBoxes, size, true));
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
    }
  }

  const history = useRef(new Map<string, { undo: Diagram[]; redo: Diagram[] }>());
  function saveDiagram(itemId: string, studio: Diagram, action?: "undo" | "redo") {
    const previous = mapItems.find(item => item.id === itemId)?.studio;
    if (!previous) return;
    const changes = history.current.get(itemId) ?? { undo: [], redo: [] };
    const next = action ? changes[action].pop() : studio;
    if (!next) return;
    const stack = action === "undo" ? changes.redo : changes.undo;
    stack.push(previous);
    if (stack.length > 40) stack.shift();
    if (!action) changes.redo = [];
    history.current.set(itemId, changes);
    updateLibraryItem(itemId, { studio: next, content: studioText(next) });
  }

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

  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || drag.current || !e.currentTarget.contains(e.target as Node)) return;
    setSmooth(false);
    setContextMenu(null);
    setSettingsOpen(false);
    const target = e.target as HTMLElement;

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
      const mapItem = mapItems.find(m => m.id === itemId);
      if (mapItem?.layout?.locked) return;
      const concept = mapItem?.studio.nodes.find(n => n.id === nodeId);
      if (!concept) return;
      drag.current = {
        kind: "node",
        pointer: e.pointerId,
        start: { x: e.clientX, y: e.clientY },
        body,
        origin: body ? concept.bodyOffset ?? { x: 0, y: 0 } : { x: concept.x, y: concept.y },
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
        const frameItem = items.find(i => i.id === itemId);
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
        const docItem = items.find(i => i.id === itemId);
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

      if (target.closest("[data-options],[data-editor],input,textarea,select,a,button:not([data-grip])"))
        return;

      const targetObj = boardObjects.find(o => o.item.id === itemId);
      if (!targetObj) return;
      if (targetObj.item.layout?.locked) {
        selectItem(itemId, e.shiftKey);
        return;
      }

      const seedIds = selectedSet.has(itemId) && selectedSet.size > 1 ? [...selectedSet] : [itemId];
      const members = expandSelection(boardObjects, seedIds, true).filter(m => !m.item.layout?.locked);
      if (!members.length) return;
      const memberSet = new Set(members.map(m => m.item.id));
      const groupBox = enclosing(members.map(m => m.box));
      const otherBoxes = boardObjects
        .filter(o => !memberSet.has(o.item.id))
        .map(o => o.box);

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

  function slide(e: PointerEvent<HTMLDivElement>) {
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
      )
        return;
      if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId);
      d.moved = true;
      d.current = current;
      setMarquee({ start: d.start, current });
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
      d.latest = limitWidth(d.width + (Math.abs(dx) >= Math.abs(dy) ? dx : dy * ratio) / view.zoom);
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
      const next = {
        x: Math.round(d.origin.x + dx / view.zoom),
        y: Math.round(d.origin.y + dy / view.zoom),
      };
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

  function release(e: PointerEvent<HTMLDivElement>) {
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
            boardId: documentItem.id,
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
            .filter(o => {
              if (isBoardFrame(o.item)) {
                const headerBox: Box = { x: o.box.x, y: o.box.y, w: o.box.w, h: 40 };
                return intersects(rect, headerBox) || containsBox(rect, o.box);
              }
              return intersects(rect, o.box);
            })
            .map(o => o.item.id);
          const expanded = expandSelection(boardObjects, hits, false).map(o => o.item.id);
          setSelectedIds(prev => (d.additive ? [...new Set([...prev, ...expanded])] : expanded));
        } else if (!d.additive) {
          setSelectedIds([]);
        }
        if (tool === "marquee") setTool("select");
      } else if (d.kind === "resize" && d.latest) {
        updateLibraryItem(d.itemId, { sheetWidth: d.latest });
      } else if (d.kind === "frame-resize" && d.latest) {
        const frameItem = items.find(i => i.id === d.itemId);
        updateLibraryItem(d.itemId, { layout: { ...frameItem?.layout, frame: d.latest } });
      } else if (d.kind === "node" && d.latest) {
        const mapItem = mapItems.find(m => m.id === d.itemId);
        if (mapItem) {
          saveDiagram(mapItem.id, {
            ...mapItem.studio,
            nodes: mapItem.studio.nodes.map(n =>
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

  function markPosition(mark: LibraryItem["mark"]) {
    const { w, h } = markSize(mark);
    const candidates = allBoxes.flatMap(b => [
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
      .find(p =>
        allBoxes.every(
          b =>
            p.x + w + 24 <= b.x ||
            b.x + b.w + 24 <= p.x ||
            p.y + h + 24 <= b.y ||
            b.y + b.h + 24 <= p.y,
        ),
      );
  }

  function createMap(cards: boolean) {
    const data: Diagram = newDiagram();
    const first = data.nodes[0];
    if (cards) {
      data.cards = true;
      const branches = [
        ["Ideia", "marrom", 360, -86],
        ["Ação", "azul", 360, 86],
        ["Revisar", "vermelho", -30, 160],
      ] as const;
      for (const [title, color, dx, dy] of branches) {
        const id = crypto.randomUUID();
        data.nodes.push({ id, title, text: "", color, x: first.x + dx, y: first.y + dy });
        data.edges.push({ id: crypto.randomUUID(), from: first.id, to: id, label: "" });
      }
    }
    const spot = freeSpotForMap(allBoxes);
    const bounds = getMapBounds(data.nodes, { x: 0, y: 0 }, cards);
    addLibraryItem({
      title: "Novo mapa",
      studio: data,
      content: studioText(data),
      type: "Documento",
      subtitle: "Mapa mental",
      boardId: documentItem.id,
      position: { x: spot.x - bounds.x, y: spot.y - bounds.y },
    });
    choose("select");
    search("");
    move(undefined);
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
    if (item.sticky) write({ ...item, title: item.title === "Sem título" ? "" : item.title });
    else if (item.studio?.kind === "page") read(item.id);
    else open(item.id);
  }

  const activeMap = selectedNode ? mapItems.find(m => m.id === selectedNode.itemId) : undefined;
  const activeConcept = activeMap?.studio.nodes.find(n => n.id === selectedNode?.nodeId);
  const stepPx = gridStep(view.zoom) * view.zoom;
  const isDrawing = tool === "pen" || tool === "highlighter";
  const itemTool: "select" | "marquee" | "pan" | "link" = presenting || isDrawing ? "pan" : tool;

  const marqueeBox = marquee
    ? {
        x: Math.min(marquee.start.x, marquee.current.x),
        y: Math.min(marquee.start.y, marquee.current.y),
        w: Math.abs(marquee.current.x - marquee.start.x),
        h: Math.abs(marquee.current.y - marquee.start.y),
      }
    : null;

  const currentSlide = orderedFrameSlides[slideIndex];

  return (
    <div className={s.desk} data-present={presenting}>
      <div className={s.boardRow}>
        <div className={s.workspace} data-page-open={!!page}>
          <div className={s.board} data-presenting={presenting} ref={root}>
            <h1 className="sr-only">Quadro de {documentItem.title}</h1>
            <div
              className={s.viewport}
              role="region"
              aria-label={"Quadro de " + documentItem.title}
              data-tool={presenting ? "pan" : tool}
              data-grid={gridMode}
              data-smooth={smooth}
              onContextMenu={handleContextMenu}
              onPointerDown={start}
              onPointerMove={slide}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={e => {
                // No toque, a captura implícita do cartão passa para o quadro ao iniciar o arrasto.
                if (e.target === e.currentTarget) release(e);
              }}
              onWheel={e => {
                if (!e.currentTarget.contains(e.target as Node)) return;
                if ((e.target as Element).closest("textarea") && !e.ctrlKey) return;
                setSmooth(false);
                if (focused && !e.ctrlKey && !e.metaKey) {
                  move({ ...view, y: view.y - e.deltaY });
                  return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top, false);
              }}
              style={{
                backgroundPosition: `${view.x}px ${view.y}px`,
                backgroundSize: `${stepPx}px ${stepPx}px`,
              }}
            >
              <div
                className={s.world}
                data-smooth={smooth}
                style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})` }}
              >
                {frameItems.map(item => {
                  const p = cardPoint(item.id)!;
                  const dims = sizes.get(item.id)!;
                  return (
                    <BoardFrame
                      key={item.id}
                      item={item}
                      point={p}
                      width={dims.w}
                      height={dims.h}
                      memberCount={frameMemberCounts.get(item.id) ?? 0}
                      tool={itemTool}
                      selected={
                        source === item.id || selectedSet.has(item.id) || Boolean(movingItems?.has(item.id))
                      }
                      onSelect={additive => selectItem(item.id, additive)}
                      onActivateLink={() => activate(item)}
                      onRename={title => updateLibraryItem(item.id, { title })}
                      onResize={nextSize => {
                        move(view);
                        updateLibraryItem(item.id, { layout: { ...item.layout, frame: nextSize } });
                      }}
                      onMoveKey={(dx, dy) => {
                        move(view);
                        const members = expandSelection(boardObjects, [item.id], true).filter(
                          m => !m.item.layout?.locked,
                        );
                        for (const member of members) {
                          updateLibraryItem(member.item.id, {
                            position: { x: member.origin.x + dx, y: member.origin.y + dy },
                          });
                        }
                      }}
                      onOptions={() => options(item.id)}
                    />
                  );
                })}

                <svg className={s.paths} width="1" height="1" aria-hidden="true">
                  {state.links?.map(({ from, to }) => {
                    if (!from.startsWith("lib:") || !to.startsWith("lib:")) return null;
                    const a = linkAnchor(from.slice(4));
                    const b = linkAnchor(to.slice(4));
                    if (!a || !b) return null;
                    const mid = (a.x + b.x) / 2;
                    return (
                      <path
                        data-link=""
                        key={from + to}
                        d={`M${a.x} ${a.y} C${mid} ${a.y},${mid} ${b.y},${b.x} ${b.y}`}
                      />
                    );
                  })}
                </svg>

                {mapItems.map(mapItem => (
                  <BoardMapGroup
                    key={mapItem.id}
                    item={mapItem}
                    origin={mapOrigin(mapItem.id)}
                    isMain={mapItem.id === documentItem.id}
                    tool={itemTool}
                    linkSelected={
                      source === mapItem.id ||
                      selectedSet.has(mapItem.id) ||
                      Boolean(movingItems?.has(mapItem.id))
                    }
                    onSelectMap={additive => selectItem(mapItem.id, additive)}
                    selectedNodeId={selectedNode?.itemId === mapItem.id ? selectedNode.nodeId : ""}
                    movingNode={movingNode?.itemId === mapItem.id ? movingNode : undefined}
                    onSelectNode={nodeId => {
                      setSelectedIds([]);
                      setSelectedNode({ itemId: mapItem.id, nodeId });
                    }}
                    onActivateLink={() => activate(mapItem)}
                    onRename={title => updateLibraryItem(mapItem.id, { title })}
                    onChange={studio => {
                      if (studio.cards !== mapItem.studio.cards) move(undefined);
                      saveDiagram(mapItem.id, studio);
                    }}
                    canUndo={!!history.current.get(mapItem.id)?.undo.length}
                    canRedo={!!history.current.get(mapItem.id)?.redo.length}
                    onHistory={action => saveDiagram(mapItem.id, mapItem.studio, action)}
                    onAlign={() => {
                      saveDiagram(mapItem.id, {
                        ...mapItem.studio,
                        nodes: mapItem.studio.nodes.map((n, i) => ({
                          ...n,
                          x: mapItem.studio.nodes[0].x + i * 310,
                          y: mapItem.studio.nodes[0].y,
                        })),
                      });
                      move(undefined);
                    }}
                    onAddConcept={() => {
                      move(undefined);
                      const ref =
                        (selectedNode?.itemId === mapItem.id
                          ? mapItem.studio.nodes.find(n => n.id === selectedNode.nodeId)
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
                    }}
                    onAddChild={parentId => {
                      const parent = mapItem.studio.nodes.find(n => n.id === parentId);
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
                          ...mapItem.studio.nodes.map(n =>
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
                    }}
                    onAddSibling={nodeId => {
                      const node = mapItem.studio.nodes.find(n => n.id === nodeId);
                      if (!node) return;
                      const parentEdge = mapItem.studio.edges.find(e => e.to === nodeId);
                      const parent = parentEdge
                        ? mapItem.studio.nodes.find(n => n.id === parentEdge.from)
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
                    }}
                    onOptions={() => options(mapItem.id)}
                    onMoveNodeKey={(nodeId, dx, dy, body) => {
                      if (mapItem.layout?.locked) return;
                      move(view);
                      saveDiagram(mapItem.id, {
                        ...mapItem.studio,
                        nodes: mapItem.studio.nodes.map(n => {
                          if (n.id !== nodeId) return n;
                          const origin = body ? n.bodyOffset ?? { x: 0, y: 0 } : n;
                          return moveConcept(n, { x: origin.x + dx, y: origin.y + dy }, body);
                        }),
                      });
                    }}
                  />
                ))}

                {cardItems.map(item => {
                  const p = cardPoint(item.id)!;
                  const isSelected =
                    source === item.id ||
                    selectedSet.has(item.id) ||
                    Boolean(movingItems?.has(item.id));
                  if (isSketchItem(item)) {
                    return (
                      <BoardSketch
                        key={item.id}
                        item={item}
                        point={p}
                        tool={presenting ? "pan" : tool}
                        selected={isSelected}
                        onSelect={additive => selectItem(item.id, additive)}
                        onActivateLink={() => activate(item)}
                        onMoveKey={(dx, dy) => {
                          move(view);
                          updateLibraryItem(item.id, { position: { x: p.x + dx, y: p.y + dy } });
                        }}
                        onOptions={() => options(item.id)}
                      />
                    );
                  }
                  if (isMermaidItem(item)) {
                    return (
                      <BoardMermaid
                        key={item.id}
                        item={item}
                        point={p}
                        tool={presenting ? "pan" : tool}
                        selected={isSelected}
                        onSelect={additive => selectItem(item.id, additive)}
                        onActivateLink={() => activate(item)}
                        onRename={title => updateLibraryItem(item.id, { title })}
                        onChangeCode={code =>
                          updateLibraryItem(item.id, {
                            studio: { kind: "mermaid", code },
                            content: code,
                          })
                        }
                        onMoveKey={(dx, dy) => {
                          move(view);
                          updateLibraryItem(item.id, { position: { x: p.x + dx, y: p.y + dy } });
                        }}
                        onOptions={() => options(item.id)}
                      />
                    );
                  }
                  if (isTableItem(item)) {
                    return (
                      <BoardTable
                        key={item.id}
                        item={item}
                        point={p}
                        tool={presenting ? "pan" : tool}
                        selected={isSelected}
                        onSelect={additive => selectItem(item.id, additive)}
                        onActivateLink={() => activate(item)}
                        onRename={title => updateLibraryItem(item.id, { title })}
                        onChange={studio =>
                          updateLibraryItem(item.id, { studio, content: studioText(studio) })
                        }
                        onConvertToNotes={entries => {
                          const dims = sizes.get(item.id)!;
                          const baseX = Math.round(p.x + dims.w + 36);
                          const created = entries.map((entry, idx) =>
                            addLibraryItem({
                              title: entry.title || "Sem título",
                              content: entry.content,
                              sticky: true,
                              type: "Documento",
                              subtitle: "Nota do quadro",
                              boardId: documentItem.id,
                              mark: { kind: "nota", tone: "work" },
                              position: {
                                x: baseX + (idx % 3) * 210,
                                y: Math.round(p.y + Math.floor(idx / 3) * 210),
                              },
                            }),
                          );
                          if (created.length) setSelectedIds(created);
                          move(view);
                        }}
                        onMoveKey={(dx, dy) => {
                          move(view);
                          updateLibraryItem(item.id, { position: { x: p.x + dx, y: p.y + dy } });
                        }}
                        onOptions={() => options(item.id)}
                      />
                    );
                  }
                  if (isKanbanItem(item)) {
                    return (
                      <BoardKanban
                        key={item.id}
                        item={item}
                        point={p}
                        tool={presenting ? "pan" : tool}
                        selected={isSelected}
                        onSelect={additive => selectItem(item.id, additive)}
                        onActivateLink={() => activate(item)}
                        onRename={title => updateLibraryItem(item.id, { title })}
                        onChange={studio =>
                          updateLibraryItem(item.id, { studio, content: studioText(studio) })
                        }
                        onMoveKey={(dx, dy) => {
                          move(view);
                          updateLibraryItem(item.id, { position: { x: p.x + dx, y: p.y + dy } });
                        }}
                        onOptions={() => options(item.id)}
                      />
                    );
                  }
                  if (isTimelineItem(item)) {
                    return (
                      <BoardTimeline
                        key={item.id}
                        item={item}
                        point={p}
                        tool={presenting ? "pan" : tool}
                        selected={isSelected}
                        onSelect={additive => selectItem(item.id, additive)}
                        onActivateLink={() => activate(item)}
                        onRename={title => updateLibraryItem(item.id, { title })}
                        onChange={studio =>
                          updateLibraryItem(item.id, { studio, content: studioText(studio) })
                        }
                        onMoveKey={(dx, dy) => {
                          move(view);
                          updateLibraryItem(item.id, { position: { x: p.x + dx, y: p.y + dy } });
                        }}
                        onOptions={() => options(item.id)}
                      />
                    );
                  }
                  if (isBoardDocument(item)) {
                    const dimensions = sizes.get(item.id)!;
                    return (
                      <BoardDocument
                        key={item.id}
                        item={item}
                        boardId={documentItem.id}
                        point={p}
                        width={dimensions.w}
                        height={dimensions.h - sheetHeader}
                        tool={itemTool}
                        selected={
                          isSelected || (activeSheet?.id === item.id && regularItems.length > 1)
                        }
                        onSelect={additive => selectItem(item.id, additive)}
                        onHeight={measure}
                        board={{
                          side,
                          footer,
                          active: activeSheet?.id === item.id,
                          focusSheet: enabled => {
                            focus(enabled ? item.id : "");
                            move(undefined);
                          },
                          reveal: element => {
                            const area = root.current?.getBoundingClientRect();
                            if (!area) return;
                            const rect = element.getBoundingClientRect();
                            move({
                              ...view,
                              x: view.x + area.left + (area.width - rect.width) / 2 - rect.left,
                              y: view.y + area.top + (area.width <= 660 ? 130 : 100) - rect.top,
                            });
                          },
                        }}
                        onEdit={() => {
                          if (tool !== "select" || presenting) return;
                          selectSheet(item.id);
                          move(view);
                        }}
                        onLink={() => activate(item)}
                        onOptions={() => options(item.id)}
                        onResize={value => {
                          move(view);
                          updateLibraryItem(item.id, { sheetWidth: limitWidth(value) });
                        }}
                        onMove={position => {
                          move(view);
                          updateLibraryItem(item.id, { position });
                        }}
                      />
                    );
                  }
                  const kind = item.sticky ? "Nota" : item.studio ? "Página" : item.type;
                  const Icon = item.sticky
                    ? StickyNote
                    : item.type === "Link"
                      ? Link2
                      : item.type === "Livro"
                        ? BookOpen
                        : FileText;
                  const locked = Boolean(item.layout?.locked);
                  const readable = !item.studio && !item.sticky && tool === "select" && readerLabel(item);
                  const body = item.sticky ? (
                    <MarkContent item={item} />
                  ) : (
                    <>
                      <strong>{item.title}</strong>
                      <span className={s.excerpt}>{item.content || item.author || item.subtitle}</span>
                      <span className={s.foot}>
                        {item.url?.split("/")[2] || item.collection || item.addedLabel}
                        {item.reading ? (
                          <span>{percent(item)}%</span>
                        ) : readable ? (
                          <ArrowRight size={15} />
                        ) : (
                          <ArrowUpRight size={15} />
                        )}
                      </span>
                    </>
                  );
                  const cardStyle = {
                    left: p.x,
                    top: p.y,
                    width: sizes.get(item.id)!.w,
                    height: sizes.get(item.id)!.h,
                    ...(item.sticky ? { "--tone": `var(--role-${item.mark?.tone ?? "work"})` } : {}),
                  } as CSSProperties;

                  return (
                    <article
                      key={item.id}
                      className={s.card}
                      data-card={item.id}
                      data-main={item.id === documentItem.id}
                      data-kind={kind}
                      data-mark={item.sticky ? item.mark?.kind ?? "nota" : undefined}
                      data-selected={isSelected}
                      data-locked={locked}
                      data-grouped={Boolean(item.layout?.group)}
                      style={cardStyle}
                      onKeyDown={e => {
                        if (!e.shiftKey || searching || tool !== "select" || locked) return;
                        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
                        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
                        if (!dx && !dy) return;
                        e.preventDefault();
                        move(view);
                        updateLibraryItem(item.id, { position: { x: p.x + dx * 20, y: p.y + dy * 20 } });
                      }}
                      onFocus={e => {
                        if (!e.target.matches(":focus-visible")) return;
                        const x = p.x * view.zoom + view.x;
                        const y = p.y * view.zoom + view.y;
                        if (
                          x < 0 ||
                          y < 90 ||
                          x + width * view.zoom > size.x ||
                          y + height * view.zoom > size.y - 70
                        ) {
                          move(frame([{ x: p.x, y: p.y, w: width, h: height }], size, true));
                        }
                      }}
                    >
                      <header
                        onClick={e => {
                          if ((e.target as HTMLElement).closest("button")) return;
                          if (tool === "select") selectItem(item.id, e.shiftKey);
                        }}
                      >
                        <Icon size={15} /> {item.id === documentItem.id ? "Principal" : kind}
                        {locked && <Lock size={13} aria-label="Item travado" className={s.cardLock} />}
                        <GripHorizontal size={16} className={s.grip} />
                        <button
                          data-options
                          aria-label={"Mais opções de " + item.title}
                          onClick={() => options(item.id)}
                        >
                          <Ellipsis size={17} />
                        </button>
                      </header>
                      {readable ? (
                        <a
                          href={"/biblioteca?" + new URLSearchParams({ quadro: documentItem.id, ler: item.id })}
                          draggable={false}
                          title={readable}
                          onClick={event => {
                            if (event.metaKey || event.ctrlKey || event.altKey) return;
                            event.preventDefault();
                            if (event.shiftKey) selectItem(item.id, true);
                            else read(item.id);
                          }}
                        >
                          {body}
                        </a>
                      ) : (
                        <button
                          aria-label={
                            item.sticky && item.title === "Sem título"
                              ? item.content || item.mark?.kind
                              : undefined
                          }
                          data-grip={item.sticky || undefined}
                          onClick={e => activate(item, e.shiftKey)}
                        >
                          {body}
                        </button>
                      )}
                    </article>
                  );
                })}

                {(guides.x !== undefined || guides.y !== undefined) && (
                  <svg className={s.guides} width="1" height="1" aria-hidden="true">
                    {guides.x !== undefined && (
                      <line vectorEffect="non-scaling-stroke" x1={guides.x} y1={-100000} x2={guides.x} y2={100000} />
                    )}
                    {guides.y !== undefined && (
                      <line vectorEffect="non-scaling-stroke" x1={-100000} y1={guides.y} x2={100000} y2={guides.y} />
                    )}
                  </svg>
                )}

                {marqueeBox && (
                  <div
                    className={s.marquee}
                    aria-hidden="true"
                    style={{
                      left: marqueeBox.x,
                      top: marqueeBox.y,
                      width: marqueeBox.w,
                      height: marqueeBox.h,
                    }}
                  />
                )}

                {activeStroke && activeStroke.length >= 2 && (
                  <svg className={s.liveStroke} width="1" height="1" aria-hidden="true">
                    <path
                      d={pointsToPath(activeStroke.map(pt => [pt.x, pt.y]))}
                      fill="none"
                      stroke={strokeColor(drawTone)}
                      strokeWidth={drawWidth}
                      strokeOpacity={tool === "highlighter" ? 0.34 : 0.94}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}

                {!presenting &&
                  boardObjects.map(({ item, box }) => {
                    const votes = item.layout?.votes ?? 0;
                    if (!voting && votes === 0) return null;
                    if (isBoardFrame(item) && !votes && !voting) return null;
                    return (
                      <div
                        key={`vote-${item.id}`}
                        className={s.voteChip}
                        data-active={votes > 0}
                        style={{ left: box.x + box.w - 14, top: box.y - 14 }}
                      >
                        {voting ? (
                          <>
                            <button
                              type="button"
                              aria-label={`Votar em ${item.title || "item"}`}
                              title="Clique para adicionar voto (+1)"
                              onClick={e => {
                                e.stopPropagation();
                                adjustVote(item, 1);
                              }}
                            >
                              <ThumbsUp size={12} aria-hidden="true" />
                              <span>{votes}</span>
                            </button>
                            {votes > 0 && (
                              <button
                                type="button"
                                className={s.voteMinus}
                                aria-label={`Remover voto de ${item.title || "item"}`}
                                title="Remover 1 voto"
                                onClick={e => {
                                  e.stopPropagation();
                                  adjustVote(item, -1);
                                }}
                              >
                                −
                              </button>
                            )}
                          </>
                        ) : (
                          <span aria-label={`${votes} ${votes === 1 ? "voto" : "votos"} em ${item.title}`}>
                            <Award size={12} aria-hidden="true" /> {votes}
                          </span>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>

            {!presenting && (
              <div className={s.top}>
                <label className={s.search}>
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder="Buscar…"
                    aria-label="Buscar no quadro"
                    value={query}
                    onChange={e => {
                      setSelectedNode(null);
                      setSelectedIds([]);
                      search(e.target.value);
                      move(undefined);
                      connect("");
                    }}
                  />
                </label>

                <BoardControls
                  layout={boardLayout}
                  patch={patchBoardLayout}
                  run={runCommand}
                  history={boardHistory}
                  settings={settingsOpen}
                  toggle={() => {
                    setContextMenu(null);
                    setSettingsOpen(open => !open);
                  }}
                  searching={searching}
                />

                <div
                  className={s.bar}
                  role="group"
                  aria-label="Ferramentas do quadro"
                  onClick={() => setSelectedNode(null)}
                >
                  {tools.map(([key, Icon, label]) => (
                    <button
                      type="button"
                      key={key}
                      aria-pressed={tool === key}
                      title={label}
                      aria-label={label}
                      onClick={() => choose(key)}
                    >
                      <Icon />
                    </button>
                  ))}
                  <i />
                  <button
                    type="button"
                    aria-label="Nova moldura"
                    title={
                      selectedObjects.length
                        ? "Envolver seleção em moldura"
                        : "Nova moldura (Frame)"
                    }
                    onClick={() => createFrame(selectedObjects.length > 0)}
                  >
                    <Frame />
                  </button>
                  <button
                    type="button"
                    aria-label="Caneta"
                    title="Desenho livre (Caneta)"
                    aria-pressed={tool === "pen"}
                    onClick={() => choose(tool === "pen" ? "select" : "pen")}
                  >
                    <PenTool />
                  </button>
                  <button
                    type="button"
                    aria-label="Marca-texto"
                    title="Marca-texto"
                    aria-pressed={tool === "highlighter"}
                    onClick={() => choose(tool === "highlighter" ? "select" : "highlighter")}
                  >
                    <Highlighter />
                  </button>
                  <button
                    type="button"
                    aria-label="Adicionar texto"
                    title="Adicionar texto"
                    onClick={() => write({ id: "", title: "", mark: { kind: "texto", tone: "done" } })}
                  >
                    <Type />
                  </button>
                  <button
                    type="button"
                    aria-label="Formas"
                    title="Formas"
                    onClick={() => write({ id: "", title: "", mark: { kind: "retângulo", tone: "work" } })}
                  >
                    <Shapes />
                  </button>
                  <button
                    type="button"
                    title="Nova nota"
                    aria-label="Nova nota"
                    onClick={() => write({ id: "", title: "", content: "" })}
                  >
                    <StickyNote />
                  </button>
                  <button
                    type="button"
                    title="Nova folha de texto"
                    aria-label="Nova folha de texto"
                    onClick={() => {
                      const id = addLibraryItem({
                        title: "Novo documento",
                        type: "Documento",
                        subtitle: "Folha de texto",
                        content: "",
                        boardId: documentItem.id,
                      });
                      choose("select");
                      search("");
                      selectSheet(id);
                    }}
                  >
                    <FileText />
                  </button>
                  <button
                    type="button"
                    title="Criar página"
                    aria-label="Criar página"
                    onClick={() => {
                      const studio = newSheet();
                      const id = addLibraryItem({
                        title: "Nova página",
                        studio,
                        content: studioText(studio),
                        type: "Documento",
                        subtitle: "Página em blocos",
                        boardId: documentItem.id,
                      });
                      search("");
                      choose("select");
                      read(id);
                    }}
                  >
                    <FilePlus2 />
                  </button>
                  <button
                    type="button"
                    title="Criar mapa mental"
                    aria-label="Criar mapa mental"
                    onClick={() => createMap(false)}
                  >
                    <Network />
                  </button>
                  <button
                    type="button"
                    title="Criar mapa em cartões"
                    aria-label="Criar mapa em cartões"
                    onClick={() => createMap(true)}
                  >
                    <Workflow />
                  </button>
                  <button
                    type="button"
                    title="Novo diagrama Mermaid"
                    aria-label="Novo diagrama Mermaid"
                    onClick={createMermaid}
                  >
                    <GitBranch />
                  </button>
                  <button
                    type="button"
                    title={
                      selectedObjects.some(o => o.item.sticky && !isBoardFrame(o.item))
                        ? "Criar tabela a partir das notas selecionadas"
                        : "Nova tabela"
                    }
                    aria-label="Nova tabela"
                    onClick={createTableFromSelection}
                  >
                    <Table2 />
                  </button>
                  <button
                    type="button"
                    title={
                      selectedObjects.some(o => o.item.sticky && !isBoardFrame(o.item))
                        ? "Criar Kanban a partir das notas selecionadas"
                        : "Novo Kanban"
                    }
                    aria-label="Novo Kanban"
                    onClick={createKanbanFromSelection}
                  >
                    <Kanban />
                  </button>
                  <button
                    type="button"
                    title="Nova linha do tempo (Roadmap)"
                    aria-label="Nova linha do tempo"
                    onClick={createTimeline}
                  >
                    <CalendarRange />
                  </button>
                  <button
                    type="button"
                    title="Templates prontos"
                    aria-label="Templates"
                    onClick={() => setTemplatesOpen(true)}
                  >
                    <LayoutTemplate />
                  </button>
                  <i />
                  <button
                    type="button"
                    title="IA na grade"
                    aria-label="IA na grade"
                    aria-pressed={aiOpen}
                    onClick={() => setAiOpen(open => !open)}
                  >
                    <Sparkles />
                  </button>
                  <button
                    type="button"
                    title="Timer de foco na grade"
                    aria-label="Timer da grade"
                    aria-pressed={timerOpen}
                    onClick={() => setTimerOpen(open => !open)}
                  >
                    <Timer />
                  </button>
                  <button
                    type="button"
                    title="Votar e priorizar itens"
                    aria-label="Votar e priorizar"
                    aria-pressed={voting}
                    onClick={() => setVoting(open => !open)}
                  >
                    <ThumbsUp />
                  </button>
                  <i />
                  <button type="button" title="Adicionar material" aria-label="Adicionar material" onClick={add}>
                    <Paperclip />
                  </button>
                </div>

                <button type="button" className={s.catalog} onClick={catalog}>
                  <List size={17} /> Catálogo
                </button>
              </div>
            )}

            {presenting && (
              <div className={s.presentBar} role="region" aria-label="Modo apresentação">
                {orderedFrameSlides.length > 0 ? (
                  <>
                    <button
                      type="button"
                      aria-label="Moldura anterior"
                      onClick={() => focusSlide(slideIndex - 1)}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                    </button>
                    <span>
                      {slideIndex + 1} / {orderedFrameSlides.length} ·{" "}
                      {currentSlide?.item.title || "Moldura"}
                    </span>
                    <button
                      type="button"
                      aria-label="Próxima moldura"
                      onClick={() => focusSlide(slideIndex + 1)}
                    >
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <span>Apresentação · {documentItem.title}</span>
                )}
                <button
                  type="button"
                  className={s.presentExit}
                  onClick={() => {
                    setPresenting(false);
                    move(undefined);
                  }}
                >
                  <X size={15} aria-hidden="true" /> Sair da apresentação
                </button>
              </div>
            )}

            {!visible.length && (
              <div className={s.empty}>
                <strong>Nenhum material encontrado.</strong>
                <button type="button" onClick={() => search("")}>
                  Limpar busca
                </button>
              </div>
            )}

            {!presenting && tool === "link" && (
              <div className={s.hint} role="status">
                {source ? "Escolha outro material para criar ou remover a conexão." : "Escolha o primeiro material."}
                <button type="button" aria-label="Cancelar conexão" onClick={() => choose("select")}>
                  <X size={16} />
                </button>
              </div>
            )}

            {!presenting && tool === "marquee" && (
              <div className={s.hint} role="status">
                Arraste sobre a grade para selecionar vários itens (ou use Shift + clique).
                <button type="button" aria-label="Cancelar seleção em área" onClick={() => choose("select")}>
                  <X size={16} />
                </button>
              </div>
            )}

            {!presenting && voting && (
              <div className={s.voteBar} role="region" aria-label="Modo votação">
                <ThumbsUp size={14} aria-hidden="true" />
                <span>
                  Votação · {visible.reduce((acc, i) => acc + (i.layout?.votes ?? 0), 0)} votos
                </span>
                <button type="button" onClick={highlightTopVoted}>
                  Destacar mais votados
                </button>
                <button type="button" onClick={clearAllVotes}>
                  Zerar votos
                </button>
                <button
                  type="button"
                  aria-label="Encerrar votação"
                  onClick={() => setVoting(false)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            )}

            {!presenting && timerOpen && <BoardTimer onClose={() => setTimerOpen(false)} />}

            {!presenting && aiOpen && (
              <BoardAiPanel
                boardTitle={documentItem.title}
                selectedItems={selectedObjects.map(o => o.item)}
                onApply={applyAiResult}
                onClose={() => setAiOpen(false)}
              />
            )}

            {!presenting && contextMenu && (
              <BoardActions
                selected={selectedObjects}
                rootId={documentItem.id}
                run={runCommand}
                menu={contextMenu}
                close={() => setContextMenu(null)}
                searching={searching}
              />
            )}

            {!presenting && miniOpen && boardObjects.length > 0 && (
              <MiniMap
                objects={boardObjects}
                selected={[...selectedSet]}
                size={size}
                view={view}
                center={pt => {
                  setSmooth(true);
                  move({
                    x: size.x / 2 - pt.x * view.zoom,
                    y: size.y / 2 - pt.y * view.zoom,
                    zoom: view.zoom,
                  });
                }}
              />
            )}

            {!presenting && (
              <div className={s.bottom}>
                {activeMap && activeConcept && tool === "select" ? (
                  <MapConnectBar
                    key={activeMap.id + ":" + activeConcept.id}
                    item={activeMap}
                    node={activeConcept}
                    onChange={studio => {
                      move(view);
                      saveDiagram(activeMap.id, studio);
                    }}
                    onClose={() => setSelectedNode(null)}
                  />
                ) : isDrawing ? (
                  <DrawOptionsBar
                    tool={tool}
                    tone={drawTone}
                    strokeWidth={drawWidth}
                    onToolChange={next => choose(next)}
                    onToneChange={setDrawTone}
                    onWidthChange={setDrawWidth}
                    onClose={() => choose("select")}
                  />
                ) : selectedObjects.length > 0 && tool === "select" ? (
                  <BoardActions
                    selected={selectedObjects}
                    rootId={documentItem.id}
                    run={runCommand}
                    close={() => setSelectedIds([])}
                    searching={searching}
                  />
                ) : (
                  <span>{visible.length === 1 ? "1 item" : visible.length + " itens"}</span>
                )}

                <div className={s.bar}>
                  <button
                    type="button"
                    title="Enquadrar tudo"
                    aria-label="Enquadrar tudo"
                    onClick={() => {
                      setSmooth(true);
                      move(frame(allBoxes, size, true));
                    }}
                  >
                    <Maximize />
                  </button>
                  <i />
                  <button type="button" aria-label="Diminuir zoom" onClick={() => zoom(0.8, size.x / 2, size.y / 2, true)}>
                    <Minus />
                  </button>
                  <button type="button" title="Restaurar visualização" onClick={() => { setSmooth(true); move(undefined); }}>
                    {Math.round(view.zoom * 100)}%
                  </button>
                  <button type="button" aria-label="Aumentar zoom" onClick={() => zoom(1.25, size.x / 2, size.y / 2, true)}>
                    <Plus />
                  </button>
                </div>
              </div>
            )}

            {note && (
              <MarkEditor
                draft={note}
                change={write}
                close={() => write(undefined)}
                save={data => {
                  if (note.id) updateLibraryItem(note.id, data);
                  else
                    addLibraryItem({
                      ...data,
                      position: markPosition(data.mark),
                      boardId: documentItem.id,
                      sticky: true,
                      type: "Documento",
                      subtitle: data.mark?.kind === "nota" ? "Nota do quadro" : "Elemento do quadro",
                    });
                  choose("select");
                  write(undefined);
                }}
              />
            )}

            <BoardTemplatesModal
              open={templatesOpen}
              onClose={() => setTemplatesOpen(false)}
              onApply={applyTemplate}
            />
          </div>
          {page?.studio?.kind === "page" && (
            <section className={s.pagePanel} aria-label="Página do quadro">
              <Studio key={page.id} item={{ ...page, studio: page.studio }} onClose={closePage} />
            </section>
          )}
        </div>
        <div className={s.editorSide} ref={setSide} />
      </div>
      <div className={s.editorFooter} ref={setFooter} />
    </div>
  );
}
