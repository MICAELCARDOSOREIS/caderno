"use client";

import { memo } from "react";
import { ChevronDown, ChevronRight, GripHorizontal } from "lucide-react";
import type { Concept } from "@/shared/lib/studio";
import s from "./boardStyles";
import {
  MAP_BODY_Y,
  MAP_CIRCLE_Y,
  MAP_INKS,
  MAP_NODE_WIDTH,
} from "../model/boardConstants";
import type { Point } from "../model/libraryTypes";
import { cardHeight, conceptCard, lines } from "../viewmodel/boardPresentation";

type Props = {
  itemId: string;
  node: Concept;
  isRoot: boolean;
  origin: Point;
  groupLeft: number;
  groupTop: number;
  cards: boolean;
  tool: "select" | "marquee" | "pan" | "link";
  selected: boolean;
  hasChildren: boolean;
  collapsedCount: number;
  onSelectNode: (nodeId: string) => void;
  onActivateLink: () => void;
  onPatchNode: (nodeId: string, update: Partial<Concept>) => void;
  onAddChild?: (parentId: string) => void;
  onAddSibling?: (nodeId: string) => void;
  onMoveNodeKey: (nodeId: string, dx: number, dy: number, body: boolean) => void;
};

export const BoardMapNode = memo(function BoardMapNode({
  itemId,
  node,
  isRoot,
  origin,
  groupLeft,
  groupTop,
  cards,
  tool,
  selected,
  hasChildren,
  collapsedCount,
  onSelectNode,
  onActivateLink,
  onPatchNode,
  onAddChild,
  onAddSibling,
  onMoveNodeKey,
}: Props) {
  const card = conceptCard(node, isRoot);
  const titleRows = Math.max(1, lines(node.title, cards ? 15 : 12).length);
  const bodyRows = Math.max(1, lines(node.text, 22).length);

  return (
    <article
      className={s.mapNode}
      data-map-item={itemId}
      data-map-node={node.id}
      data-selected={selected}
      style={{
        left: origin.x + node.x - groupLeft,
        top: origin.y + node.y - groupTop,
        width: MAP_NODE_WIDTH,
        color: MAP_INKS[node.color],
        height: cards ? card.h : MAP_BODY_Y,
      }}
      onClick={tool === "link" ? onActivateLink : undefined}
      onFocus={() => {
        if (tool === "select") onSelectNode(node.id);
      }}
      onKeyDown={(e) => {
        if (tool !== "select") return;
        if (e.key === "Tab" && !e.shiftKey && onAddChild) {
          e.preventDefault();
          e.stopPropagation();
          onAddChild(node.id);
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
          onAddSibling(node.id);
          return;
        }
        if (!e.shiftKey) return;
        if ((e.target as HTMLElement).closest("input,textarea,select")) return;
        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
        if (!dx && !dy) return;
        e.preventDefault();
        onMoveNodeKey(
          node.id,
          dx * 20,
          dy * 20,
          !!(e.target as HTMLElement).closest("[data-map-body]"),
        );
      }}
    >
      <textarea
        className={s.mapNodeTitle}
        aria-label={`Nome de ${node.title || "conceito"}`}
        value={node.title}
        rows={titleRows}
        style={
          cards
            ? {
                top: card.titleHeight / 2 + (isRoot ? 22 : 16),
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
            onAddChild(node.id);
            return;
          }
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            if (onAddSibling) onAddSibling(node.id);
            else e.currentTarget.blur();
          }
        }}
        onChange={(e) => onPatchNode(node.id, { title: e.target.value })}
      />
      {!cards && (
        <div
          data-map-body=""
          className={s.mapBody}
          style={{
            left: node.bodyOffset?.x ?? 0,
            top: MAP_BODY_Y + (node.bodyOffset?.y ?? 0),
            height: cardHeight(node),
          }}
        >
          <textarea
            className={s.mapNodeBody}
            aria-label={`Explicação de ${node.title || "conceito"}`}
            value={node.text}
            rows={bodyRows}
            style={{ top: 0, height: "100%" }}
            placeholder="Escreva uma explicação…"
            onChange={(e) => onPatchNode(node.id, { text: e.target.value })}
          />
          <button
            type="button"
            data-map-grip=""
            className={s.mapNodeGrip}
            aria-label={`Mover explicação de ${node.title || "conceito"} (Shift + setas)`}
            title="Arraste ou use Shift + setas para mover a explicação"
          >
            <GripHorizontal size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className={s.mapNodeFoot} style={{ top: cards ? card.h : MAP_CIRCLE_Y + 72 }}>
        {hasChildren && (
          <button
            type="button"
            className={s.collapseBtn}
            aria-label={
              node.collapsed
                ? `Expandir galho de ${node.title || "conceito"}`
                : `Recolher galho de ${node.title || "conceito"}`
            }
            aria-expanded={!node.collapsed}
            title={node.collapsed ? "Expandir galho" : "Recolher galho"}
            onClick={(e) => {
              e.stopPropagation();
              onPatchNode(node.id, { collapsed: !node.collapsed });
            }}
          >
            {node.collapsed ? (
              <ChevronRight size={13} aria-hidden="true" />
            ) : (
              <ChevronDown size={13} aria-hidden="true" />
            )}
            {node.collapsed && collapsedCount ? <span>+{collapsedCount}</span> : null}
          </button>
        )}
        <button
          type="button"
          data-map-grip=""
          className={s.mapNodeGrip}
          aria-label={`Mover conceito ${node.title || "Sem nome"} (Shift + setas)`}
          title="Arraste ou use Shift + setas para mover · Tab filho · Enter irmão"
        >
          <GripHorizontal size={14} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
});
