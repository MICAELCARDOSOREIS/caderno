"use client";

import { useRef, useState } from "react";
import {
  AlignHorizontalJustifyCenter,
  AlignLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Ellipsis,
  GripHorizontal,
  Link2,
  Lock,
  Network,
  PanelsTopLeft,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { Concept, Diagram } from "@/shared/lib/studio";
import s from "../board.module.css";
import {
  MAP_BODY_Y,
  MAP_CIRCLE_Y,
  MAP_HEADER_HEIGHT,
  MAP_INKS,
  MAP_NODE_WIDTH,
} from "../model/boardConstants";
import type { MapLibraryItem, Point } from "../model/libraryTypes";
import {
  bodyArrow,
  cardHeight,
  conceptCard,
  getMapBounds,
  hiddenByCollapse,
  lines,
  moveConcept,
  routeMapEdge,
  toggleMapCards,
} from "../viewmodel/boardPresentation";

export type { MapLibraryItem };

type GroupProps = {
  item: MapLibraryItem;
  origin: Point;
  isMain: boolean;
  tool: "select" | "marquee" | "pan" | "link";
  linkSelected: boolean;
  onSelectMap?: (additive: boolean) => void;
  selectedNodeId: string;
  movingNode?: { nodeId: string; body: boolean; point: Point };
  onSelectNode: (nodeId: string) => void;
  onActivateLink: () => void;
  onRename: (title: string) => void;
  onChange: (diagram: Diagram) => void;
  canUndo: boolean;
  canRedo: boolean;
  onHistory: (action: "undo" | "redo") => void;
  onAlign: () => void;
  onAddConcept: () => void;
  onAddChild?: (parentId: string) => void;
  onAddSibling?: (nodeId: string) => void;
  onOptions: () => void;
  onMoveNodeKey: (nodeId: string, dx: number, dy: number, body: boolean) => void;
};

export function BoardMapGroup({
  item,
  origin,
  isMain,
  tool,
  linkSelected,
  onSelectMap,
  selectedNodeId,
  movingNode,
  onSelectNode,
  onActivateLink,
  onRename,
  onChange,
  canUndo,
  canRedo,
  onHistory,
  onAlign,
  onAddConcept,
  onAddChild,
  onAddSibling,
  onOptions,
  onMoveNodeKey,
}: GroupProps) {
  const map = item.studio;
  const svg = useRef<SVGSVGElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportError, setExportError] = useState(false);

  const allNodes = movingNode
    ? map.nodes.map((n) =>
        n.id === movingNode.nodeId ? moveConcept(n, movingNode.point, movingNode.body) : n,
      )
    : map.nodes;
  const { hidden, counts } = hiddenByCollapse(map);
  const nodes = allNodes.filter((n) => !hidden.has(n.id));
  const visibleEdges = map.edges.filter((e) => !hidden.has(e.from) && !hidden.has(e.to));

  const cards = !!map.cards;
  const bounds = getMapBounds(nodes, origin, cards);
  const box = (node: Concept) => conceptCard(node, node === allNodes[0]);
  const groupLeft = bounds.x;
  const groupTop = bounds.y - MAP_HEADER_HEIGHT - 10;
  const groupWidth = Math.max(MAP_NODE_WIDTH, bounds.w);
  const groupHeight = bounds.h + MAP_HEADER_HEIGHT + 10;
  const countLabel = map.nodes.length === 1 ? "1 conceito" : `${map.nodes.length} conceitos`;

  const patchNode = (id: string, update: Partial<Concept>) =>
    onChange({
      ...map,
      nodes: map.nodes.map((n) => (n.id === id ? { ...n, ...update } : n)),
    });

  return (
    <div
      className={s.mapGroup}
      role="group"
      aria-label={`Mapa mental: ${item.title || "Sem título"}`}
      data-map-group={item.id}
      data-cards={cards}
      style={{ left: groupLeft, top: groupTop, width: groupWidth, height: groupHeight }}
    >
      <svg
        ref={svg}
        className={s.mapEdges}
        width={bounds.w}
        height={bounds.h}
        style={{ top: MAP_HEADER_HEIGHT + 10 }}
        viewBox={`${bounds.x - origin.x - MAP_NODE_WIDTH / 2} ${
          bounds.y - origin.y - (cards ? 34 : MAP_CIRCLE_Y)
        } ${bounds.w} ${bounds.h}`}
        fontFamily="Arial, sans-serif"
        aria-hidden="true"
      >
        {visibleEdges.map((edge) => {
          const a = nodes.find((n) => n.id === edge.from);
          const b = nodes.find((n) => n.id === edge.to);
          if (!a || !b) return null;
          if (cards) {
            const reverse = visibleEdges.some((e) => e.from === b.id && e.to === a.id);
            const route = routeMapEdge(box(a), box(b), reverse);
            const color = MAP_INKS[b.color];
            return (
              <g key={edge.id} fill="none">
                <path
                  d={route.path}
                  stroke={color}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={b.color === "vermelho" ? "8 7" : undefined}
                />
                {reverse && <path d={route.arrow} stroke={color} strokeWidth="2" />}
                <text
                  x={route.labelX}
                  y={route.labelY}
                  textAnchor={route.textAnchor}
                  fontSize="16"
                  fill={color}
                  stroke="#fcfaf5"
                  strokeWidth="5"
                  paintOrder="stroke"
                >
                  {edge.label}
                </text>
              </g>
            );
          }
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) >= 320) {
            const nodeBox = (n: Concept) => ({
              x: n.x - MAP_NODE_WIDTH / 2,
              y: n.y - MAP_CIRCLE_Y,
              w: MAP_NODE_WIDTH,
              h: MAP_BODY_Y + cardHeight(n),
            });
            const route = routeMapEdge(
              nodeBox(a),
              nodeBox(b),
              map.edges.some((other) => other.from === b.id && other.to === a.id),
            );
            const ink = MAP_INKS[a.color];
            return (
              <g key={edge.id} stroke={ink} strokeWidth="2.3" fill="none">
                <path d={route.path} />
                <path d={route.arrow} />
                <text
                  x={route.labelX}
                  y={route.labelY}
                  fill={ink}
                  stroke="#fcfaf5"
                  strokeWidth="5"
                  paintOrder="stroke"
                  textAnchor={route.textAnchor}
                  fontSize="17"
                >
                  {edge.label}
                </text>
              </g>
            );
          }
          if (d < 146) return null;
          const bend = map.edges.some((e) => e.from === edge.to && e.to === edge.from) ? -74 : 0;
          const color = MAP_INKS[a.x > b.x ? a.color : b.color];
          const angle = Math.atan2(dy, dx);
          const offset = bend ? -26 : 0;
          const start = bend ? 65 : 72;
          return (
            <g key={edge.id} stroke={color} strokeWidth="2.4" fill="none">
              <g transform={`translate(${a.x} ${a.y}) rotate(${(angle * 180) / Math.PI})`}>
                <path d={`M ${start} ${offset} Q ${d / 2} ${bend} ${d - start} ${offset}`} />
                <path
                  transform={`translate(${d - start} ${offset}) rotate(${
                    (Math.atan2(offset - bend, d / 2 - start) * 180) / Math.PI
                  })`}
                  d="M-11 -6 L0 0 L-11 6"
                />
              </g>
              <text
                x={(a.x + b.x) / 2 - (dy / d) * bend * 0.87}
                y={(a.y + b.y) / 2 + (dx / d) * bend * 0.87 - (!bend ? 12 : dx < 0 ? -8 : 6)}
                fill={color}
                stroke="#fcfaf5"
                strokeWidth="5"
                paintOrder="stroke"
                fontSize="17"
                fontWeight="600"
                textAnchor="middle"
              >
                {edge.label}
              </text>
            </g>
          );
        })}
        {nodes.map((n) => {
          if (cards) {
            const root = n === nodes[0];
            const { x, y, w, h, title, body, titleHeight } = box(n);
            const ink = root ? "#22211f" : MAP_INKS[n.color];
            const pad = (h - titleHeight - body.length * 19) / 2;
            return (
              <g
                key={n.id}
                data-node={n.id}
                transform={`translate(${x} ${y})`}
                fill={ink}
                textAnchor="middle"
              >
                <rect width={w} height={h} rx="14" fill="white" stroke={ink} strokeWidth={root ? 2.8 : 2.2} />
                {!root && <rect width={w} height={h} rx="14" opacity=".07" />}
                {selectedNodeId === n.id && (
                  <rect
                    data-control=""
                    x="-5"
                    y="-5"
                    width={w + 10}
                    height={h + 10}
                    rx="18"
                    fill="none"
                    stroke={ink}
                    strokeDasharray="5 5"
                  />
                )}
                {title.map((line, i) => (
                  <text
                    key={i}
                    x={w / 2}
                    y={pad + 23 + i * 30}
                    className={s.handwriting}
                    fontFamily="Kalam, cursive"
                    fontSize={Math.min(
                      root ? 26 : 23,
                      ((w - 18) / Math.max(1, line.length)) * 1.55,
                    )}
                  >
                    {line}
                  </text>
                ))}
                {body.map((line, i) => (
                  <text
                    key={i}
                    x={w / 2}
                    y={pad + titleHeight + 15 + i * 19}
                    fontSize="14"
                    textLength={line.length > 20 ? w - 20 : undefined}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          }
          const ink = MAP_INKS[n.color];
          const words = lines(n.title, 12);
          const body = lines(n.text, 22);
          const fontSize = Math.min(
            29,
            90 / Math.max(1, words.length),
            230 / Math.max(1, ...words.map((w) => w.length)),
          );
          return (
            <g
              data-node={n.id}
              key={n.id}
              transform={`translate(${n.x} ${n.y})`}
              fill={ink}
              textAnchor="middle"
            >
              <circle r="69" fill="#fcfaf5" stroke={ink} strokeWidth="2.8" />
              {selectedNodeId === n.id && (
                <circle data-control="" r="76" strokeDasharray="4 6" fill="none" stroke={ink} />
              )}
              {words.map((word, i) => (
                <text
                  key={i}
                  fontFamily="Kalam, cursive"
                  className={s.handwriting}
                  fontSize={fontSize}
                  y={(i - (words.length - 1) / 2) * fontSize + fontSize * 0.35}
                >
                  {word}
                </text>
              ))}
              <path d={bodyArrow(n)} stroke={ink} fill="none" strokeWidth="2.3" />
              <g transform={`translate(${n.bodyOffset?.x ?? 0} ${n.bodyOffset?.y ?? 0})`}>
                <rect
                  x="-115"
                  y="120"
                  width="230"
                  height={cardHeight(n)}
                  rx="14"
                  fill="#fcfaf5"
                  stroke={ink}
                  strokeWidth="2"
                />
                {!body.length && (
                  <text data-control="" fontSize="16" opacity=".7" y={186}>
                    Escreva uma explicação…
                  </text>
                )}
                {body.map((line, i) => (
                  <text
                    key={i}
                    fontSize="17"
                    y={126 + cardHeight(n) / 2 + (i - (body.length - 1) / 2) * 24}
                    textLength={line.length > 18 ? 201 : undefined}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {line}
                  </text>
                ))}
              </g>
            </g>
          );
        })}
      </svg>

      <div
        className={s.mapHeader}
        data-card={item.id}
        data-map-header={item.id}
        data-main={isMain}
        data-selected={linkSelected}
        data-locked={Boolean(item.layout?.locked)}
        style={{ left: "50%", top: 0, transform: "translateX(-50%)" }}
        onClick={(e) => {
          if (tool === "link") onActivateLink();
          else if (tool === "select" && !(e.target as HTMLElement).closest("input,button")) {
            onSelectMap?.(e.shiftKey);
          }
        }}
      >
        <Network size={15} aria-hidden="true" />
        {item.layout?.locked && <Lock size={13} aria-label="Mapa travado" />}
        {tool === "link" ? (
          <span className={s.mapHeaderLabel}>{item.title || "Sem título"}</span>
        ) : (
          <input
            aria-label="Título do mapa"
            value={item.title}
            maxLength={180}
            placeholder="Título do mapa"
            onChange={(e) => onRename(e.target.value)}
            onBlur={() => {
              if (!item.title.trim()) onRename("Sem título");
            }}
          />
        )}
        <span className={s.mapCount}>{countLabel}</span>
        {tool !== "link" && (
          <>
            <button
              type="button"
              className={s.mapHeaderBtn}
              title="Adicionar ramo ao conceito selecionado"
              aria-label="Adicionar conceito"
              onClick={onAddConcept}
            >
              <Plus size={14} aria-hidden="true" /> Ramo
            </button>
            <button
              type="button"
              aria-label="Mapa em cartões"
              aria-pressed={cards}
              className={s.mapHeaderIcon}
              title={cards ? "Usar círculos" : "Usar cartões"}
              onClick={() => onChange(toggleMapCards(map))}
            >
              <PanelsTopLeft size={16} />
            </button>
            {nodes.length > 1 && (
              <button
                type="button"
                aria-label="Alinhar em linha"
                title="Alinhar em linha"
                className={s.mapHeaderIcon}
                onClick={onAlign}
              >
                <AlignHorizontalJustifyCenter size={16} />
              </button>
            )}
            {canUndo && (
              <button
                type="button"
                aria-label="Desfazer no mapa"
                title="Desfazer"
                className={s.mapHeaderIcon}
                onClick={() => onHistory("undo")}
              >
                <Undo2 size={16} />
              </button>
            )}
            {canRedo && (
              <button
                type="button"
                aria-label="Refazer no mapa"
                title="Refazer"
                className={s.mapHeaderIcon}
                onClick={() => onHistory("redo")}
              >
                <Redo2 size={16} />
              </button>
            )}
            <button
              type="button"
              className={s.mapHeaderIcon}
              title="Exportar mapa"
              aria-label="Exportar mapa"
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((open) => !open)}
            >
              <Download size={16} />
            </button>
            {exportOpen && (
              <div className={s.mapDownloads}>
                {["PNG", "SVG", "PDF"].map((format) => (
                  <button
                    key={format}
                    type="button"
                    onClick={async () => {
                      if (!svg.current) return;
                      setExportError(false);
                      const viewBox = svg.current.viewBox.baseVal;
                      try {
                        const { exportDiagram } = await import("@/shared/ui/studio/export");
                        await exportDiagram(
                          svg.current,
                          [
                            viewBox.x - 14,
                            viewBox.y - 14,
                            viewBox.width + 28,
                            viewBox.height + 28,
                          ],
                          item.title,
                          format,
                        );
                        setExportOpen(false);
                      } catch {
                        setExportError(true);
                      }
                    }}
                  >
                    {format}
                  </button>
                ))}
                {exportError && <span role="alert">Falha ao exportar.</span>}
              </div>
            )}
            <button
              type="button"
              data-options=""
              className={s.mapHeaderIcon}
              title="Mais opções"
              aria-label={`Mais opções de ${item.title || "mapa"}`}
              onClick={onOptions}
            >
              <Ellipsis size={16} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {nodes.map((n) => {
        const card = box(n);
        const titleRows = Math.max(1, lines(n.title, cards ? 15 : 12).length);
        const bodyRows = Math.max(1, lines(n.text, 22).length);
        return (
          <article
            key={n.id}
            className={s.mapNode}
            data-map-item={item.id}
            data-map-node={n.id}
            data-selected={n.id === selectedNodeId || linkSelected}
            style={{
              left: origin.x + n.x - groupLeft,
              top: origin.y + n.y - groupTop,
              width: MAP_NODE_WIDTH,
              color: MAP_INKS[n.color],
              height: cards ? card.h : MAP_BODY_Y,
            }}
            onClick={tool === "link" ? onActivateLink : undefined}
            onFocus={() => {
              if (tool === "select") onSelectNode(n.id);
            }}
            onKeyDown={(e) => {
              if (tool !== "select") return;
              if (e.key === "Tab" && !e.shiftKey && onAddChild) {
                e.preventDefault();
                e.stopPropagation();
                onAddChild(n.id);
                return;
              }
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !(e.target as HTMLElement).closest("button,select,textarea") &&
                onAddSibling
              ) {
                e.preventDefault();
                e.stopPropagation();
                onAddSibling(n.id);
                return;
              }
              if (!e.shiftKey) return;
              if ((e.target as HTMLElement).closest("input,textarea,select")) return;
              const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
              const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
              if (!dx && !dy) return;
              e.preventDefault();
              onMoveNodeKey(
                n.id,
                dx * 20,
                dy * 20,
                !!(e.target as HTMLElement).closest("[data-map-body]"),
              );
            }}
          >
            <textarea
              className={s.mapNodeTitle}
              aria-label={`Nome de ${n.title || "conceito"}`}
              value={n.title}
              rows={titleRows}
              style={
                cards
                  ? {
                      top: card.titleHeight / 2 + (n === allNodes[0] ? 22 : 16),
                      width: card.w - 18,
                      height: card.titleHeight,
                      padding: 0,
                      borderRadius: 4,
                      fontSize: 21,
                      lineHeight: "30px",
                    }
                  : { top: MAP_CIRCLE_Y, fontSize: Math.min(24, 86 / titleRows) }
              }
              maxLength={42}
              placeholder="Conceito"
              onKeyDown={(e) => {
                if (e.key === "Tab" && !e.shiftKey && onAddChild) {
                  e.preventDefault();
                  e.stopPropagation();
                  onAddChild(n.id);
                  return;
                }
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.stopPropagation();
                  if (onAddSibling) onAddSibling(n.id);
                  else e.currentTarget.blur();
                }
              }}
              onChange={(e) => patchNode(n.id, { title: e.target.value })}
            />
            {!cards && (
              <div
                data-map-body=""
                className={s.mapBody}
                style={{
                  left: n.bodyOffset?.x ?? 0,
                  top: MAP_BODY_Y + (n.bodyOffset?.y ?? 0),
                  height: cardHeight(n),
                }}
              >
                <textarea
                  className={s.mapNodeBody}
                  aria-label={`Explicação de ${n.title || "conceito"}`}
                  value={n.text}
                  rows={bodyRows}
                  style={{ top: 0, height: "100%" }}
                  placeholder="Escreva uma explicação…"
                  onChange={(e) => patchNode(n.id, { text: e.target.value })}
                />
                <button
                  type="button"
                  data-map-grip=""
                  className={s.mapNodeGrip}
                  aria-label={`Mover explicação de ${n.title || "conceito"} (Shift + setas)`}
                  title="Arraste ou use Shift + setas para mover a explicação"
                >
                  <GripHorizontal size={16} aria-hidden="true" />
                </button>
              </div>
            )}
            <div className={s.mapNodeFoot} style={{ top: cards ? card.h : MAP_CIRCLE_Y + 72 }}>
              {map.edges.some((e) => e.from === n.id) && (
                <button
                  type="button"
                  className={s.collapseBtn}
                  aria-label={
                    n.collapsed
                      ? `Expandir galho de ${n.title || "conceito"}`
                      : `Recolher galho de ${n.title || "conceito"}`
                  }
                  aria-expanded={!n.collapsed}
                  title={n.collapsed ? "Expandir galho" : "Recolher galho"}
                  onClick={(e) => {
                    e.stopPropagation();
                    patchNode(n.id, { collapsed: !n.collapsed });
                  }}
                >
                  {n.collapsed ? (
                    <ChevronRight size={13} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={13} aria-hidden="true" />
                  )}
                  {n.collapsed && counts.get(n.id) ? <span>+{counts.get(n.id)}</span> : null}
                </button>
              )}
              <button
                type="button"
                data-map-grip=""
                className={s.mapNodeGrip}
                aria-label={`Mover conceito ${n.title || "Sem nome"} (Shift + setas)`}
                title="Arraste ou use Shift + setas para mover · Tab filho · Enter irmão"
              >
                <GripHorizontal size={14} aria-hidden="true" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

type ConnectBarProps = {
  item: MapLibraryItem;
  node: Concept;
  onChange: (diagram: Diagram) => void;
  onClose: () => void;
};

export function MapConnectBar({ item, node, onChange, onClose }: ConnectBarProps) {
  const [panel, setPanel] = useState<"links" | "text" | null>(null);
  const [target, setTarget] = useState("");
  const [label, setLabel] = useState("");
  const map = item.studio;
  const multiple = map.nodes.length > 1;
  const links = map.edges.filter((e) => e.from === node.id || e.to === node.id);
  const peers = map.nodes.filter(
    (n) => n.id !== node.id && !links.some((e) => e.from === node.id && e.to === n.id),
  );
  const destination = peers.find((n) => n.id === target);
  const patch = (update: Partial<Concept>) =>
    onChange({
      ...map,
      nodes: map.nodes.map((n) => (n.id === node.id ? { ...n, ...update } : n)),
    });

  return (
    <aside
      className={s.mapConnect}
      data-map-connect=""
      aria-label={`Ações de ${node.title || "conceito"}`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && panel) {
          e.stopPropagation();
          setPanel(null);
        }
      }}
    >
      <strong title={node.title}>{node.title || "Conceito"}</strong>
      {(!map.cards || node !== map.nodes[0]) &&
        (Object.keys(MAP_INKS) as Concept["color"][]).map((color) => (
          <button
            key={color}
            type="button"
            className={s.inkChoice}
            title={`Usar ${color}`}
            aria-label={`Usar ${color}`}
            aria-pressed={color === node.color}
            onClick={() => patch({ color })}
          >
            <span style={{ background: MAP_INKS[color] }}>
              {node.color === color && <Check size={13} />}
            </span>
          </button>
        ))}
      {map.cards && (
        <button
          type="button"
          title="Editar explicação"
          aria-label="Editar explicação"
          aria-expanded={panel === "text"}
          onClick={() => setPanel(panel === "text" ? null : "text")}
        >
          <AlignLeft size={17} />
        </button>
      )}
      {multiple && (
        <>
          <button
            type="button"
            aria-label="Conexões"
            aria-expanded={panel === "links"}
            onClick={() => setPanel(panel === "links" ? null : "links")}
          >
            <Link2 size={16} /> Conexões
          </button>
          <button
            type="button"
            title="Excluir conceito"
            aria-label="Excluir conceito"
            onClick={() => {
              onChange({
                ...map,
                nodes: map.nodes.filter((n) => n.id !== node.id),
                edges: map.edges.filter((e) => e.from !== node.id && e.to !== node.id),
              });
              onClose();
            }}
          >
            <Trash2 size={16} />
          </button>
        </>
      )}
      <button type="button" title="Fechar" aria-label="Fechar painel de conexões" onClick={onClose}>
        <X size={16} />
      </button>
      {panel === "text" && map.cards && (
        <div className={s.mapInspector}>
          <textarea
            aria-label={`Explicação de ${node.title || "conceito"}`}
            placeholder="Escreva uma explicação…"
            rows={3}
            value={node.text}
            onChange={(e) => patch({ text: e.target.value })}
          />
        </div>
      )}
      {panel === "links" && multiple && (
        <div className={s.mapInspector}>
          <strong>Conexões de {node.title || "conceito"}</strong>
          {links.map((edge) => {
            const outgoing = edge.from === node.id;
            const peer =
              map.nodes.find((n) => n.id === (outgoing ? edge.to : edge.from))?.title || "conceito";
            const direction = outgoing ? "para " + peer : "de " + peer;
            return (
              <div key={edge.id} className={s.mapRelation}>
                <span title={direction}>
                  {outgoing ? "→" : "←"} {peer}
                </span>
                <input
                  aria-label={"Relação " + direction}
                  placeholder="Relação"
                  value={edge.label}
                  maxLength={22}
                  onChange={(e) =>
                    onChange({
                      ...map,
                      edges: map.edges.map((link) =>
                        link.id === edge.id ? { ...link, label: e.target.value } : link,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  title="Remover conexão"
                  aria-label={"Remover conexão " + direction}
                  onClick={() =>
                    onChange({ ...map, edges: map.edges.filter((e) => e.id !== edge.id) })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
          {peers.length > 0 && (
            <form
              className={s.mapRelation}
              onSubmit={(e) => {
                e.preventDefault();
                if (!destination) return;
                onChange({
                  ...map,
                  edges: [
                    ...map.edges,
                    {
                      id: crypto.randomUUID(),
                      from: node.id,
                      to: destination.id,
                      label: label.trim(),
                    },
                  ],
                });
                setTarget("");
                setLabel("");
              }}
            >
              <select
                aria-label="Conectar ao conceito"
                value={destination?.id ?? ""}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">Conectar a…</option>
                {peers.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title || "Sem nome"}
                  </option>
                ))}
              </select>
              {destination && (
                <>
                  <input
                    aria-label="Rótulo da conexão"
                    placeholder="Relação (opcional)"
                    maxLength={22}
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                  />
                  <button type="submit" aria-label="Conectar" title="Conectar">
                    <Check size={17} />
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      )}
    </aside>
  );
}
