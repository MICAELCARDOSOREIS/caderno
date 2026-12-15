"use client";

import {
  AlignCenterHorizontal,
  AlignStartHorizontal,
  AlignStartVertical,
  CalendarPlus,
  Check,
  Columns3,
  Command,
  Copy,
  Download,
  FileDown,
  FileText,
  Focus,
  Frame,
  Group,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Maximize,
  MousePointer2,
  Move,
  Presentation,
  Redo2,
  Rows3,
  Settings2,
  Sparkles,
  Target,
  ThumbsUp,
  Timer,
  Trash2,
  Undo2,
  Ungroup,
  Unlock,
  X,
} from "lucide-react";
import type { BoardLayout, BoardMark } from "@/shared/lib/studio";
import s from "./boardStyles";
import type {
  BoardCommand,
  BoardKindFilter,
  BoardObject,
  Camera,
  Point,
} from "../model/libraryTypes";
import { enclosing, isBoardFrame } from "../viewmodel/boardPresentation";

export type { BoardCommand };

export function BoardActions({
  canFrame = true,
  selected,
  rootId,
  run,
  menu,
  close,
  searching,
}: {
  canFrame?: boolean;
  selected: BoardObject[];
  rootId: string;
  run: (action: BoardCommand) => void;
  menu?: Point;
  close: () => void;
  searching: boolean;
}) {
  const locked = selected.some((o) => o.item.layout?.locked);
  const grouped = selected.some((o) => o.item.layout?.group);
  const singleNonFrame = selected.length === 1 && !isBoardFrame(selected[0].item);
  const singleFrame = selected.length === 1 && isBoardFrame(selected[0].item);
  const actions = [
    ["center", Focus, "Centralizar seleção", !!selected.length],
    ["duplicate", Copy, "Duplicar", !!selected.length],
    ["align-left", AlignStartVertical, "Alinhar à esquerda", selected.length >= 2 && !locked],
    [
      "align-center",
      AlignCenterHorizontal,
      "Centralizar horizontalmente",
      selected.length >= 2 && !locked,
    ],
    ["align-top", AlignStartHorizontal, "Alinhar ao topo", selected.length >= 2 && !locked],
    [
      "distribute-h",
      Columns3,
      "Distribuir horizontalmente",
      selected.length >= 3 && !locked,
    ],
    ["distribute-v", Rows3, "Distribuir verticalmente", selected.length >= 3 && !locked],
    ["promote-task", CalendarPlus, "Enviar para Agenda", singleNonFrame],
    ["promote-goal", Target, "Transformar em Meta", singleNonFrame],
    ["frame-flashcards", Sparkles, "Gerar flashcards da moldura", singleFrame],
    ["export-md", FileDown, "Exportar moldura (.md)", singleFrame],
    [
      "group",
      Group,
      "Agrupar",
      selected.length > 1 &&
        !locked &&
        (!grouped || new Set(selected.map((o) => o.item.layout?.group)).size > 1),
    ],
    ["ungroup", Ungroup, "Desagrupar", grouped && !locked],
    ["lock", locked ? Unlock : Lock, locked ? "Desbloquear" : "Bloquear", !!selected.length],
    [
      "delete",
      Trash2,
      "Excluir seleção",
      !!selected.length && !locked && !selected.some((o) => o.item.id === rootId),
    ],
    ["frame", Frame, "Criar moldura", canFrame && !searching],
    ["all", MousePointer2, "Selecionar tudo", !selected.length],
    ["arrange", LayoutGrid, "Organizar quadro", !selected.length && !searching],
    ["fit", Maximize, "Enquadrar quadro", !selected.length],
  ] as const;

  return (
    <div
      className={menu ? s.contextMenu : s.selectionTools}
      data-board-controls=""
      role="group"
      aria-label="Ações da seleção"
      style={menu && { left: menu.x, top: menu.y }}
    >
      {!menu && <strong>{selected.length}</strong>}
      {actions.map(
        ([key, Icon, label, show]) =>
          show && (
            <button key={key} type="button" aria-label={label} title={label} onClick={() => run(key)}>
              <Icon size={17} />
              {menu && label}
            </button>
          ),
      )}
      {!menu && (
        <button type="button" title="Limpar seleção" aria-label="Limpar seleção" onClick={close}>
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export function BoardControls({
  children,
  layout,
  patch,
  run,
  history,
  settings,
  toggle,
  searching,
  timerOpen,
  onToggleTimer,
  voting,
  onToggleVoting,
  moveByClick,
  canMoveByClick,
  onToggleMoveByClick,
  toneFilter = "",
  onToneFilterChange,
  kindFilter = "all",
  onKindFilterChange,
  onOpenCommandPalette,
  onOpenImportMarkdown,
}: {
  children?: React.ReactNode;
  layout: BoardLayout;
  patch: (patch: BoardLayout) => void;
  run: (action: BoardCommand) => void;
  history: {
    canUndo: boolean;
    canRedo: boolean;
    restore: (action: "undo" | "redo") => void;
    persistenceMessage?: string;
  };
  settings: boolean;
  toggle: () => void;
  searching: boolean;
  timerOpen?: boolean;
  onToggleTimer?: () => void;
  voting?: boolean;
  onToggleVoting?: () => void;
  moveByClick?: boolean;
  canMoveByClick?: boolean;
  onToggleMoveByClick?: () => void;
  toneFilter?: BoardMark["tone"] | "";
  onToneFilterChange?: (next: BoardMark["tone"] | "") => void;
  kindFilter?: BoardKindFilter;
  onKindFilterChange?: (next: BoardKindFilter) => void;
  onOpenCommandPalette?: () => void;
  onOpenImportMarkdown?: () => void;
}) {
  return (
    <div className={s.boardTools} data-board-controls="">
      {children}
      <button
        type="button"
        title="Desfazer no quadro (Ctrl+Z)"
        aria-label="Desfazer no quadro"
        disabled={!history.canUndo}
        onClick={() => history.restore("undo")}
      >
        <Undo2 size={17} />
      </button>
      <button
        type="button"
        title="Refazer no quadro (Ctrl+Shift+Z)"
        aria-label="Refazer no quadro"
        disabled={!history.canRedo}
        onClick={() => history.restore("redo")}
      >
        <Redo2 size={17} />
      </button>
      {onToggleMoveByClick && (
        <button
          type="button"
          title="Mover seleção por clique"
          aria-label="Mover seleção por clique"
          aria-pressed={moveByClick}
          disabled={!canMoveByClick || searching}
          onClick={onToggleMoveByClick}
        >
          <Move size={17} />
        </button>
      )}
      <button
        type="button"
        title="Organizar quadro"
        aria-label="Organizar quadro"
        disabled={searching}
        onClick={() => run("arrange")}
      >
        <LayoutGrid size={17} />
        <span>Organizar</span>
      </button>
      <button
        type="button"
        title="Grade e alinhamento"
        aria-label="Grade e alinhamento"
        aria-expanded={settings}
        onClick={toggle}
      >
        <Settings2 size={17} />
      </button>
      {onToggleTimer && (
        <button
          type="button"
          title="Timer de foco na grade"
          aria-label="Timer da grade"
          aria-pressed={timerOpen}
          onClick={onToggleTimer}
        >
          <Timer size={17} />
        </button>
      )}
      {onToggleVoting && (
        <button
          type="button"
          title="Votar e priorizar itens"
          aria-label="Votar e priorizar"
          aria-pressed={voting}
          onClick={onToggleVoting}
        >
          <ThumbsUp size={17} />
        </button>
      )}
      <button type="button" title="Apresentar" aria-label="Apresentar" onClick={() => run("present")}>
        <Presentation size={17} />
      </button>
      {settings && (
        <section className={s.preferences} aria-label="Preferências do quadro">
          <strong>Fundo do quadro</strong>
          {(
            [
              ["dots", "Pontilhado"],
              ["lines", "Quadriculado"],
              ["none", "Liso"],
            ] as const
          ).map(([grid, label]) => (
            <button
              key={grid}
              type="button"
              aria-pressed={(layout.grid ?? "dots") === grid}
              onClick={() => patch({ grid })}
            >
              <i data-grid={grid} />
              {label}
              {(layout.grid ?? "dots") === grid && <Check size={15} />}
            </button>
          ))}
          <label>
            <input
              type="checkbox"
              checked={layout.snap !== false}
              onChange={(e) => patch({ snap: e.target.checked })}
            />
            Alinhar ao arrastar
          </label>
          <label>
            <input
              type="checkbox"
              checked={layout.mini !== false}
              onChange={(e) => patch({ mini: e.target.checked })}
            />
            Mostrar minimapa
          </label>
          <strong>Exportar e importar</strong>
          {onOpenCommandPalette && (
            <button type="button" onClick={onOpenCommandPalette}>
              <Command size={15} />
              Paleta de comandos (Ctrl+K)
            </button>
          )}
          {onOpenImportMarkdown && (
            <button type="button" onClick={onOpenImportMarkdown}>
              <FileText size={15} />
              Importar Markdown (.md)
            </button>
          )}
          <button type="button" onClick={() => run("export-md")}>
            <FileDown size={15} />
            Exportar Markdown (.md)
          </button>
          <button type="button" onClick={() => run("export-png")}>
            <Download size={15} />
            Exportar imagem (.png)
          </button>
          {onKindFilterChange && onToneFilterChange && (
            <>
              <strong>Filtro visual</strong>
              <div className={s.filterRow}>
                <select
                  aria-label="Filtrar por tipo"
                  value={kindFilter}
                  onChange={(e) => onKindFilterChange(e.target.value as BoardKindFilter)}
                >
                  <option value="all">Todos os tipos</option>
                  <option value="notes">Notas e formas</option>
                  <option value="frames">Molduras</option>
                  <option value="maps">Mapas e Mermaid</option>
                  <option value="structured">Tabelas, Kanban e Páginas</option>
                </select>
                <select
                  aria-label="Filtrar por papel"
                  value={toneFilter}
                  onChange={(e) => onToneFilterChange(e.target.value as BoardMark["tone"] | "")}
                >
                  <option value="">Todas as cores</option>
                  <option value="work">Trabalho</option>
                  <option value="focus">Foco</option>
                  <option value="personal">Estudo</option>
                  <option value="habit">Hábito</option>
                  <option value="urgent">Urgente</option>
                  <option value="done">Concluído</option>
                </select>
              </div>
            </>
          )}
          <small>Shift + clique para selecionar vários itens. Alt libera o arraste.</small>
        </section>
      )}
      {moveByClick && (
        <span className={s.historyNotice} role="status">
          Modo mover: clique no destino. Escape cancela.
        </span>
      )}
      {history.persistenceMessage && (
        <span className={s.historyNotice} role="status">
          {history.persistenceMessage}
        </span>
      )}
    </div>
  );
}

export function MiniMap({
  objects,
  selected,
  size,
  view,
  center,
}: {
  objects: BoardObject[];
  selected: string[];
  size: Point;
  view: Camera;
  center: (point: Point) => void;
}) {
  const viewport = {
    x: -view.x / view.zoom,
    y: -view.y / view.zoom,
    w: size.x / view.zoom,
    h: size.y / view.zoom,
  };
  const bounds = enclosing([...objects.map((o) => o.box), viewport]);
  const scale = Math.min(128 / bounds.w, 76 / bounds.h);
  const x = (144 - bounds.w * scale) / 2 - bounds.x * scale;
  const y = (92 - bounds.h * scale) / 2 - bounds.y * scale;
  return (
    <button
      type="button"
      className={s.mini}
      title="Clique para navegar"
      aria-label="Minimapa"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const board = enclosing(objects.map((o) => o.box));
        center(
          e.detail
            ? {
                x: (((e.clientX - rect.left) * 144) / rect.width - x) / scale,
                y: (((e.clientY - rect.top) * 92) / rect.height - y) / scale,
              }
            : { x: board.x + board.w / 2, y: board.y + board.h / 2 },
        );
      }}
    >
      <MapIcon size={13} />
      <svg viewBox="0 0 144 92" aria-hidden="true">
        {objects.map(({ item, box }) => (
          <rect
            key={item.id}
            x={x + box.x * scale}
            y={y + box.y * scale}
            width={Math.max(3, box.w * scale)}
            height={Math.max(3, box.h * scale)}
            rx={2}
            fill={selected.includes(item.id) ? "var(--role-work)" : "currentColor"}
            opacity={item.layout?.frame ? 0.14 : 0.65}
          />
        ))}
        <rect
          x={x + viewport.x * scale}
          y={y + viewport.y * scale}
          width={viewport.w * scale}
          height={viewport.h * scale}
          rx={3}
          stroke="var(--role-work)"
          fill="var(--role-work)"
          fillOpacity=".08"
        />
      </svg>
    </button>
  );
}
