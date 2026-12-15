"use client";
import { WorkspaceBlockCard } from "./WorkspaceBlockCard";

import { memo, type CSSProperties, type RefObject } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Ellipsis,
  FileText,
  GripHorizontal,
  Link2,
  Lock,
  StickyNote,
} from "lucide-react";
import { studioText } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import s from "./boardStyles";
import { BOARD_CARD_HEIGHT, BOARD_CARD_WIDTH } from "../model/boardConstants";
import type { BoardTool, BoardView, Point } from "../model/libraryTypes";
import {
  isBoardDocument,
  isKanbanItem,
  isMermaidItem,
  isSketchItem,
  isTableItem,
  isTimelineItem,
  limitWidth,
  percent,
  readerLabel,
  sheetHeader,
} from "../viewmodel/boardPresentation";
import { BoardDocument } from "./BoardDocument";
import { BoardKanban } from "./BoardKanban";
import { MarkContent } from "./BoardMarks";
import { BoardMermaid } from "./BoardMermaid";
import { BoardSketch } from "./BoardSketch";
import { BoardTable } from "./BoardTable";
import { BoardTimeline } from "./BoardTimeline";

type CardItemProps = {
  item: LibraryItem;
  linkedBadge?: string;
  point: Point;
  dims: { w: number; h: number };
  documentId: string;
  isSelected: boolean;
  isActiveSheet: boolean;
  multipleRegularItems: boolean;
  tool: BoardTool;
  itemTool: "select" | "marquee" | "pan" | "link";
  presenting: boolean;
  searching: boolean;
  view: BoardView;
  size: Point;
  documentTools?: HTMLDivElement | null;
  side: HTMLDivElement | null;
  footer: HTMLDivElement | null;
  rootRef: RefObject<HTMLDivElement | null>;
  onSelectItem: (id: string, additive: boolean) => void;
  onActivate: (item: LibraryItem, additive?: boolean) => void;
  onRead: (id: string) => void;
  onOptions: (id: string) => void;
  onMeasure: (id: string, value: number) => void;
  onFocusSheet: (id: string) => void;
  onMoveView: (next?: BoardView) => void;
  onSelectSheet: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<Omit<LibraryItem, "id">>) => void;
  onCreateConvertedNotes: (
    sourcePoint: Point,
    sourceDims: { w: number; h: number },
    entries: { title: string; content: string }[],
  ) => void;
  onFrameCard: (p: Point) => BoardView;
};

export const BoardCardItem = memo(function BoardCardItem({
  item,
  linkedBadge,
  point,
  dims,
  documentId,
  isSelected,
  isActiveSheet,
  multipleRegularItems,
  tool,
  itemTool,
  presenting,
  searching,
  view,
  size,
  documentTools,
  side,
  footer,
  rootRef,
  onSelectItem,
  onActivate,
  onRead,
  onOptions,
  onMeasure,
  onFocusSheet,
  onMoveView,
  onSelectSheet,
  onUpdateItem,
  onCreateConvertedNotes,
  onFrameCard,
}: CardItemProps) {
  if (item.block) return <WorkspaceBlockCard item={item} point={point} onSelect={onSelectItem} onUpdate={onUpdateItem}/>;
  if (isSketchItem(item)) {
    return (
      <BoardSketch
        item={item}
        point={point}
        tool={itemTool}
        selected={isSelected}
        onSelect={(additive) => onSelectItem(item.id, additive)}
        onActivateLink={() => onActivate(item)}
        onMoveKey={(dx, dy) => {
          onMoveView(view);
          onUpdateItem(item.id, { position: { x: point.x + dx, y: point.y + dy } });
        }}
        onOptions={() => onOptions(item.id)}
      />
    );
  }

  if (isMermaidItem(item)) {
    return (
      <BoardMermaid
        item={item}
        point={point}
        tool={itemTool}
        selected={isSelected}
        onSelect={(additive) => onSelectItem(item.id, additive)}
        onActivateLink={() => onActivate(item)}
        onRename={(title) => onUpdateItem(item.id, { title })}
        onChangeCode={(code) =>
          onUpdateItem(item.id, { studio: { kind: "mermaid", code }, content: code })
        }
        onMoveKey={(dx, dy) => {
          onMoveView(view);
          onUpdateItem(item.id, { position: { x: point.x + dx, y: point.y + dy } });
        }}
        onOptions={() => onOptions(item.id)}
      />
    );
  }

  if (isTableItem(item)) {
    return (
      <BoardTable
        item={item}
        point={point}
        tool={itemTool}
        selected={isSelected}
        onSelect={(additive) => onSelectItem(item.id, additive)}
        onActivateLink={() => onActivate(item)}
        onRename={(title) => onUpdateItem(item.id, { title })}
        onChange={(studio) => onUpdateItem(item.id, { studio, content: studioText(studio) })}
        onConvertToNotes={(entries) => onCreateConvertedNotes(point, dims, entries)}
        onMoveKey={(dx, dy) => {
          onMoveView(view);
          onUpdateItem(item.id, { position: { x: point.x + dx, y: point.y + dy } });
        }}
        onOptions={() => onOptions(item.id)}
      />
    );
  }

  if (isKanbanItem(item)) {
    return (
      <BoardKanban
        item={item}
        point={point}
        tool={itemTool}
        selected={isSelected}
        onSelect={(additive) => onSelectItem(item.id, additive)}
        onActivateLink={() => onActivate(item)}
        onRename={(title) => onUpdateItem(item.id, { title })}
        onChange={(studio) => onUpdateItem(item.id, { studio, content: studioText(studio) })}
        onMoveKey={(dx, dy) => {
          onMoveView(view);
          onUpdateItem(item.id, { position: { x: point.x + dx, y: point.y + dy } });
        }}
        onOptions={() => onOptions(item.id)}
      />
    );
  }

  if (isTimelineItem(item)) {
    return (
      <BoardTimeline
        item={item}
        point={point}
        tool={itemTool}
        selected={isSelected}
        onSelect={(additive) => onSelectItem(item.id, additive)}
        onActivateLink={() => onActivate(item)}
        onRename={(title) => onUpdateItem(item.id, { title })}
        onChange={(studio) => onUpdateItem(item.id, { studio, content: studioText(studio) })}
        onMoveKey={(dx, dy) => {
          onMoveView(view);
          onUpdateItem(item.id, { position: { x: point.x + dx, y: point.y + dy } });
        }}
        onOptions={() => onOptions(item.id)}
      />
    );
  }

  if (isBoardDocument(item)) {
    return (
      <BoardDocument
        item={item}
        boardId={documentId}
        point={point}
        width={dims.w}
        height={dims.h - sheetHeader}
        tool={itemTool}
        selected={isSelected || (isActiveSheet && multipleRegularItems)}
        onSelect={(additive) => onSelectItem(item.id, additive)}
        onHeight={onMeasure}
        board={{
          documentTools,
          side,
          footer,
          active: isActiveSheet,
          focusSheet: (enabled) => {
            onFocusSheet(enabled ? item.id : "");
            onMoveView(undefined);
          },
          reveal: (element) => {
            const area = rootRef.current?.getBoundingClientRect();
            if (!area) return;
            const rect = element.getBoundingClientRect();
            onMoveView({
              ...view,
              x: view.x + area.left + (area.width - rect.width) / 2 - rect.left,
              y: view.y + area.top + (area.width <= 660 ? 130 : 100) - rect.top,
            });
          },
        }}
        onEdit={() => {
          if (tool !== "select" || presenting) return;
          onSelectSheet(item.id);
          onMoveView(view);
        }}
        onLink={() => onActivate(item)}
        onOptions={() => onOptions(item.id)}
        onResize={(value) => {
          onMoveView(view);
          onUpdateItem(item.id, { sheetWidth: limitWidth(value) });
        }}
        onMove={(position) => {
          onMoveView(view);
          onUpdateItem(item.id, { position });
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
    left: point.x,
    top: point.y,
    width: dims.w,
    height: dims.h,
    ...(item.sticky ? { "--tone": `var(--role-${item.mark?.tone ?? "work"})` } : {}),
  } as CSSProperties;

  return (
    <article
      className={s.card}
      data-card={item.id}
      data-main={item.id === documentId}
      data-kind={kind}
      data-mark={item.sticky ? (item.mark?.kind ?? "nota") : undefined}
      data-selected={isSelected}
      data-locked={locked}
      data-grouped={Boolean(item.layout?.group)}
      style={cardStyle}
      onKeyDown={(e) => {
        if (!e.shiftKey || searching || tool !== "select" || locked) return;
        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
        if (!dx && !dy) return;
        e.preventDefault();
        onMoveView(view);
        onUpdateItem(item.id, { position: { x: point.x + dx * 20, y: point.y + dy * 20 } });
      }}
      onFocus={(e) => {
        if (!e.target.matches(":focus-visible")) return;
        const x = point.x * view.zoom + view.x;
        const y = point.y * view.zoom + view.y;
        if (
          x < 0 ||
          y < 90 ||
          x + BOARD_CARD_WIDTH * view.zoom > size.x ||
          y + BOARD_CARD_HEIGHT * view.zoom > size.y - 70
        ) {
          onMoveView(onFrameCard(point));
        }
      }}
    >
      <header
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          if (tool === "select") onSelectItem(item.id, e.shiftKey);
        }}
      >
        <Icon size={15} /> {item.id === documentId ? "Principal" : kind}
        {linkedBadge && <span className={s.linkedBadge}>{linkedBadge}</span>}
        {locked && <Lock size={13} aria-label="Item travado" className={s.cardLock} />}
        <GripHorizontal size={16} className={s.grip} />
        <button
          data-options
          aria-label={"Mais opções de " + item.title}
          onClick={() => onOptions(item.id)}
        >
          <Ellipsis size={17} />
        </button>
      </header>
      {readable ? (
        <a
          href={"/biblioteca?" + new URLSearchParams({ quadro: documentId, ler: item.id })}
          draggable={false}
          title={readable}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            event.preventDefault();
            if (event.shiftKey) onSelectItem(item.id, true);
            else onRead(item.id);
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
          onClick={(e) => onActivate(item, e.shiftKey)}
        >
          {body}
        </button>
      )}
    </article>
  );
});
