"use client";

import { useEffect, useRef, useState } from "react";
import {
  BoxSelect,
  CalendarRange,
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
  Shapes,
  Sparkles,
  StickyNote,
  Table2,
  Type,
  Workflow,
} from "lucide-react";
import s from "./board.module.css";

export type RailTool = "select" | "marquee" | "pan" | "link" | "pen" | "highlighter";
type FlyoutId = "pointer" | "shapes" | "docs" | "more" | null;

type Props = {
  tool: RailTool;
  aiOpen: boolean;
  hasSelection: boolean;
  hasStickySelection: boolean;
  onChooseTool: (tool: RailTool) => void;
  onCreateFrame: () => void;
  onCreateText: () => void;
  onCreateShape: () => void;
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
  tool,
  aiOpen,
  hasSelection,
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
  const isDrawing = tool === "pen" || tool === "highlighter";
  const PointerIcon = tool === "marquee" ? BoxSelect : tool === "pan" ? Hand : MousePointer2;
  const DrawIcon = tool === "highlighter" ? Highlighter : PenTool;

  function runAndClose(fn: () => void) {
    setFlyout(null);
    fn();
  }

  function toggleFlyout(id: Exclude<FlyoutId, null>) {
    onClearNode();
    setFlyout(cur => (cur === id ? null : id));
  }

  return (
    <div
      ref={railRef}
      className={s.bar}
      role="group"
      aria-label="Ferramentas do quadro"
    >
      {/* 1. Ponteiro (Selecionar / Área / Mover) */}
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
                <small>Arrastar caixa para seleção múltipla</small>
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

      {/* 2. Conectar materiais */}
      <button
        type="button"
        title="Conectar materiais"
        aria-label="Conectar materiais"
        aria-pressed={tool === "link"}
        onClick={() => {
          setFlyout(null);
          onChooseTool(tool === "link" ? "select" : "link");
        }}
      >
        <Link2 />
      </button>

      <i />

      {/* 3. Nota adesiva (1 clique) */}
      <button
        type="button"
        title="Nova nota"
        aria-label="Nova nota"
        onClick={() => runAndClose(onCreateNote)}
      >
        <StickyNote />
      </button>

      {/* 4. Texto e Formas */}
      <div className={s.toolSlot}>
        <button
          type="button"
          aria-label="Texto e formas"
          title="Texto solto e formas geométricas"
          aria-expanded={flyout === "shapes"}
          data-has-menu=""
          onClick={() => toggleFlyout("shapes")}
        >
          <Shapes />
        </button>
        {flyout === "shapes" && (
          <div className={s.toolFlyout} role="menu" aria-label="Texto e formas">
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreateText)}
            >
              <Type size={16} aria-hidden="true" />
              <span>
                <strong>Adicionar texto</strong>
                <small>Rótulo ou título direto na grade</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreateShape)}
            >
              <Shapes size={16} aria-hidden="true" />
              <span>
                <strong>Formas</strong>
                <small>Retângulo, elipse, losango e seta</small>
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 5. Desenhar (Caneta + Marca-texto) */}
      <button
        type="button"
        aria-label="Desenhar"
        title="Desenhar à mão livre (Caneta e Marca-texto)"
        aria-pressed={isDrawing}
        onClick={() => {
          setFlyout(null);
          onChooseTool(isDrawing ? "select" : "pen");
        }}
      >
        <DrawIcon />
      </button>

      {/* 6. Moldura (Frame) */}
      <button
        type="button"
        aria-label="Nova moldura"
        title={hasSelection ? "Envolver seleção em moldura" : "Nova moldura (Frame)"}
        onClick={() => runAndClose(onCreateFrame)}
      >
        <Frame />
      </button>

      {/* 7. Mapas e Documentos */}
      <div className={s.toolSlot}>
        <button
          type="button"
          aria-label="Mapas e documentos"
          title="Mapas mentais, Mermaid, folhas e anexos"
          aria-expanded={flyout === "docs"}
          data-has-menu=""
          onClick={() => toggleFlyout("docs")}
        >
          <Network />
        </button>
        {flyout === "docs" && (
          <div className={s.toolFlyout} role="menu" aria-label="Mapas e documentos">
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(() => onCreateMap(false))}
            >
              <Network size={16} aria-hidden="true" />
              <span>
                <strong>Criar mapa mental</strong>
                <small>Conceitos em círculos · Tab e Enter</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(() => onCreateMap(true))}
            >
              <Workflow size={16} aria-hidden="true" />
              <span>
                <strong>Criar mapa em cartões</strong>
                <small>Ramos compactos em cartões</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreateMermaid)}
            >
              <GitBranch size={16} aria-hidden="true" />
              <span>
                <strong>Novo diagrama Mermaid</strong>
                <small>Fluxograma, sequência ou mindmap</small>
              </span>
            </button>
            <hr />
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreateSheet)}
            >
              <FileText size={16} aria-hidden="true" />
              <span>
                <strong>Nova folha de texto</strong>
                <small>Documento visual estilo Word</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreatePage)}
            >
              <FilePlus2 size={16} aria-hidden="true" />
              <span>
                <strong>Criar página</strong>
                <small>Blocos de texto, tabelas e tarefas</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onAttachMaterial)}
            >
              <Paperclip size={16} aria-hidden="true" />
              <span>
                <strong>Adicionar material</strong>
                <small>Anexar PDF, DOCX, livro ou link</small>
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 8. Mais (+) — Blocos estruturados e Templates */}
      <div className={s.toolSlot}>
        <button
          type="button"
          aria-label="Mais blocos e templates"
          title="Tabela, Kanban, Linha do tempo e Templates"
          aria-expanded={flyout === "more"}
          data-has-menu=""
          onClick={() => toggleFlyout("more")}
        >
          <Plus />
        </button>
        {flyout === "more" && (
          <div className={s.toolFlyout} role="menu" aria-label="Blocos estruturados e templates">
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreateTable)}
            >
              <Table2 size={16} aria-hidden="true" />
              <span>
                <strong>Nova tabela</strong>
                <small>
                  {hasStickySelection
                    ? "Converter notas selecionadas em tabela"
                    : "Grade editável com linhas e colunas"}
                </small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreateKanban)}
            >
              <Kanban size={16} aria-hidden="true" />
              <span>
                <strong>Novo Kanban</strong>
                <small>
                  {hasStickySelection
                    ? "Converter notas selecionadas em cartões"
                    : "Colunas de status e cartões"}
                </small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onCreateTimeline)}
            >
              <CalendarRange size={16} aria-hidden="true" />
              <span>
                <strong>Nova linha do tempo</strong>
                <small>Roadmap com períodos e marcos</small>
              </span>
            </button>
            <hr />
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onOpenTemplates)}
            >
              <LayoutTemplate size={16} aria-hidden="true" />
              <span>
                <strong>Templates</strong>
                <small>Brainstorm, SWOT, Estudo e Projeto</small>
              </span>
            </button>
          </div>
        )}
      </div>

      <i />

      {/* 9. IA na grade */}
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
    </div>
  );
}
