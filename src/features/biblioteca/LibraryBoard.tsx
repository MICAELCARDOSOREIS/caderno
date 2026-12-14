import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  ArrowUpRight, BookOpen, Ellipsis, FilePlus2, FileText, GripHorizontal,
  Hand, Link2, List, Maximize, Minus, MousePointer2, Network, Paperclip,
  Plus, Search, StickyNote, X,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { newDiagram, studioText, type Diagram, type Sheet } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";
import { newSheet } from "@/shared/ui/studio/PageEditor";
import { Studio } from "@/shared/ui/studio/Studio";
import { BoardMapGroup, MapConnectBar, type MapLibraryItem } from "./BoardMap";
import {
  MAP_HEADER_HEIGHT,
  getMapBounds,
  nextConceptPosition,
  type Box,
  type Point,
} from "./mapGeometry";
import { matches, percent } from "./library";
import s from "./board.module.css";

type View = Point & { zoom: number };
type Tool = "select" | "pan" | "link";
type Props = {
  documentItem: LibraryItem;
  items: LibraryItem[];
  readerUrl: (item: LibraryItem) => string | undefined;
  open: (id: string) => void;
  edit: (id: string) => void;
  options: (id: string) => void;
  add: () => void;
  catalog: () => void;
};
type DragState =
  | { kind: "pan"; pointer: number; start: Point; origin: Point; moved: boolean }
  | { kind: "item"; pointer: number; start: Point; origin: Point; itemId: string; moved: boolean; latest?: Point }
  | { kind: "node"; pointer: number; start: Point; origin: Point; itemId: string; nodeId: string; moved: boolean; latest?: Point };

const width = 256;
const height = 186;
const tools = [
  ["select", MousePointer2, "Selecionar"],
  ["pan", Hand, "Mover quadro"],
  ["link", Link2, "Conectar materiais"],
] as const;

function isMapItem(item: LibraryItem): item is MapLibraryItem {
  return item.studio?.kind === "map";
}

function layoutCards(items: LibraryItem[], columns: number, searching: boolean, reservedBoxes: Box[]) {
  const placed = new Map<string, Point>();
  const occupied = new Set<number>();
  const baseY = reservedBoxes.length
    ? Math.max(...reservedBoxes.map(b => b.y + b.h)) + 64
    : 0;
  const slot = (i: number) => ({ x: (i % columns) * 304, y: baseY + Math.floor(i / columns) * 234 });

  // Reserva os espaços sob cartões posicionados manualmente.
  for (const item of items) {
    if (searching || !item.position) continue;
    const { x, y } = item.position;
    placed.set(item.id, item.position);
    for (const col of [Math.floor(x / 304), Math.ceil(x / 304)]) {
      for (const row of [Math.floor((y - baseY) / 234), Math.ceil((y - baseY) / 234)]) {
        if (col < 0 || col >= columns || row < 0) continue;
        if (Math.abs(x - col * 304) < width + 8 && Math.abs(y - (baseY + row * 234)) < height + 8) {
          occupied.add(row * columns + col);
        }
      }
    }
  }
  let next = items.length;
  items.forEach((item, i) => {
    if (placed.has(item.id)) return;
    while (occupied.has(next)) next++;
    placed.set(item.id, slot(occupied.has(i) ? next++ : i));
  });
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
  const zoom = Math.min(
    1,
    (size.x - 40) / (fit ? w : width),
    (size.y - inset - 84) / (fit ? h : height),
  );
  return {
    x: Math.max(20, (size.x - w * zoom) / 2) - left * zoom,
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

export function LibraryBoard({ documentItem, items, open, edit, options, readerUrl, add, catalog }: Props) {
  const { state, toggleLink, addLibraryItem, updateLibraryItem } = useCaderno();
  const root = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ x: 960, y: 640 });
  const [tool, setTool] = useState<Tool>("select");
  const [source, connect] = useState("");
  const [query, search] = useState("");
  const [draft, create] = useState<{ title: string; data: Sheet | Diagram }>();
  const [note, write] = useState<Pick<LibraryItem, "id" | "title" | "content">>();
  const [camera, move] = useState<View>();
  const [moving, preview] = useState<{ id: string; point: Point }>();
  const [movingNode, setMovingNode] = useState<{ itemId: string; nodeId: string; x: number; y: number }>();
  const [selectedNode, setSelectedNode] = useState<{ itemId: string; nodeId: string } | null>(null);
  const drag = useRef<DragState | null>(null);

  const searching = !!query.trim();
  const visible = useMemo(() => items.filter(i => matches(i, query)), [items, query]);
  const regularItems = useMemo(() => visible.filter(i => !isMapItem(i)), [visible]);
  const mapItems = useMemo(() => visible.filter(isMapItem), [visible]);
  const mainIsMap = isMapItem(documentItem);

  const mainMapReserved = useMemo(() => {
    if (!mainIsMap) return [] as Box[];
    const main = mapItems.find(m => m.id === documentItem.id);
    if (!main) return [] as Box[];
    const bounds = getMapBounds(main.studio.nodes, main.position ?? { x: 0, y: 0 });
    return [{ x: bounds.x, y: bounds.y - MAP_HEADER_HEIGHT - 10, w: bounds.w, h: bounds.h + MAP_HEADER_HEIGHT + 10 }];
  }, [mainIsMap, mapItems, documentItem.id]);

  const columns = Math.max(1, Math.min(4, Math.floor(size.x / 304), Math.ceil(Math.sqrt(Math.max(1, regularItems.length)))));
  const cardPositions = useMemo(
    () => layoutCards(regularItems, columns, searching, mainMapReserved),
    [regularItems, columns, searching, mainMapReserved],
  );

  const mapOrigins = useMemo(() => {
    const origins = new Map<string, Point>();
    let nextY = regularItems.length
      ? Math.max(...Array.from(cardPositions.values()).map(p => p.y + height)) + MAP_HEADER_HEIGHT + 56
      : 0;
    const baseX = regularItems.length ? Math.min(...Array.from(cardPositions.values()).map(p => p.x)) : 0;

    for (const item of mapItems) {
      if (item.id === documentItem.id) {
        origins.set(item.id, !searching && item.position ? item.position : { x: 0, y: 0 });
        continue;
      }
      if (!searching && item.position) {
        origins.set(item.id, item.position);
        continue;
      }
      const localBounds = getMapBounds(item.studio.nodes, { x: 0, y: 0 });
      const origin = { x: baseX - localBounds.x, y: nextY - localBounds.y };
      origins.set(item.id, origin);
      nextY += localBounds.h + MAP_HEADER_HEIGHT + 64;
    }
    return origins;
  }, [mapItems, regularItems.length, cardPositions, documentItem.id, searching]);

  const cardPoint = (id: string) => (moving?.id === id ? moving.point : cardPositions.get(id));
  const mapOrigin = (id: string) => (moving?.id === id ? moving.point : mapOrigins.get(id) ?? { x: 0, y: 0 });

  const allBoxes = useMemo(() => {
    const list: Box[] = [];
    for (const item of regularItems) {
      const p = cardPositions.get(item.id);
      if (p) list.push({ x: p.x, y: p.y, w: width, h: height });
    }
    for (const item of mapItems) {
      const bounds = getMapBounds(item.studio.nodes, mapOrigins.get(item.id) ?? { x: 0, y: 0 });
      list.push({
        x: bounds.x,
        y: bounds.y - MAP_HEADER_HEIGHT - 10,
        w: bounds.w,
        h: bounds.h + MAP_HEADER_HEIGHT + 10,
      });
    }
    return list;
  }, [regularItems, cardPositions, mapItems, mapOrigins]);

  const home = frame(allBoxes, size, mainIsMap);
  if (!mainIsMap) {
    const first = cardPositions.get(documentItem.id) ?? cardPositions.values().next().value;
    if (first && (home.x + (first.x + width) * home.zoom > size.x || home.y + (first.y + height) * home.zoom > size.y - 70)) {
      home.x = (size.x - width * home.zoom) / 2 - first.x * home.zoom;
      home.y = (size.y - height * home.zoom) / 2 - first.y * home.zoom;
    }
  }
  const view = camera ?? home;

  function linkAnchor(id: string): Point | undefined {
    const p = cardPoint(id);
    if (p) return { x: p.x + width / 2, y: p.y + height / 2 };
    const mapItem = mapItems.find(m => m.id === id);
    if (!mapItem) return undefined;
    const origin = mapOrigin(id);
    const activeNodes = movingNode?.itemId === id
      ? mapItem.studio.nodes.map(n => (n.id === movingNode.nodeId ? { ...n, x: movingNode.x, y: movingNode.y } : n))
      : mapItem.studio.nodes;
    const b = getMapBounds(activeNodes, origin);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

  useEffect(() => {
    if (!root.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      resize({ x: entry.contentRect.width, y: entry.contentRect.height });
      move(undefined);
    });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  const newest = items[1]?.id;
  useEffect(() => {
    search("");
    move(undefined);
    connect("");
  }, [newest]);

  function choose(next: Tool) {
    setTool(next);
    connect("");
    if (next !== "select") setSelectedNode(null);
  }

  function zoom(factor: number, x = size.x / 2, y = size.y / 2) {
    const scale = Math.max(Math.min(view.zoom, 0.05), Math.min(2, view.zoom * factor));
    move({ x: x - (x - view.x) * scale / view.zoom, y: y - (y - view.y) * scale / view.zoom, zoom: scale });
  }

  function saveDiagram(itemId: string, studio: Diagram) {
    updateLibraryItem(itemId, { studio, content: studioText(studio) });
  }

  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || drag.current) return;
    const target = e.target as HTMLElement;

    const nodeEl = tool === "pan" ? null : target.closest<HTMLElement>("[data-map-node]");
    if (nodeEl) {
      const itemId = nodeEl.dataset.mapItem || "";
      const nodeId = nodeEl.dataset.mapNode || "";
      if (tool === "link") return;
      setSelectedNode({ itemId, nodeId });
      if (target.closest("input,textarea,select,button:not([data-map-grip])")) return;
      const mapItem = mapItems.find(m => m.id === itemId);
      const concept = mapItem?.studio.nodes.find(n => n.id === nodeId);
      if (!concept) return;
      drag.current = {
        kind: "node",
        pointer: e.pointerId,
        start: { x: e.clientX, y: e.clientY },
        origin: { x: concept.x, y: concept.y },
        itemId,
        nodeId,
        moved: false,
      };
      return;
    }

    const cardEl = tool === "pan" ? null : target.closest<HTMLElement>("[data-card]");
    if (cardEl) {
      const itemId = cardEl.dataset.card || "";
      if (searching || tool === "link" || target.closest("[data-options],input,textarea,select,button")) return;
      const origin = cardEl.hasAttribute("data-map-header") ? mapOrigin(itemId) : cardPoint(itemId);
      drag.current = {
        kind: "item",
        pointer: e.pointerId,
        start: { x: e.clientX, y: e.clientY },
        origin: origin ?? view,
        itemId,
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
    const dx = e.clientX - d.start.x;
    const dy = e.clientY - d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId);
    d.moved = true;

    if (d.kind === "node") {
      const next = {
        x: Math.round(d.origin.x + dx / view.zoom),
        y: Math.round(d.origin.y + dy / view.zoom),
      };
      d.latest = next;
      move(view);
      setMovingNode({ itemId: d.itemId, nodeId: d.nodeId, ...next });
    } else if (d.kind === "item") {
      const next = { x: d.origin.x + dx / view.zoom, y: d.origin.y + dy / view.zoom };
      d.latest = next;
      move(view);
      preview({ id: d.itemId, point: next });
    } else {
      move({ ...view, x: d.origin.x + dx, y: d.origin.y + dy });
    }
  }

  function release(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    if (e.type === "pointerup") {
      if (d.kind === "node" && d.latest) {
        const mapItem = mapItems.find(m => m.id === d.itemId);
        if (mapItem) {
          saveDiagram(mapItem.id, {
            ...mapItem.studio,
            nodes: mapItem.studio.nodes.map(n =>
              n.id === d.nodeId ? { ...n, x: d.latest!.x, y: d.latest!.y } : n,
            ),
          });
        }
      } else if (d.kind === "item" && d.latest) {
        updateLibraryItem(d.itemId, { position: d.latest });
      } else if (d.kind === "pan" && !d.moved) {
        setSelectedNode(null);
      }
    }
    drag.current = null;
    preview(undefined);
    setMovingNode(undefined);
  }

  function activate(item: LibraryItem) {
    if (tool === "pan") return;
    if (tool === "link") {
      if (!source) connect(item.id);
      else {
        if (source !== item.id) toggleLink("lib:" + source, "lib:" + item.id);
        choose("select");
      }
    } else if (item.sticky) write(item);
    else if (item.studio) edit(item.id);
    else open(item.id);
  }

  const activeMap = selectedNode ? mapItems.find(m => m.id === selectedNode.itemId) : undefined;
  const activeConcept = activeMap?.studio.nodes.find(n => n.id === selectedNode?.nodeId);

  return (
    <div
      className={s.board}
      ref={root}
      onKeyDown={e => {
        if (e.key === "Escape") {
          choose("select");
          setSelectedNode(null);
        }
      }}
    >
      <h1 className="sr-only">Quadro de {documentItem.title}</h1>
      <div
        className={s.viewport}
        role="region"
        aria-label={"Quadro de " + documentItem.title}
        data-tool={tool}
        onPointerDown={start}
        onPointerMove={slide}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={e => {
          // No toque, a captura implícita do cartão passa para o quadro ao iniciar o arrasto.
          if (e.target === e.currentTarget) release(e);
        }}
        onWheel={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
        }}
        style={{
          backgroundPosition: view.x + "px " + view.y + "px",
          backgroundSize: 20 * view.zoom + "px " + 20 * view.zoom + "px",
        }}
      >
        <div className={s.world} style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})` }}>
          <svg className={s.paths} width="1" height="1" aria-hidden="true">
            {state.links?.map(({ from, to }) => {
              if (!from.startsWith("lib:") || !to.startsWith("lib:")) return null;
              const a = linkAnchor(from.slice(4));
              const b = linkAnchor(to.slice(4));
              if (!a || !b) return null;
              const mid = (a.x + b.x) / 2;
              return <path data-link="" key={from + to} d={`M${a.x} ${a.y} C${mid} ${a.y},${mid} ${b.y},${b.x} ${b.y}`} />;
            })}
          </svg>

          {mapItems.map(mapItem => (
            <BoardMapGroup
              key={mapItem.id}
              item={mapItem}
              origin={mapOrigin(mapItem.id)}
              isMain={mapItem.id === documentItem.id}
              tool={tool}
              linkSelected={source === mapItem.id || moving?.id === mapItem.id}
              selectedNodeId={selectedNode?.itemId === mapItem.id ? selectedNode.nodeId : ""}
              movingNode={movingNode?.itemId === mapItem.id ? movingNode : undefined}
              onSelectNode={nodeId => setSelectedNode({ itemId: mapItem.id, nodeId })}
              onActivateLink={() => activate(mapItem)}
              onRename={title => updateLibraryItem(mapItem.id, { title })}
              onChange={studio => saveDiagram(mapItem.id, studio)}
              onAddConcept={() => {
                move(view);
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
                saveDiagram(mapItem.id, { ...mapItem.studio, nodes: [...mapItem.studio.nodes, next] });
                setSelectedNode({ itemId: mapItem.id, nodeId: next.id });
              }}
              onOptions={() => options(mapItem.id)}
              onMoveNodeKey={(nodeId, dx, dy) => {
                move(view);
                saveDiagram(mapItem.id, {
                  ...mapItem.studio,
                  nodes: mapItem.studio.nodes.map(n => (n.id === nodeId ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
                });
              }}
            />
          ))}

          {regularItems.map(item => {
            const p = cardPoint(item.id)!;
            const kind = item.sticky ? "Nota" : item.studio ? "Página" : item.type;
            const Icon = item.sticky ? StickyNote : item.type === "Link" ? Link2 : item.type === "Livro" ? BookOpen : FileText;
            const url = !item.studio && !item.sticky && tool === "select" && readerUrl(item);
            const body = (
              <>
                <strong>{item.title}</strong>
                <span className={s.excerpt}>{item.content || item.author || item.subtitle}</span>
                <span className={s.foot}>
                  {item.url?.split("/")[2] || item.collection || item.addedLabel}
                  {item.reading ? <span>{percent(item)}%</span> : <ArrowUpRight size={15} />}
                </span>
              </>
            );
            return (
              <article
                key={item.id}
                className={s.card}
                data-card={item.id}
                data-main={item.id === documentItem.id}
                data-kind={kind}
                data-selected={source === item.id || moving?.id === item.id}
                style={{ left: p.x, top: p.y, width, height }}
                onKeyDown={e => {
                  if (!e.shiftKey || searching || tool !== "select") return;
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
                  if (x < 0 || y < 90 || x + width * view.zoom > size.x || y + height * view.zoom > size.y - 70) {
                    move(frame([{ x: p.x, y: p.y, w: width, h: height }], size, true));
                  }
                }}
              >
                <header>
                  <Icon size={15} /> {item.id === documentItem.id ? "Principal" : kind}
                  <GripHorizontal size={16} className={s.grip} />
                  <button data-options aria-label={"Mais opções de " + item.title} onClick={() => options(item.id)}>
                    <Ellipsis size={17} />
                  </button>
                </header>
                {url ? (
                  <a href={url} draggable={false} target="_blank" rel="noopener noreferrer">
                    {body}
                  </a>
                ) : (
                  <button onClick={() => activate(item)}>{body}</button>
                )}
              </article>
            );
          })}
        </div>
      </div>

      <div className={s.top}>
        <label className={s.search}>
          <Search size={16} />
          <input
            type="search"
            placeholder="Buscar…"
            aria-label="Buscar no quadro"
            value={query}
            onChange={e => {
              search(e.target.value);
              move(undefined);
              connect("");
            }}
          />
        </label>
        <div className={s.bar} role="group" aria-label="Ferramentas do quadro">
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
            title="Nova nota"
            aria-label="Nova nota"
            onClick={() => write({ id: "", title: "", content: "" })}
          >
            <StickyNote />
          </button>
          <button
            type="button"
            title="Criar página"
            aria-label="Criar página"
            onClick={() => create({ title: "Nova página", data: newSheet() })}
          >
            <FilePlus2 />
          </button>
          <button
            type="button"
            title="Criar mapa mental"
            aria-label="Criar mapa mental"
            onClick={() => {
              const data = newDiagram();
              const firstNode = data.nodes[0];
              const spot = freeSpotForMap(allBoxes);
              const position = {
                x: Math.round(spot.x - firstNode.x),
                y: Math.round(spot.y - firstNode.y),
              };
              const id = addLibraryItem({
                title: "Novo mapa",
                studio: data,
                content: studioText(data),
                type: "Documento",
                subtitle: "Mapa mental",
                boardId: documentItem.id,
                position,
              });
              setSelectedNode({ itemId: id, nodeId: firstNode.id });
            }}
          >
            <Network />
          </button>
          <button type="button" title="Adicionar material" aria-label="Adicionar material" onClick={add}>
            <Paperclip />
          </button>
        </div>
        <button type="button" className={s.catalog} onClick={catalog}>
          <List size={17} /> Catálogo
        </button>
      </div>

      {!visible.length && (
        <div className={s.empty}>
          <strong>Nenhum material encontrado.</strong>
          <button type="button" onClick={() => search("")}>
            Limpar busca
          </button>
        </div>
      )}

      {tool === "link" && (
        <div className={s.hint} role="status">
          {source ? "Escolha outro material para criar ou remover a conexão." : "Escolha o primeiro material."}
          <button type="button" aria-label="Cancelar conexão" onClick={() => choose("select")}>
            <X size={16} />
          </button>
        </div>
      )}

      {activeMap && activeConcept && tool === "select" && (
        <MapConnectBar
          item={activeMap}
          node={activeConcept}
          onSelectNode={nodeId => setSelectedNode(nodeId ? { itemId: activeMap.id, nodeId } : null)}
          onChange={studio => {
            move(view);
            saveDiagram(activeMap.id, studio);
          }}
          onClose={() => setSelectedNode(null)}
        />
      )}

      <div className={s.bottom}>
        <span>{visible.length === 1 ? "1 item" : visible.length + " itens"}</span>
        <div className={s.bar}>
          <button
            type="button"
            title="Enquadrar tudo"
            aria-label="Enquadrar tudo"
            onClick={() => move(frame(allBoxes, size, true))}
          >
            <Maximize />
          </button>
          <i />
          <button type="button" aria-label="Diminuir zoom" onClick={() => zoom(0.8)}>
            <Minus />
          </button>
          <button type="button" title="Restaurar visualização" onClick={() => move(undefined)}>
            {Math.round(view.zoom * 100)}%
          </button>
          <button type="button" aria-label="Aumentar zoom" onClick={() => zoom(1.25)}>
            <Plus />
          </button>
        </div>
      </div>

      {draft && <Studio initial={draft} boardId={documentItem.id} onClose={() => create(undefined)} />}
      {note && (
        <Modal open title={note.id ? "Editar nota" : "Nova nota"} onClose={() => write(undefined)}>
          <form
            className={s.note}
            onSubmit={e => {
              e.preventDefault();
              const data = { title: note.title.trim() || "Sem título", content: note.content };
              if (note.id) updateLibraryItem(note.id, data);
              else addLibraryItem({ ...data, boardId: documentItem.id, sticky: true, type: "Documento", subtitle: "Nota do quadro" });
              write(undefined);
            }}
          >
            <input
              aria-label="Título da nota"
              placeholder="Título"
              maxLength={180}
              value={note.title}
              onChange={e => write({ ...note, title: e.target.value })}
            />
            <textarea
              aria-label="Texto da nota"
              placeholder="Escreva aqui…"
              rows={7}
              maxLength={30000}
              value={note.content ?? ""}
              onChange={e => write({ ...note, content: e.target.value })}
            />
            <Button type="submit" disabled={!note.title.trim() && !note.content?.trim()}>
              Salvar nota
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
