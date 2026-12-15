"use client";

import { ArrowLeft, ArrowRight, Ellipsis, Kanban, Lock, Plus, Trash2 } from "lucide-react";
import type { BoardKanbanData, KanbanCard } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import type { Point } from "./mapGeometry";
import s from "./board.module.css";

export type KanbanLibraryItem = LibraryItem & { studio: BoardKanbanData };

export function isKanbanItem(item: LibraryItem): item is KanbanLibraryItem {
  return item.studio?.kind === "kanban";
}

export function kanbanSize(item: KanbanLibraryItem) {
  const cols = item.studio.columns.length;
  const maxCards = Math.max(1, ...item.studio.columns.map(c => c.cards.length));
  return {
    w: Math.max(640, Math.min(1180, cols * 224 + 28)),
    h: Math.max(240, 128 + maxCards * 62),
  };
}

const CARD_TONES: NonNullable<KanbanCard["tone"]>[] = ["work", "focus", "personal", "habit", "urgent", "done"];

type Props = {
  item: KanbanLibraryItem;
  point: Point;
  tool: "select" | "marquee" | "pan" | "link" | "pen" | "highlighter";
  selected: boolean;
  onSelect: (additive: boolean) => void;
  onActivateLink: () => void;
  onRename: (title: string) => void;
  onChange: (next: BoardKanbanData) => void;
  onMoveKey: (dx: number, dy: number) => void;
  onOptions: () => void;
};

export function BoardKanban({
  item,
  point,
  tool,
  selected,
  onSelect,
  onActivateLink,
  onRename,
  onChange,
  onMoveKey,
  onOptions,
}: Props) {
  const locked = Boolean(item.layout?.locked);
  const { columns } = item.studio;
  const dims = kanbanSize(item);

  function addColumn() {
    if (columns.length >= 8) return;
    onChange({
      ...item.studio,
      columns: [
        ...columns,
        { id: crypto.randomUUID(), title: `Coluna ${columns.length + 1}`, tone: "work", cards: [] },
      ],
    });
  }

  function renameColumn(colId: string, title: string) {
    onChange({
      ...item.studio,
      columns: columns.map(c => (c.id === colId ? { ...c, title } : c)),
    });
  }

  function addCard(colId: string) {
    const col = columns.find(c => c.id === colId);
    const nextCard: KanbanCard = {
      id: crypto.randomUUID(),
      title: "Novo cartão",
      tone: col?.tone ?? "work",
    };
    onChange({
      ...item.studio,
      columns: columns.map(c => (c.id === colId ? { ...c, cards: [...c.cards, nextCard] } : c)),
    });
  }

  function updateCard(colId: string, cardId: string, patch: Partial<KanbanCard>) {
    onChange({
      ...item.studio,
      columns: columns.map(c =>
        c.id === colId
          ? { ...c, cards: c.cards.map(card => (card.id === cardId ? { ...card, ...patch } : card)) }
          : c,
      ),
    });
  }

  function removeCard(colId: string, cardId: string) {
    onChange({
      ...item.studio,
      columns: columns.map(c =>
        c.id === colId ? { ...c, cards: c.cards.filter(card => card.id !== cardId) } : c,
      ),
    });
  }

  function moveCard(fromColIdx: number, cardId: string, dir: -1 | 1) {
    const toColIdx = fromColIdx + dir;
    if (toColIdx < 0 || toColIdx >= columns.length) return;
    const card = columns[fromColIdx].cards.find(c => c.id === cardId);
    if (!card) return;
    onChange({
      ...item.studio,
      columns: columns.map((col, idx) => {
        if (idx === fromColIdx) return { ...col, cards: col.cards.filter(c => c.id !== cardId) };
        if (idx === toColIdx) return { ...col, cards: [...col.cards, card] };
        return col;
      }),
    });
  }

  return (
    <article
      className={s.widgetCard}
      data-card={item.id}
      data-kanban={item.id}
      data-selected={selected}
      data-locked={locked}
      aria-label={`Quadro Kanban: ${item.title || "Sem título"}`}
      style={{ left: point.x, top: point.y, width: dims.w }}
      onKeyDown={e => {
        if (!e.shiftKey || locked || tool !== "select") return;
        if ((e.target as HTMLElement).closest("input,textarea,select")) return;
        const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
        const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
        if (!dx && !dy) return;
        e.preventDefault();
        onMoveKey(dx * 20, dy * 20);
      }}
    >
      <header
        className={s.widgetHead}
        data-grip=""
        onClick={e => {
          if ((e.target as HTMLElement).closest("input,button")) return;
          if (tool === "link") onActivateLink();
          else if (tool === "select") onSelect(e.shiftKey);
        }}
      >
        <Kanban size={15} aria-hidden="true" className={s.widgetIconFocus} />
        <input
          aria-label="Título do Kanban"
          value={item.title}
          maxLength={120}
          readOnly={locked}
          placeholder="Quadro Kanban"
          onChange={e => {
            if (!locked) onRename(e.target.value);
          }}
          onBlur={() => {
            if (!locked && !item.title.trim()) onRename("Quadro Kanban");
          }}
        />
        {locked && <Lock size={13} aria-label="Kanban travado" />}
        {!locked && (
          <button
            type="button"
            aria-label="Adicionar coluna no Kanban"
            title="Adicionar coluna"
            onClick={addColumn}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          data-options=""
          aria-label={`Mais opções de ${item.title || "Quadro Kanban"}`}
          onClick={onOptions}
        >
          <Ellipsis size={16} aria-hidden="true" />
        </button>
      </header>

      <div
        className={s.kanbanCols}
        data-editor=""
        onClick={e => {
          if (tool === "link") {
            e.stopPropagation();
            onActivateLink();
          }
        }}
      >
        {columns.map((col, colIdx) => (
          <section key={col.id} className={s.kanbanCol} aria-label={`Coluna ${col.title}`}>
            <div className={s.kanbanColHead}>
              <span
                className={s.kanbanDot}
                style={{ background: `var(--role-${col.tone ?? "done"})` }}
                aria-hidden="true"
              />
              <input
                aria-label={`Nome da coluna ${colIdx + 1}`}
                value={col.title}
                readOnly={locked}
                onChange={e => renameColumn(col.id, e.target.value)}
              />
              <span className={s.kanbanCount}>{col.cards.length}</span>
            </div>

            <div className={s.kanbanList}>
              {col.cards.map(card => (
                <div
                  key={card.id}
                  className={s.kanbanCard}
                  style={{ borderLeftColor: `var(--role-${card.tone ?? "work"})` }}
                >
                  <input
                    aria-label={`Cartão em ${col.title}`}
                    value={card.title}
                    readOnly={locked}
                    onChange={e => updateCard(col.id, card.id, { title: e.target.value })}
                  />
                  {!locked && (
                    <div className={s.kanbanCardActions}>
                      <button
                        type="button"
                        aria-label={`Mover ${card.title} para a esquerda`}
                        disabled={colIdx === 0}
                        onClick={() => moveCard(colIdx, card.id, -1)}
                      >
                        <ArrowLeft size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Mover ${card.title} para a direita`}
                        disabled={colIdx === columns.length - 1}
                        onClick={() => moveCard(colIdx, card.id, 1)}
                      >
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Alternar cor de ${card.title}`}
                        title="Alternar cor semântica"
                        onClick={() => {
                          const curIdx = CARD_TONES.indexOf(card.tone ?? "work");
                          const nextTone = CARD_TONES[(curIdx + 1) % CARD_TONES.length];
                          updateCard(col.id, card.id, { tone: nextTone });
                        }}
                      >
                        <span
                          className={s.kanbanToneMini}
                          style={{ background: `var(--role-${card.tone ?? "work"})` }}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`Excluir cartão ${card.title}`}
                        onClick={() => removeCard(col.id, card.id)}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {!locked && (
              <button
                type="button"
                className={s.kanbanAddBtn}
                aria-label={`Adicionar cartão em ${col.title}`}
                onClick={() => addCard(col.id)}
              >
                <Plus size={13} aria-hidden="true" /> Cartão
              </button>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
