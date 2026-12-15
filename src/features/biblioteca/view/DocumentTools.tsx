"use client";

import { useEffect, useRef, useState } from "react";
import { Bold, Heading1, Highlighter, Italic, Link2, List, Presentation, Sparkles, StickyNote, Table2, Type } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import type { useLibraryReaderViewModel } from "../viewmodel/useLibraryReaderViewModel";
import modes from "../boardModes.module.css";
import s from "./boardStyles";

type Reader = ReturnType<typeof useLibraryReaderViewModel>;
type Typography = NonNullable<LibraryItem["typography"]>;

export function DocumentTools({ item, actions, mode }: {
  item: LibraryItem;
  actions: Reader[1];
  mode: Reader[0]["mode"];
}) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const style = item.typography ?? {};
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function button(label: string, Icon: typeof Type, run: () => void) {
    return (
      <button type="button" title={label} aria-label={label}
        onMouseDown={e => e.preventDefault()} onClick={run}>
        <Icon />
      </button>
    );
  }

  return (
    <>
      <i />
      <div className={s.toolSlot} ref={panel}>
        <button type="button" title="Formatar folha" aria-label="Formatar folha"
          aria-expanded={open} data-has-menu="" onMouseDown={e => e.preventDefault()}
          onClick={() => { actions.setMode("word"); setOpen(!open); }}>
          <Type />
        </button>
        {open && (
          <div className={modes.formatPanel} role="group" aria-label="Formatação do documento">
            <strong>{item.title}</strong>
            <div>
              {button("Negrito", Bold, () => actions.applyFormat("**", "**"))}
              {button("Itálico", Italic, () => actions.applyFormat("*", "*"))}
              {button("Destacar texto", Highlighter, () => actions.applyFormat("==", "=="))}
              {button("Título", Heading1, () => actions.applyFormat("# ", "", "Título", true))}
              {button("Lista", List, () => actions.applyFormat("- ", "", "Item", true))}
              {button("Tabela", Table2, actions.insertTable)}
              {button("Link", Link2, () => actions.applyFormat("[", "](https://)", "Link"))}
            </div>
            <small>Estilo da folha inteira</small>
            <label>Fonte
              <select value={style.font ?? ""} onChange={e => actions.setTypography({ font: (e.target.value || undefined) as Typography["font"] })}>
                <option value="">Padrão</option>
                <option value="sans-serif">Sem serifa</option>
                <option value="serif">Serifada</option>
                <option value="monospace">Monoespaçada</option>
              </select>
            </label>
            <label>Tamanho
              <select value={style.size ?? 16} onChange={e => actions.setTypography({ size: Number(e.target.value) })}>
                {[10,12,14,16,18,20,24,28,32,36,48].map(n => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label>Alinhamento
              <select value={style.align ?? "left"} onChange={e => actions.setTypography({ align: e.target.value as Typography["align"] })}>
                <option value="left">Esquerda</option><option value="center">Centro</option>
                <option value="right">Direita</option><option value="justify">Justificado</option>
              </select>
            </label>
            <label>Entrelinhas
              <select value={style.spacing ?? 1.625} onChange={e => actions.setTypography({ spacing: Number(e.target.value) })}>
                {[1,1.25,1.5,1.625,2].map(n => <option key={n} value={n}>{n === 1.625 ? "Padrão" : String(n).replace(".", ",")}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>
      {mode !== "preview" && button("Marcar texto na folha", Highlighter, () => actions.applyFormat("==", "=="))}
      {button("Anotações da folha", StickyNote, () => { actions.setAiOpen(false); actions.setNotesOpen(v => !v); })}
      {button("Apresentar documento em slides", Presentation, () => actions.setSlidesOpen(true))}
      {button("IA do documento", Sparkles, () => { actions.setNotesOpen(false); actions.setAiOpen(v => !v); })}
    </>
  );
}
