"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Ellipsis, GripHorizontal, Network, Plus, Trash2, X } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import type { Concept, Diagram } from "@/shared/lib/studio";
import {
  MAP_HEADER_HEIGHT,
  MAP_NODE_MIN_HEIGHT,
  MAP_NODE_WIDTH,
  getMapBounds,
  nextConceptPosition,
  routeMapEdge,
  type Point,
} from "./mapGeometry";
import s from "./board.module.css";

export const MAP_INKS = {
  marrom: "#563b30",
  azul: "#2469a4",
  vermelho: "#b43b26",
} as const;

export type MapLibraryItem = LibraryItem & { studio: Diagram };

type GroupProps = {
  item: MapLibraryItem;
  origin: Point;
  isMain: boolean;
  tool: "select" | "pan" | "link";
  linkSelected: boolean;
  selectedNodeId: string;
  movingNode?: { nodeId: string; x: number; y: number };
  onSelectNode: (nodeId: string) => void;
  onActivateLink: () => void;
  onRename: (title: string) => void;
  onChange: (diagram: Diagram) => void;
  onAddConcept: () => void;
  onOptions: () => void;
  onMoveNodeKey: (nodeId: string, dx: number, dy: number) => void;
};

export function BoardMapGroup({
  item,
  origin,
  isMain,
  tool,
  linkSelected,
  selectedNodeId,
  movingNode,
  onSelectNode,
  onActivateLink,
  onRename,
  onChange,
  onAddConcept,
  onOptions,
  onMoveNodeKey,
}: GroupProps) {
  const map = item.studio;
  const nodeRefs = useRef(new Map<string, HTMLElement>());
  const [heights, setHeights] = useState<Map<string, number>>(() => new Map());

  const nodes = movingNode
    ? map.nodes.map(n => (n.id === movingNode.nodeId ? { ...n, x: movingNode.x, y: movingNode.y } : n))
    : map.nodes;

  useLayoutEffect(() => {
    setHeights(prev => {
      let changed = false;
      const next = new Map<string, number>();
      for (const node of map.nodes) {
        const measured = nodeRefs.current.get(node.id)?.offsetHeight ?? 0;
        const value = measured > 0 ? measured : MAP_NODE_MIN_HEIGHT;
        next.set(node.id, value);
        if (Math.abs((prev.get(node.id) ?? MAP_NODE_MIN_HEIGHT) - value) >= 1) changed = true;
      }
      return changed || next.size !== prev.size ? next : prev;
    });
  }, [map.nodes]);

  const bounds = getMapBounds(nodes, origin, heights);
  const groupLeft = bounds.x;
  const groupTop = bounds.y - MAP_HEADER_HEIGHT - 10;
  const groupWidth = Math.max(MAP_NODE_WIDTH, bounds.w);
  const groupHeight = bounds.h + MAP_HEADER_HEIGHT + 10;
  const countLabel = map.nodes.length === 1 ? "1 conceito" : `${map.nodes.length} conceitos`;

  const patchNode = (id: string, update: Partial<Concept>) =>
    onChange({
      ...map,
      nodes: map.nodes.map(n => (n.id === id ? { ...n, ...update } : n)),
    });

  return (
    <div
      className={s.mapGroup}
      role="group"
      aria-label={`Mapa mental: ${item.title || "Sem título"}`}
      data-map-group={item.id}
      style={{ left: groupLeft, top: groupTop, width: groupWidth, height: groupHeight }}
    >
      <svg className={s.mapEdges} width="1" height="1" aria-hidden="true">
        {map.edges.map(edge => {
          const a = nodes.find(n => n.id === edge.from);
          const b = nodes.find(n => n.id === edge.to);
          if (!a || !b) return null;
          const aBox = {
            x: origin.x + a.x - groupLeft,
            y: origin.y + a.y - groupTop,
            w: MAP_NODE_WIDTH,
            h: heights.get(a.id) ?? MAP_NODE_MIN_HEIGHT,
          };
          const bBox = {
            x: origin.x + b.x - groupLeft,
            y: origin.y + b.y - groupTop,
            w: MAP_NODE_WIDTH,
            h: heights.get(b.id) ?? MAP_NODE_MIN_HEIGHT,
          };
          const hasReverse = map.edges.some(other => other.from === edge.to && other.to === edge.from);
          const routed = routeMapEdge(aBox, bBox, hasReverse);
          const color = MAP_INKS[a.color];
          return (
            <g key={edge.id} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={routed.path} />
              <path d={routed.arrow} />
              {edge.label && (
                <text
                  x={routed.labelX}
                  y={routed.labelY}
                  textAnchor={routed.textAnchor}
                  fill={color}
                  stroke="var(--paper)"
                  strokeWidth="6"
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {edge.label}
                </text>
              )}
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
        style={{ left: 0, top: 0 }}
        onClick={tool === "link" ? onActivateLink : undefined}
      >
        <Network size={15} aria-hidden="true" />
        {tool === "link" ? (
          <span className={s.mapHeaderLabel}>{item.title || "Sem título"}</span>
        ) : (
          <input
            aria-label="Título do mapa"
            value={item.title}
            maxLength={180}
            placeholder="Título do mapa"
            onChange={e => onRename(e.target.value)}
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
              title="Adicionar conceito"
              aria-label="Adicionar conceito"
              onClick={onAddConcept}
            >
              <Plus size={14} aria-hidden="true" /> Conceito
            </button>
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

      {nodes.map(n => {
        const titleRows = Math.min(3, Math.max(1, Math.ceil((n.title.length || 1) / 27)));
        const bodyRows = Math.min(6, Math.max(2, n.text.split("\n").reduce((acc, line) => acc + Math.max(1, Math.ceil(line.length / 28)), 0)));
        return (
          <article
            key={n.id}
            ref={el => {
              if (el) nodeRefs.current.set(n.id, el);
              else nodeRefs.current.delete(n.id);
            }}
            className={s.mapNode}
            data-map-item={item.id}
            data-map-node={n.id}
            data-selected={n.id === selectedNodeId || linkSelected}
            style={{
              left: origin.x + n.x - groupLeft,
              top: origin.y + n.y - groupTop,
              width: MAP_NODE_WIDTH,
              borderColor: MAP_INKS[n.color],
            }}
            onClick={tool === "link" ? onActivateLink : undefined}
            onFocus={() => {
              if (tool === "select") onSelectNode(n.id);
            }}
            onKeyDown={e => {
              if (!e.shiftKey || tool !== "select") return;
              if ((e.target as HTMLElement).closest("input,textarea,select")) return;
              const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
              const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
              if (!dx && !dy) return;
              e.preventDefault();
              onMoveNodeKey(n.id, dx * 20, dy * 20);
            }}
          >
            <textarea
              className={s.mapNodeTitle}
              aria-label={`Nome de ${n.title || "conceito"}`}
              value={n.title}
              rows={titleRows}
              maxLength={42}
              placeholder="Conceito"
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onChange={e => patchNode(n.id, { title: e.target.value })}
            />
            <textarea
              className={s.mapNodeBody}
              aria-label={`Explicação de ${n.title || "conceito"}`}
              value={n.text}
              rows={bodyRows}
              placeholder="Escreva uma explicação…"
              onChange={e => patchNode(n.id, { text: e.target.value })}
            />
            <div className={s.mapNodeFoot}>
              <i className={s.mapNodeDot} style={{ background: MAP_INKS[n.color] }} aria-hidden="true" />
              <select
                aria-label={`Tinta de ${n.title || "conceito"}`}
                value={n.color}
                onChange={e => patchNode(n.id, { color: e.target.value as Concept["color"] })}
              >
                {Object.keys(MAP_INKS).map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button
                type="button"
                data-map-grip=""
                className={s.mapNodeGrip}
                aria-label={`Mover conceito ${n.title || "Sem nome"} (Shift + setas)`}
                title="Arraste ou use Shift + setas para mover"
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
  onSelectNode: (nodeId: string) => void;
  onChange: (diagram: Diagram) => void;
  onClose: () => void;
};

export function MapConnectBar({ item, node, onSelectNode, onChange, onClose }: ConnectBarProps) {
  const [target, setTarget] = useState("");
  const [label, setLabel] = useState("");
  const map = item.studio;

  const peers = map.nodes.filter(
    n => n.id !== node.id && !map.edges.some(edge => edge.from === node.id && edge.to === n.id),
  );
  const safeTarget = peers.some(p => p.id === target) ? target : "";
  const outgoing = map.edges.filter(e => e.from === node.id);

  function addConcept() {
    const pos = nextConceptPosition(map, node);
    const next: Concept = {
      id: crypto.randomUUID(),
      title: "Novo conceito",
      text: "",
      x: pos.x,
      y: pos.y,
      color: "azul",
    };
    onChange({ ...map, nodes: [...map.nodes, next] });
    onSelectNode(next.id);
  }

  return (
    <aside className={s.mapConnect} data-map-connect="" aria-label={`Conexões de ${node.title || "Sem nome"}`}>
      <div className={s.mapConnectHead}>
        <strong>Conexões de {node.title || "Sem nome"}</strong>
        <div className={s.mapConnectActions}>
          <button type="button" onClick={addConcept}>
            <Plus size={14} aria-hidden="true" /> Novo conceito
          </button>
          <button
            type="button"
            className={s.mapDelete}
            disabled={map.nodes.length <= 1}
            onClick={() => {
              const remaining = map.nodes.filter(n => n.id !== node.id);
              onChange({
                ...map,
                nodes: remaining,
                edges: map.edges.filter(e => e.from !== node.id && e.to !== node.id),
              });
              onSelectNode(remaining[0]?.id ?? "");
            }}
          >
            Excluir conceito
          </button>
          <button type="button" aria-label="Fechar painel de conexões" onClick={onClose}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className={s.mapConnectFields}>
        <select aria-label="Conectar ao conceito" value={safeTarget} onChange={e => setTarget(e.target.value)}>
          <option value="">Escolher conceito</option>
          {peers.map(n => (
            <option key={n.id} value={n.id}>
              {n.title || "Sem nome"}
            </option>
          ))}
        </select>
        <input
          aria-label="Rótulo da conexão"
          placeholder="Relação (opcional)"
          value={label}
          maxLength={22}
          onChange={e => setLabel(e.target.value)}
        />
        <button
          type="button"
          disabled={!safeTarget}
          onClick={() => {
            if (!safeTarget) return;
            onChange({
              ...map,
              edges: [...map.edges, { id: crypto.randomUUID(), from: node.id, to: safeTarget, label: label.trim() }],
            });
            setTarget("");
            setLabel("");
          }}
        >
          <Network size={15} aria-hidden="true" /> Conectar
        </button>
      </div>
      {outgoing.length > 0 && (
        <div className={s.mapEdgeList}>
          {outgoing.map(e => {
            const destTitle = map.nodes.find(n => n.id === e.to)?.title ?? "conceito";
            return (
              <button
                type="button"
                key={e.id}
                aria-label={`Remover conexão para ${destTitle}`}
                onClick={() => onChange({ ...map, edges: map.edges.filter(edge => edge.id !== e.id) })}
              >
                <span>
                  {destTitle} {e.label && `· ${e.label}`}
                </span>
                <Trash2 size={14} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
