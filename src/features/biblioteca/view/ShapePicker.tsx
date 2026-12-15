"use client";

import { useState } from "react";
import { Bold, Check, Italic, Search, Shapes, X } from "lucide-react";
import type { BoardMark } from "@/shared/lib/studio";
import type { LibraryItem } from "@/shared/types/domain";
import s from "../boardModes.module.css";

const groups = [
  ["Formas básicas", ["retângulo", "arredondado", "elipse", "triângulo", "losango", "pentágono", "hexágono", "estrela"]],
  ["Fluxograma", ["início", "paralelogramo", "documento", "banco de dados", "trapézio", "seta", "seta esquerda", "seta dupla"]],
] as const;

const paths = {
  "retângulo": "M3 3H97V57H3Z",
  arredondado: "M12 3H88Q97 3 97 12V48Q97 57 88 57H12Q3 57 3 48V12Q3 3 12 3Z",
  elipse: "M3 30a47 27 0 1 0 94 0a47 27 0 1 0 -94 0",
  "triângulo": "M50 3L97 57H3Z",
  losango: "M50 2L98 30L50 58L2 30Z",
  "pentágono": "M50 2L98 23L80 57H20L2 23Z",
  "hexágono": "M18 3H82L98 30L82 57H18L2 30Z",
  estrela: "M50 2L63 21L98 23L72 36L80 58L50 47L20 58L28 36L2 23L37 21Z",
  "início": "M30 3H70a27 27 0 0 1 0 54H30a27 27 0 0 1 0 -54Z",
  paralelogramo: "M18 3H98L82 57H2Z",
  documento: "M3 3H97V50C65 30 35 70 3 50Z",
  "banco de dados": "M6 11C6 0 94 0 94 11V49C94 60 6 60 6 49ZM6 11C6 22 94 22 94 11",
  "trapézio": "M18 3H82L98 57H2Z",
  seta: "M3 18H70V3L98 30L70 57V42H3Z",
  "seta esquerda": "M97 18H30V3L2 30L30 57V42H97Z",
  "seta dupla": "M2 30L26 3V18H74V3L98 30L74 57V42H26V57Z",
};

export const tones = {
  done: "Grafite", work: "Azul", focus: "Âmbar", personal: "Violeta", habit: "Celeste", urgent: "Carmesim",
};

export function ShapeGlyph({kind, preview = false}: {kind: BoardMark["kind"]; preview?: boolean}) {
  if (kind === "nota" || kind === "texto") return null;
  return (
    <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"
      className={preview ? s.sample : s.outline}>
      <path d={paths[kind]} stroke="currentColor" strokeWidth={preview ? 1.8 : 2.5}
        strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function ShapePicker({ open, toggle, insert }: {
  open: boolean; toggle: () => void; insert: (mark: BoardMark) => void;
}) {
  const [query, search] = useState("");
  const [tone, setTone] = useState<BoardMark["tone"]>("work");
  const results = groups.map(([group, kinds]) => ({
    group, kinds: kinds.filter(kind => normalize(group + " " + kind).includes(normalize(query.trim()))),
  }));
  return (
    <div className={s.shapeSlot}>
      <button type="button" title="Formas de diagramas" aria-label="Formas de diagramas"
        aria-expanded={open} data-has-menu="" onClick={() => { search(""); toggle(); }}><Shapes /></button>
      {open && (
        <section className={s.picker} aria-label="Biblioteca de formas">
          <header>Formas de diagramas<button onClick={toggle} aria-label="Fechar formas"><X /></button></header>
          <label className={s.find}><Search /><input type="search" aria-label="Pesquisar formas"
            placeholder="Pesquisar formas" value={query} onChange={e => search(e.target.value)} /></label>
          <div className={s.colors} role="group" aria-label="Cor da nova forma">
            {(Object.keys(tones) as BoardMark["tone"][]).map(key => (
              <button key={key} aria-label={tones[key]} title={tones[key]} aria-pressed={tone === key}
                onClick={() => setTone(key)}>
                <span style={{background: `var(--role-${key})`}}>{key === tone && <Check />}</span>
              </button>
            ))}
          </div>
          {results.every(r => !r.kinds.length) && <p>Nenhuma forma encontrada.</p>}
          {results.map(({ group, kinds }) => kinds.length > 0 && (
            <details key={group} open>
              <summary>{group}</summary>
              <div className={s.grid}>
                {kinds.map(kind => {
                  const label = kind.charAt(0).toUpperCase() + kind.slice(1);
                  return <button key={kind} aria-label={label} title={label} onClick={() => insert({kind, tone})}>
                    <ShapeGlyph kind={kind} preview />
                  </button>;
                })}
              </div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}

export function MarkTools({ item, update, edit }: {
  item: LibraryItem;
  update: (patch: Partial<LibraryItem>) => void;
  edit: () => void;
}) {
  const mark = item.mark ?? {kind:"nota", tone:"work"};
  function patch(changes: Partial<BoardMark>) { update({mark: {...mark, ...changes}}); }
  return (
    <div className={s.markTools} role="toolbar" aria-label="Formatar elemento" data-board-controls="">
      <input aria-label="Texto do elemento" placeholder="Escreva aqui…" maxLength={mark.kind === "nota" ? 180 : 80}
        value={item.title === "Sem título" ? "" : item.title}
        onChange={e => update({title: e.target.value || "Sem título"})} />
      {mark.kind !== "nota" && mark.kind !== "texto" && (
        <select aria-label="Trocar forma" value={mark.kind}
          onChange={e => patch({kind: e.target.value as BoardMark["kind"]})}>
          {groups.map(([group, kinds]) => <optgroup key={group} label={group}>
            {kinds.map(kind => <option key={kind} value={kind}>{kind.charAt(0).toUpperCase() + kind.slice(1)}</option>)}
          </optgroup>)}
        </select>
      )}
      <select aria-label="Fonte do elemento" value={mark.font ?? "sans-serif"}
        onChange={e => patch({font: e.target.value as BoardMark["font"]})}>
        <option value="sans-serif">Sem serifa</option><option value="serif">Serifada</option>
        <option value="monospace">Mono</option>
      </select>
      <select aria-label="Tamanho da letra" value={mark.size ?? (mark.kind === "texto" ? 24 : 19)}
        onChange={e => patch({size: Number(e.target.value)})}>
        {[12,14,16,18,19,20,24,28,32,36,42].map(n => <option key={n}>{n}</option>)}
      </select>
      <button title="Negrito" aria-label="Negrito do elemento" aria-pressed={mark.bold ?? true}
        onClick={() => patch({bold: !(mark.bold ?? true)})}><Bold size={16} /></button>
      <button title="Itálico" aria-label="Itálico do elemento" aria-pressed={!!mark.italic}
        onClick={() => patch({italic: !mark.italic})}><Italic size={16} /></button>
      <select aria-label="Alinhar elemento" value={mark.align ?? "center"}
        onChange={e => patch({align: e.target.value as BoardMark["align"]})}>
        <option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option>
      </select>
      <select aria-label="Cor do elemento" value={mark.tone}
        onChange={e => patch({tone: e.target.value as BoardMark["tone"]})}>
        {Object.entries(tones).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {mark.kind === "nota" && <button onClick={edit}>Editar nota</button>}
    </div>
  );
}
