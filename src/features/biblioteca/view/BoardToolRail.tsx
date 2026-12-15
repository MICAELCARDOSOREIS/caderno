"use client";

import { useEffect, useRef, useState } from "react";
import {
  BoxSelect,
  CalendarRange,
  Eraser,
  FilePlus2,
  FileText,
  Frame,
  GitBranch,
  Hand,
  Highlighter,
  Kanban,
  LayoutTemplate,
  Link2,
  MousePointer2,
  Network,
  Paperclip,
  PenTool,
  Plus,
  Sparkles,
  StickyNote,
  Table2,
  Type,
  Workflow,
} from "lucide-react";
import type { BoardMode } from "../model/libraryTypes";
import type { BoardMark } from "@/shared/lib/studio";
import { ShapePicker } from "./ShapePicker";
import modes from "../boardModes.module.css";
import s from "./boardStyles";

export type RailTool = "select" | "marquee" | "pan" | "link" | "pen" | "highlighter" | "eraser";
type FlyoutId = "pointer" | "shapes" | null;

type Props = {
  mode: BoardMode;
  onNewBlock?:()=>void;
  documentToolsRef: (node: HTMLDivElement | null) => void;
  onAddConcept?: () => void;
  tool: RailTool;
  aiOpen: boolean;
  hasStickySelection: boolean;
  onChooseTool: (tool: RailTool) => void;
  onCreateFrame: () => void;
  onCreateText: () => void;
  onCreateShape: (mark: BoardMark) => void;
  onCreateNote: () => void;
  onCreateSheet: () => void;
  onCreatePage: () => void;
  onCreateMap: (cards: boolean) => void;
  onCreateMermaid: () => void;
  onCreateTable: () => void;
  onCreateKanban: () => void;
  onCreateTimeline: () => void;
  onOpenTemplates: () => void;
  onAttachMaterial: () => void;
  onToggleAi: () => void;
  onClearNode: () => void;
};

export function BoardToolRail({
  mode, onNewBlock,
  documentToolsRef,
  onAddConcept,
  tool,
  aiOpen,
  hasStickySelection,
  onChooseTool,
  onCreateFrame,
  onCreateText,
  onCreateShape,
  onCreateNote,
  onCreateSheet,
  onCreatePage,
  onCreateMap,
  onCreateMermaid,
  onCreateTable,
  onCreateKanban,
  onCreateTimeline,
  onOpenTemplates,
  onAttachMaterial,
  onToggleAi,
  onClearNode,
}: Props) {
  const [flyout, setFlyout] = useState<FlyoutId>(null);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!flyout) return;
    const onPointerDown = (e: globalThis.PointerEvent) => {
      if (!railRef.current?.contains(e.target as Node)) setFlyout(null);
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setFlyout(null);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [flyout]);

  const isPointerActive = tool === "select" || tool === "marquee" || tool === "pan";
  const PointerIcon = tool === "marquee" ? BoxSelect : tool === "pan" ? Hand : MousePointer2;

  function runAndClose(fn: () => void) {
    setFlyout(null);
    fn();
  }

  function toggleFlyout(id: Exclude<FlyoutId, null>) {
    onClearNode();
    setFlyout((cur) => (cur === id ? null : id));
  }

  function action(label: string, Icon: typeof Plus, run: () => void, pressed?: boolean) {
    return (
      <button type="button" title={label} aria-label={label} aria-pressed={pressed}
        onClick={() => runAndClose(run)}>
        <Icon />
      </button>
    );
  }

  return (
    <div ref={railRef} className={s.bar} role="group" aria-label="Ferramentas do quadro">
      <div className={s.toolSlot}>
        <button
          type="button"
          aria-label="Ponteiro e navegação"
          title="Selecionar, Selecionar área ou Mover quadro"
          aria-pressed={isPointerActive}
          aria-expanded={flyout === "pointer"}
          data-has-menu=""
          onClick={() => {
            if (!isPointerActive) {
              onChooseTool("select");
              setFlyout(null);
            } else {
              toggleFlyout("pointer");
            }
          }}
        >
          <PointerIcon />
        </button>
        {flyout === "pointer" && (
          <div className={s.toolFlyout} role="menu" aria-label="Opções de ponteiro">
            <button
              type="button"
              role="menuitemradio"
              aria-checked={tool === "select"}
              data-active={tool === "select"}
              onClick={() => runAndClose(() => onChooseTool("select"))}
            >
              <MousePointer2 size={16} aria-hidden="true" />
              <span>
                <strong>Selecionar</strong>
                <small>Clicar, arrastar e Shift + clique</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitemradio"
              aria-checked={tool === "marquee"}
              data-active={tool === "marquee"}
              onClick={() => runAndClose(() => onChooseTool("marquee"))}
            >
              <BoxSelect size={16} aria-hidden="true" />
              <span>
                <strong>Selecionar área</strong>
                <small>Arraste uma caixa ou segure Alt para usar o laço</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitemradio"
              aria-checked={tool === "pan"}
              data-active={tool === "pan"}
              onClick={() => runAndClose(() => onChooseTool("pan"))}
            >
              <Hand size={16} aria-hidden="true" />
              <span>
                <strong>Mover quadro</strong>
                <small>Navegar pela grade sem mover itens</small>
              </span>
            </button>
          </div>
        )}
      </div>

      {onNewBlock && action("Novo componente",Plus,onNewBlock)}
      {mode === "documents" && <>
        <i />
        {action("Novo documento", FilePlus2, onCreateSheet)}
        {action("Importar PDF ou documento", Paperclip, onAttachMaterial)}
        {action("Novo slide em moldura", Frame, onCreateFrame)}
        {action("Nova página em blocos", FileText, onCreatePage)}
        <div className={modes.documentTools} ref={documentToolsRef} />
      </>}
      {mode === "maps" && <>
        <i />
        {action("Criar mapa mental", Network, () => onCreateMap(false))}
        {action("Criar mapa em cartões", Workflow, () => onCreateMap(true))}
        {onAddConcept && action("Adicionar conceito ao mapa", Plus, onAddConcept)}
      </>}
      {mode === "drawing" && <>
        <i />
        {action("Borracha", Eraser, () => onChooseTool(tool === "eraser" ? "select" : "eraser"), tool === "eraser")}
        {action("Caneta", PenTool, () => onChooseTool("pen"), tool === "pen")}
        {action("Marca-texto", Highlighter, () => onChooseTool("highlighter"), tool === "highlighter")}
      </>}
      {mode === "diagrams" && <>
        <i />
        {action("Novo diagrama Mermaid", GitBranch, onCreateMermaid)}
        <ShapePicker open={flyout === "shapes"} toggle={() => toggleFlyout("shapes")}
          insert={mark => runAndClose(() => onCreateShape(mark))} />
        {action("Adicionar texto", Type, onCreateText)}
        {action("Conectar formas", Link2, () => onChooseTool(tool === "link" ? "select" : "link"), tool === "link")}
      </>}
      {mode === "planning" && <>
        <i />
        {action("Nova nota", StickyNote, onCreateNote)}
        {action("Conectar materiais", Link2, () => onChooseTool(tool === "link" ? "select" : "link"), tool === "link")}
        {action("Nova moldura", Frame, onCreateFrame)}
        <i />
        {action(hasStickySelection ? "Converter notas em tabela" : "Nova tabela", Table2, onCreateTable)}
        {action(hasStickySelection ? "Converter notas em Kanban" : "Novo Kanban", Kanban, onCreateKanban)}
        {action("Nova linha do tempo", CalendarRange, onCreateTimeline)}
        {action("Templates", LayoutTemplate, onOpenTemplates)}
      </>}
      {(mode === "planning" || mode === "maps" || mode === "diagrams") && <>
      <i />
      <button
        type="button"
        className={s.railAiBtn}
        title="IA na grade"
        aria-label="IA na grade"
        aria-pressed={aiOpen}
        onClick={() => runAndClose(onToggleAi)}
      >
        <Sparkles />
      </button>
      </>}
    </div>
  );
}
