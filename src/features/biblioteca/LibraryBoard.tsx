import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  ArrowUpRight, BookOpen, Ellipsis, FilePlus2, FileText, GripHorizontal,
  Hand, Link2, List, Maximize, Minus, MousePointer2, Network, Paperclip,
  Plus, Search, StickyNote, X,
} from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { newDiagram, type Diagram, type Sheet } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import { Button, Modal } from "@/shared/ui";
import { newSheet } from "@/shared/ui/studio/PageEditor";
import { Studio } from "@/shared/ui/studio/Studio";
import { matches, percent } from "./library";
import s from "./board.module.css";

type Point = { x: number; y: number };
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
const width = 256;
const height = 186;
const tools = [
  ["select", MousePointer2, "Selecionar"],
  ["pan", Hand, "Mover quadro"],
  ["link", Link2, "Conectar materiais"],
] as const;

function layout(items: LibraryItem[], columns: number, searching: boolean) {
  const placed = new Map<string, Point>();
  const occupied = new Set<number>();
  const slot = (i: number) => ({ x: (i % columns) * 304, y: Math.floor(i / columns) * 234 });
  // Reserva os espaços sob cartões posicionados manualmente.
  for (const item of items) {
    if (searching || !item.position) continue;
    const { x, y } = item.position;
    placed.set(item.id, item.position);
    for (const col of [Math.floor(x / 304), Math.ceil(x / 304)]) {
      for (const row of [Math.floor(y / 234), Math.ceil(y / 234)]) {
        if (col < 0 || col >= columns || row < 0) continue;
        if (Math.abs(x - col * 304) < width + 8 && Math.abs(y - row * 234) < height + 8)
          occupied.add(row * columns + col);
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

function frame(points: Map<string, Point>, size: Point, fit: boolean): View {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const p of points.values()) {
    left = Math.min(left, p.x);
    top = Math.min(top, p.y);
    right = Math.max(right, p.x + width);
    bottom = Math.max(bottom, p.y + height);
  }
  if (!points.size) return { x: 0, y: 0, zoom: 1 };
  const w = right - left, h = bottom - top;
  const inset = size.x <= 660 ? 120 : 88;
  const zoom = Math.min(1, (size.x - 32) / (fit ? w : width), (size.y - inset - 76) / (fit ? h : height));
  return {
    x: Math.max(16, (size.x - w * zoom) / 2) - left * zoom,
    y: Math.max(inset, (size.y - h * zoom) / 2) - top * zoom,
    zoom,
  };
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
  const drag = useRef<{ pointer: number; start: Point; origin: Point; id: string; moved: boolean } | null>(null);
  const searching = !!query.trim();
  const visible = useMemo(() => items.filter(i => matches(i, query)), [items, query]);
  const columns = Math.max(1, Math.min(4, Math.floor(size.x / 304), Math.ceil(Math.sqrt(visible.length))));
  const positions = useMemo(() => layout(visible, columns, searching), [visible, columns, searching]);
  const home = frame(positions, size, false);
  const first = positions.get(documentItem.id) ?? positions.values().next().value;
  if (first && (home.x + (first.x + width) * home.zoom > size.x || home.y + (first.y + height) * home.zoom > size.y - 70)) {
    home.x = (size.x - width * home.zoom) / 2 - first.x * home.zoom;
    home.y = (size.y - height * home.zoom) / 2 - first.y * home.zoom;
  }
  const view = camera ?? home;
  const point = (id: string) => moving?.id === id ? moving.point : positions.get(id);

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
  }
  function zoom(factor: number, x = size.x / 2, y = size.y / 2) {
    const scale = Math.max(Math.min(view.zoom, 0.05), Math.min(2, view.zoom * factor));
    move({ x: x - (x - view.x) * scale / view.zoom, y: y - (y - view.y) * scale / view.zoom, zoom: scale });
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || drag.current) return;
    const target = e.target as HTMLElement;
    const id = tool === "pan" ? "" : target.closest<HTMLElement>("[data-card]")?.dataset.card || "";
    if (id && (searching || tool === "link" || target.closest("[data-options]"))) return;
    drag.current = { pointer: e.pointerId, start: { x: e.clientX, y: e.clientY }, origin: point(id) ?? view, id, moved: false };
  }
  function slide(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !e.buttons) return;
    const dx = e.clientX - d.start.x, dy = e.clientY - d.start.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = true;
    if (d.id) {
      move(view);
      preview({ id: d.id, point: { x: d.origin.x + dx / view.zoom, y: d.origin.y + dy / view.zoom } });
    } else move({ ...view, x: d.origin.x + dx, y: d.origin.y + dy });
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== e.pointerId) return;
    if (moving && e.type === "pointerup") updateLibraryItem(moving.id, { position: moving.point });
    drag.current = null;
    preview(undefined);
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
  return (
    <div className={s.board} ref={root} onKeyDown={e => {
      if (e.key === "Escape") choose("select");
    }}>
      <h1 className="sr-only">Quadro de {documentItem.title}</h1>
      <div className={s.viewport} role="region" aria-label={"Quadro de " + documentItem.title}
        data-tool={tool} onPointerDown={start} onPointerMove={slide} onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={e => {
          // No toque, a captura implícita do cartão passa para o quadro ao iniciar o arrasto.
          if (e.target === e.currentTarget) release(e);
        }}
        onWheel={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
        }}
        style={{ backgroundPosition: view.x + "px " + view.y + "px", backgroundSize: 20 * view.zoom + "px " + 20 * view.zoom + "px" }}>
        <div className={s.world} style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})` }}>
          <svg className={s.paths} aria-hidden="true">
            {state.links?.map(({ from, to }) => {
              if (!from.startsWith("lib:") || !to.startsWith("lib:")) return null;
              const a = point(from.slice(4)), b = point(to.slice(4));
              if (!a || !b) return null;
              const x = a.x + width / 2, y = a.y + height / 2;
              const u = b.x + width / 2, v = b.y + height / 2;
              const mid = (x + u) / 2;
              return <path data-link="" key={from + to} d={`M${x} ${y} C${mid} ${y},${mid} ${v},${u} ${v}`} />;
            })}
          </svg>
          {visible.map(item => {
            const p = point(item.id)!;
            const map = item.studio?.kind === "map" ? item.studio : null;
            const kind = item.sticky ? "Nota" : map ? "Mapa mental" : item.studio ? "Página" : item.type;
            const Icon = item.sticky ? StickyNote : map ? Network : item.type === "Link" ? Link2 : item.type === "Livro" ? BookOpen : FileText;
            const url = !item.studio && !item.sticky && tool === "select" && readerUrl(item);
            const body = <>
              <strong>{item.title}</strong>
              {map ? <span className={s.concepts}>{map.nodes.slice(0, 3).map(n => <span key={n.id}>{n.title}</span>)}</span>
                : <span className={s.excerpt}>{item.content || item.author || item.subtitle}</span>}
              <span className={s.foot}>{item.url?.split("/")[2] || item.collection || item.addedLabel}
                {item.reading ? <span>{percent(item)}%</span> : <ArrowUpRight size={15} />}
              </span>
            </>;
            return <article key={item.id} className={s.card} data-card={item.id} data-main={item.id === documentItem.id} data-kind={kind}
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
                const x = p.x * view.zoom + view.x, y = p.y * view.zoom + view.y;
                if (x < 0 || y < 90 || x + width * view.zoom > size.x || y + height * view.zoom > size.y - 70)
                  move(frame(new Map([[item.id, p]]), size, true));
              }}>
              <header>
                <Icon size={15} /> {item.id === documentItem.id ? "Principal" : kind}
                <GripHorizontal size={16} className={s.grip} />
                <button data-options aria-label={"Mais opções de " + item.title} onClick={() => options(item.id)}><Ellipsis size={17} /></button>
              </header>
              {url ? <a href={url} draggable={false} target="_blank" rel="noopener noreferrer">{body}</a>
                : <button onClick={() => activate(item)}>{body}</button>}
            </article>;
          })}
        </div>
      </div>
      <div className={s.top}>
        <label className={s.search}><Search size={16} /><input type="search" placeholder="Buscar…" aria-label="Buscar no quadro"
          value={query} onChange={e => { search(e.target.value); move(undefined); connect(""); }} /></label>
        <div className={s.bar} role="group" aria-label="Ferramentas do quadro">
          {tools.map(([key, Icon, label]) => <button key={key} aria-pressed={tool === key} title={label} aria-label={label} onClick={() => choose(key)}><Icon /></button>)}
          <i />
          <button title="Nova nota" aria-label="Nova nota" onClick={() => write({ id: "", title: "", content: "" })}><StickyNote /></button>
          <button title="Criar página" aria-label="Criar página" onClick={() => create({ title: "Nova página", data: newSheet() })}><FilePlus2 /></button>
          <button title="Criar mapa mental" aria-label="Criar mapa mental" onClick={() => create({ title: "Novo mapa", data: newDiagram() })}><Network /></button>
          <button title="Adicionar material" aria-label="Adicionar material" onClick={add}><Paperclip /></button>
        </div>
        <button className={s.catalog} onClick={catalog}><List size={17} /> Catálogo</button>
      </div>
      {!visible.length && <div className={s.empty}>
        <strong>Nenhum material encontrado.</strong>
        <button onClick={() => search("")}>Limpar busca</button>
      </div>}
      {tool === "link" && <div className={s.hint} role="status">
        {source ? "Escolha outro material para criar ou remover a conexão." : "Escolha o primeiro material."}
        <button aria-label="Cancelar conexão" onClick={() => choose("select")}><X size={16} /></button>
      </div>}
      <div className={s.bottom}>
        <span>{visible.length === 1 ? "1 item" : visible.length + " itens"}</span>
        <div className={s.bar}>
          <button title="Enquadrar tudo" aria-label="Enquadrar tudo" onClick={() => move(frame(positions, size, true))}><Maximize /></button>
          <i />
          <button aria-label="Diminuir zoom" onClick={() => zoom(0.8)}><Minus /></button>
          <button title="Restaurar visualização" onClick={() => move(undefined)}>{Math.round(view.zoom * 100)}%</button>
          <button aria-label="Aumentar zoom" onClick={() => zoom(1.25)}><Plus /></button>
        </div>
      </div>
      {draft && <Studio initial={draft} boardId={documentItem.id} onClose={() => create(undefined)} />}
      {note && <Modal open title={note.id ? "Editar nota" : "Nova nota"} onClose={() => write(undefined)}>
        <form className={s.note} onSubmit={e => {
          e.preventDefault();
          const data = { title: note.title.trim() || "Sem título", content: note.content };
          if (note.id) updateLibraryItem(note.id, data);
          else addLibraryItem({ ...data, boardId: documentItem.id, sticky: true, type: "Documento", subtitle: "Nota do quadro" });
          write(undefined);
        }}>
          <input aria-label="Título da nota" placeholder="Título" maxLength={180} value={note.title} onChange={e => write({ ...note, title: e.target.value })} />
          <textarea aria-label="Texto da nota" placeholder="Escreva aqui…" rows={7} maxLength={30000} value={note.content ?? ""} onChange={e => write({ ...note, content: e.target.value })} />
          <Button type="submit" disabled={!note.title.trim() && !note.content?.trim()}>Salvar nota</Button>
        </form>
      </Modal>}
    </div>
  );
}
