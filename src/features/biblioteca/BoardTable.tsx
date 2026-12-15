"use client";

import { Columns3, Ellipsis, Lock, Plus, StickyNote, Table2, Trash2 } from "lucide-react";
import type { BoardTableData } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import type { Point } from "./mapGeometry";
import s from "./board.module.css";

export type TableLibraryItem = LibraryItem & { studio: BoardTableData };

export function isTableItem(item: LibraryItem): item is TableLibraryItem {
  return item.studio?.kind === "table";
}

export function tableSize(item: TableLibraryItem) {
  const cols = item.studio.columns.length;
  const rows = item.studio.rows.length;
  return {
    w: Math.max(460, Math.min(880, cols * 168 + 44)),
    h: Math.max(180, 96 + rows * 38),
  };
}

type Props = {
  item: TableLibraryItem;
  point: Point;
  tool: "select" | "marquee" | "pan" | "link" | "pen" | "highlighter";
  selected: boolean;
  onSelect: (additive: boolean) => void;
  onActivateLink: () => void;
  onRename: (title: string) => void;
  onChange: (next: BoardTableData) => void;
  onConvertToNotes: (rows: { title: string; content: string }[]) => void;
  onMoveKey: (dx: number, dy: number) => void;
  onOptions: () => void;
};

export function BoardTable({
  item,
  point,
  tool,
  selected,
  onSelect,
  onActivateLink,
  onRename,
  onChange,
  onConvertToNotes,
  onMoveKey,
  onOptions,
}: Props) {
  const locked = Boolean(item.layout?.locked);
  const { columns, rows } = item.studio;
  const dims = tableSize(item);

  function updateHeader(colIdx: number, value: string) {
    const nextCols = columns.map((c, i) => (i === colIdx ? value : c));
    onChange({ ...item.studio, columns: nextCols });
  }

  function updateCell(rowIdx: number, colIdx: number, value: string) {
    const nextRows = rows.map((r, ri) =>
      ri === rowIdx ? r.map((cell, ci) => (ci === colIdx ? value : cell)) : r,
    );
    onChange({ ...item.studio, rows: nextRows });
  }

  function addRow() {
    onChange({ ...item.studio, rows: [...rows, columns.map(() => "")] });
  }

  function removeRow(rowIdx: number) {
    onChange({ ...item.studio, rows: rows.filter((_, i) => i !== rowIdx) });
  }

  function addColumn() {
    if (columns.length >= 12) return;
    onChange({
      ...item.studio,
      columns: [...columns, `Coluna ${columns.length + 1}`],
      rows: rows.map(r => [...r, ""]),
    });
  }

  function removeColumn(colIdx: number) {
    if (columns.length <= 1) return;
    onChange({
      ...item.studio,
      columns: columns.filter((_, i) => i !== colIdx),
      rows: rows.map(r => r.filter((_, i) => i !== colIdx)),
    });
  }

  function handleExportNotes() {
    const converted = rows
      .map(row => ({
        title: (row[0] ?? "").trim(),
        content: row
          .slice(1)
          .map((cell, idx) => (cell.trim() ? `${columns[idx + 1] ?? ""}: ${cell.trim()}` : ""))
          .filter(Boolean)
          .join("\n"),
      }))
      .filter(entry => entry.title || entry.content);
    if (converted.length) onConvertToNotes(converted);
  }

  return (
    <article
      className={s.widgetCard}
      data-card={item.id}
      data-table={item.id}
      data-selected={selected}
      data-locked={locked}
      aria-label={`Tabela: ${item.title || "Sem título"}`}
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
        <Table2 size={15} aria-hidden="true" className={s.widgetIconWork} />
        <input
          aria-label="Título da tabela"
          value={item.title}
          maxLength={120}
          readOnly={locked}
          placeholder="Tabela"
          onChange={e => {
            if (!locked) onRename(e.target.value);
          }}
          onBlur={() => {
            if (!locked && !item.title.trim()) onRename("Tabela");
          }}
        />
        {locked && <Lock size={13} aria-label="Tabela travada" />}
        {!locked && (
          <>
            <button
              type="button"
              aria-label="Adicionar coluna na tabela"
              title="Adicionar coluna"
              onClick={addColumn}
            >
              <Columns3 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Adicionar linha na tabela"
              title="Adicionar linha"
              onClick={addRow}
            >
              <Plus size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Converter linhas em notas"
              title="Converter linhas da tabela em notas adesivas"
              disabled={!rows.length}
              onClick={handleExportNotes}
            >
              <StickyNote size={15} aria-hidden="true" />
            </button>
          </>
        )}
        <button
          type="button"
          data-options=""
          aria-label={`Mais opções de ${item.title || "Tabela"}`}
          onClick={onOptions}
        >
          <Ellipsis size={16} aria-hidden="true" />
        </button>
      </header>

      <div
        className={s.tableScroll}
        data-editor=""
        onClick={e => {
          if (tool === "link") {
            e.stopPropagation();
            onActivateLink();
          }
        }}
      >
        <table className={s.boardTable}>
          <thead>
            <tr>
              {columns.map((col, colIdx) => (
                <th key={colIdx}>
                  <div className={s.tableThWrap}>
                    <input
                      aria-label={`Coluna ${colIdx + 1}`}
                      value={col}
                      readOnly={locked}
                      onChange={e => updateHeader(colIdx, e.target.value)}
                    />
                    {!locked && columns.length > 1 && (
                      <button
                        type="button"
                        className={s.tableDelBtn}
                        aria-label={`Remover coluna ${col || colIdx + 1}`}
                        onClick={() => removeColumn(colIdx)}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              {!locked && <th className={s.tableActionCol} aria-label="Ações" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIdx) => (
              <tr key={rowIdx}>
                {columns.map((col, colIdx) => (
                  <td key={colIdx}>
                    <input
                      aria-label={`${col || `Coluna ${colIdx + 1}`}, linha ${rowIdx + 1}`}
                      value={row[colIdx] ?? ""}
                      readOnly={locked}
                      placeholder="…"
                      onChange={e => updateCell(rowIdx, colIdx, e.target.value)}
                    />
                  </td>
                ))}
                {!locked && (
                  <td className={s.tableActionCol}>
                    <button
                      type="button"
                      className={s.tableDelBtn}
                      aria-label={`Remover linha ${rowIdx + 1}`}
                      onClick={() => removeRow(rowIdx)}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}
