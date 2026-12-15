"use client";

import { useMemo, useState } from "react";
import { Command, FileText } from "lucide-react";
import { Modal } from "@/shared/ui";
import s from "./boardStyles";
import type { BoardCommand } from "../model/libraryTypes";

type PaletteEntry = {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
};

type Props = {
  paletteOpen: boolean;
  onClosePalette: () => void;
  importMdOpen: boolean;
  onCloseImportMd: () => void;
  onOpenImportMd: () => void;
  onCommand: (command: BoardCommand) => void;
  onImportMarkdown: (markdown: string) => void;
  hasSelection: boolean;
  hasSingleFrame: boolean;
  hasSingleItem: boolean;
};

export function BoardCommandPalette({
  paletteOpen,
  onClosePalette,
  importMdOpen,
  onCloseImportMd,
  onOpenImportMd,
  onCommand,
  onImportMarkdown,
  hasSelection,
  hasSingleFrame,
  hasSingleItem,
}: Props) {
  const [search, setSearch] = useState("");
  const [markdown, setMarkdown] = useState("");

  const entries = useMemo<PaletteEntry[]>(() => {
    const list: PaletteEntry[] = [
      { id: "frame", label: "Criar moldura", hint: "Shift+F", run: () => onCommand("frame") },
      { id: "arrange", label: "Organizar quadro automaticamente", run: () => onCommand("arrange") },
      { id: "fit", label: "Enquadrar tudo no quadro", run: () => onCommand("fit") },
      { id: "all", label: "Selecionar todos os itens", hint: "Ctrl+A", run: () => onCommand("all") },
      { id: "present", label: "Iniciar apresentação", run: () => onCommand("present") },
      { id: "export-md", label: "Exportar Markdown (.md)", run: () => onCommand("export-md") },
      { id: "export-png", label: "Exportar imagem (.png)", run: () => onCommand("export-png") },
      {
        id: "import-md",
        label: "Importar estrutura de Markdown (.md)",
        run: () => {
          onClosePalette();
          onOpenImportMd();
        },
      },
    ];

    if (hasSelection) {
      list.unshift(
        { id: "duplicate", label: "Duplicar seleção", hint: "Ctrl+D", run: () => onCommand("duplicate") },
        { id: "group", label: "Agrupar seleção", hint: "Ctrl+G", run: () => onCommand("group") },
        { id: "align-left", label: "Alinhar seleção à esquerda", run: () => onCommand("align-left") },
        { id: "align-center", label: "Centralizar seleção na horizontal", run: () => onCommand("align-center") },
        { id: "distribute-h", label: "Distribuir seleção horizontalmente", run: () => onCommand("distribute-h") },
      );
    }
    if (hasSingleItem) {
      list.unshift(
        { id: "promote-task", label: "Enviar item para Agenda", run: () => onCommand("promote-task") },
        { id: "promote-goal", label: "Transformar item em Meta", run: () => onCommand("promote-goal") },
      );
    }
    if (hasSingleFrame) {
      list.unshift({
        id: "frame-flashcards",
        label: "Gerar flashcards desta moldura",
        run: () => onCommand("frame-flashcards"),
      });
    }

    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((e) => e.label.toLowerCase().includes(q) || e.hint?.toLowerCase().includes(q));
  }, [hasSelection, hasSingleFrame, hasSingleItem, onClosePalette, onCommand, onOpenImportMd, search]);

  return (
    <>
      <Modal
        open={paletteOpen}
        title="Paleta de comandos do Quadro"
        onClose={() => {
          setSearch("");
          onClosePalette();
        }}
      >
        <div className={s.paletteBox}>
          <label className={s.paletteSearch}>
            <Command size={15} aria-hidden="true" />
            <input
              type="search"
              autoFocus
              aria-label="Buscar comando do quadro"
              placeholder="Digite um comando…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <ul className={s.paletteList}>
            {entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => {
                    entry.run();
                    setSearch("");
                    onClosePalette();
                  }}
                >
                  <span>{entry.label}</span>
                  {entry.hint && <kbd>{entry.hint}</kbd>}
                </button>
              </li>
            ))}
            {entries.length === 0 && (
              <li className={s.paletteEmpty}>Nenhum comando encontrado.</li>
            )}
          </ul>
        </div>
      </Modal>

      <Modal
        open={importMdOpen}
        title="Importar Markdown para o quadro"
        onClose={onCloseImportMd}
      >
        <div className={s.paletteBox}>
          <p className={s.templatesLead}>
            Converta títulos (# Moldura, ## Notas) e listas diretamente em blocos organizados no quadro.
          </p>
          <textarea
            className={s.markdownArea}
            rows={8}
            aria-label="Conteúdo Markdown"
            placeholder={"# Título da moldura\n## Ideia 1\nResumo rápido\n## Ideia 2\nPróximo passo"}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
          />
          <div className={s.paletteActions}>
            <button type="button" onClick={onCloseImportMd}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={!markdown.trim()}
              onClick={() => {
                onImportMarkdown(markdown);
                setMarkdown("");
                onCloseImportMd();
              }}
            >
              <FileText size={15} aria-hidden="true" />
              Criar blocos no quadro
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
