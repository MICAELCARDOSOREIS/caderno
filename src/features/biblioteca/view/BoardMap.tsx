"use client";

import { memo, useRef, useState } from "react";
import {
  AlignHorizontalJustifyCenter,
  AlignLeft,
  Check,
  Download,
  Ellipsis,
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
import s from "./boardStyles";
import {
  MAP_HEADER_HEIGHT,
  MAP_INKS,
  MAP_NODE_WIDTH,
} from "../model/boardConstants";
import type { MapLibraryItem, Point } from "../model/libraryTypes";
import {
  getMapBounds,
  hiddenByCollapse,
  moveConcept,
  toggleMapCards,
} from "../viewmodel/boardPresentation";
import { BoardMapEdges } from "./BoardMapEdges";
import { BoardMapNode } from "./BoardMapNode";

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

export const BoardMapGroup = memo(function BoardMapGroup({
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
      <BoardMapEdges
        svgRef={svg}
        map={map}
        nodes={nodes}
        visibleEdges={visibleEdges}
        bounds={bounds}
        origin={origin}
        cards={cards}
        selectedNodeId={selectedNodeId}
      />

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

      {nodes.map((n) => (
        <BoardMapNode
          key={n.id}
          itemId={item.id}
          node={n}
          isRoot={n === allNodes[0]}
          origin={origin}
          groupLeft={groupLeft}
          groupTop={groupTop}
          cards={cards}
          tool={tool}
          selected={n.id === selectedNodeId || linkSelected}
          hasChildren={map.edges.some((e) => e.from === n.id)}
          collapsedCount={counts.get(n.id) ?? 0}
          onSelectNode={onSelectNode}
          onActivateLink={onActivateLink}
          onPatchNode={patchNode}
          onAddChild={onAddChild}
          onAddSibling={onAddSibling}
          onMoveNodeKey={onMoveNodeKey}
        />
      ))}
    </div>
  );
});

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
