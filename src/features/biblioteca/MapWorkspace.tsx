"use client";

import { useState, type PointerEvent } from "react";
import { ArrowLeft, Network, Plus, Trash2 } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import type { Concept, Diagram } from "@/shared/lib/studio";
import s from "./board.module.css";

const ink = { marrom: "#563b30", azul: "#2469a4", vermelho: "#b43b26" } as const;
type Drag = { id: string; pointerId: number; x: number; y: number; originalX: number; originalY: number };

type Props = {
  item: LibraryItem & { studio: Diagram };
  onClose: () => void;
  onRename: (title: string) => void;
  onChange: (map: Diagram) => void;
};

export function MapWorkspace({ item, onClose, onRename, onChange }: Props) {
  const [selected, setSelected] = useState(item.studio.nodes[0]?.id ?? "");
  const [target, setTarget] = useState("");
  const [label, setLabel] = useState("");
  const [drag, setDrag] = useState<Drag>();
  const map = item.studio;
  const node = map.nodes.find(n => n.id === selected) ?? map.nodes[0];
  const patch = (id: string, update: Partial<Concept>) =>
    onChange({ ...map, nodes: map.nodes.map(n => (n.id === id ? { ...n, ...update } : n)) });

  const add = () => {
    let x = Math.max(24, (node?.x ?? 40) + 250);
    const y = Math.max(24, node?.y ?? 40);
    while (map.nodes.some(n => Math.abs(n.x - x) < 210 && Math.abs(n.y - y) < 120)) x += 240;
    const next: Concept = { id: crypto.randomUUID(), title: "Novo conceito", text: "", x, y, color: "azul" };
    onChange({ ...map, nodes: [...map.nodes, next] });
    setSelected(next.id);
  };

  const start = (e: PointerEvent<HTMLElement>, n: Concept) => {
    e.stopPropagation();
    if (e.button !== 0 || (e.target as HTMLElement).closest("input,textarea,select,button")) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setSelected(n.id);
    setDrag({ id: n.id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, originalX: n.x, originalY: n.y });
  };

  const move = (e: PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    if (!drag || drag.pointerId !== e.pointerId) return;
    patch(drag.id, {
      x: Math.max(16, Math.round(drag.originalX + e.clientX - drag.x)),
      y: Math.max(16, Math.round(drag.originalY + e.clientY - drag.y)),
    });
  };

  const stop = (e: PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    if (drag?.pointerId !== e.pointerId) return;
    setDrag(undefined);
  };

  const canvasWidth = Math.max(960, ...map.nodes.map(n => n.x + 280));
  const canvasHeight = Math.max(520, ...map.nodes.map(n => n.y + 220));
  const countLabel = map.nodes.length === 1 ? "1 conceito" : `${map.nodes.length} conceitos`;

  return (
    <div className={s.mapWorkspace} role="region" aria-label={`Mapa mental: ${item.title || "Sem título"}`}>
      <header className={s.mapTop}>
        <button type="button" className={s.mapBack} onClick={onClose}>
          <ArrowLeft size={17} aria-hidden="true" /> Voltar ao quadro
        </button>
        <div className={s.mapTitle}>
          <Network size={17} aria-hidden="true" />
          <input
            aria-label="Título do mapa"
            value={item.title}
            maxLength={180}
            placeholder="Título do mapa"
            onChange={e => onRename(e.target.value)}
          />
          <span>{countLabel}</span>
        </div>
        <button type="button" className={s.mapAdd} onClick={add}>
          <Plus size={17} aria-hidden="true" /> Adicionar conceito
        </button>
      </header>
      <div className={s.mapArea}>
        <svg className={s.mapEdges} style={{ width: canvasWidth, height: canvasHeight }} aria-hidden="true">
          {map.edges.map(edge => {
            const a = map.nodes.find(n => n.id === edge.from);
            const b = map.nodes.find(n => n.id === edge.to);
            if (!a || !b) return null;
            const right = b.x >= a.x;
            const x1 = right ? a.x + 190 : a.x;
            const y1 = a.y + 56;
            const x2 = right ? b.x : b.x + 190;
            const y2 = b.y + 56;
            const mid = (x1 + x2) / 2;
            const arrow = right ? `M${x2 - 8} ${y2 - 5} l8 5 -8 5` : `M${x2 + 8} ${y2 - 5} l-8 5 8 5`;
            return (
              <g key={edge.id} fill="none" stroke={ink[a.color]} strokeWidth="2">
                <path d={`M${x1} ${y1} C${mid} ${y1},${mid} ${y2},${x2} ${y2}`} />
                <path d={arrow} />
                {edge.label && (
                  <text x={mid} y={(y1 + y2) / 2 - 6} textAnchor="middle" fill={ink[a.color]} stroke="none">
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {map.nodes.map(n => (
          <article
            key={n.id}
            className={s.mapNode}
            data-selected={n.id === node?.id}
            style={{ left: n.x, top: n.y, borderColor: ink[n.color] }}
            onFocus={() => setSelected(n.id)}
            onPointerDown={e => start(e, n)}
            onPointerMove={move}
            onPointerUp={stop}
            onPointerCancel={stop}
          >
            <input
              aria-label={`Nome de ${n.title || "conceito"}`}
              value={n.title}
              maxLength={42}
              onChange={e => patch(n.id, { title: e.target.value })}
            />
            <textarea
              aria-label={`Explicação de ${n.title || "conceito"}`}
              value={n.text}
              rows={3}
              placeholder="Escreva uma explicação…"
              onChange={e => patch(n.id, { text: e.target.value })}
            />
            <select
              aria-label={`Tinta de ${n.title || "conceito"}`}
              value={n.color}
              onChange={e => patch(n.id, { color: e.target.value as Concept["color"] })}
            >
              {Object.keys(ink).map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </article>
        ))}
      </div>
      {node && (
        <aside className={s.mapConnect}>
          <strong>Conexões de {node.title || "Sem nome"}</strong>
          <div className={s.mapConnectFields}>
            <select aria-label="Conectar ao conceito" value={target} onChange={e => setTarget(e.target.value)}>
              <option value="">Escolher conceito</option>
              {map.nodes
                .filter(n => n.id !== node.id && !map.edges.some(edge => edge.from === node.id && edge.to === n.id))
                .map(n => (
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
              disabled={!target}
              onClick={() => {
                onChange({ ...map, edges: [...map.edges, { id: crypto.randomUUID(), from: node.id, to: target, label }] });
                setTarget("");
                setLabel("");
              }}
            >
              <Network size={15} aria-hidden="true" /> Conectar
            </button>
          </div>
          <div className={s.mapEdgeList}>
            {map.edges
              .filter(e => e.from === node.id)
              .map(e => (
                <button
                  type="button"
                  key={e.id}
                  aria-label={`Remover conexão para ${map.nodes.find(n => n.id === e.to)?.title ?? "conceito"}`}
                  onClick={() => onChange({ ...map, edges: map.edges.filter(edge => edge.id !== e.id) })}
                >
                  <span>
                    {map.nodes.find(n => n.id === e.to)?.title} {e.label && `· ${e.label}`}
                  </span>
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              ))}
          </div>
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
              setSelected(remaining[0]?.id ?? "");
            }}
          >
            Excluir conceito
          </button>
        </aside>
      )}
    </div>
  );
}
