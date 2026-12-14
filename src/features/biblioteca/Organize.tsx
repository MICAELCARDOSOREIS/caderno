import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button, Modal } from "@/shared/ui";
import type { LibraryItem } from "@/shared/types/domain";
import { readerLabel } from "./readerLinks";

export function blocksOf(text: string) {
  const blocks: string[] = [];
  let fence = "";
  let block = "";
  for (const line of text.split(/\r?\n/)) {
    const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
    if (marker && (!fence || marker === fence)) fence = fence ? "" : marker;
    if (!fence && !line.trim()) {
      if (block) blocks.push(block);
      block = "";
    } else block += (block ? "\n" : "") + line;
  }
  if (block) blocks.push(block);
  return blocks;
}

export function Organize({ item, draft, change }: { item: LibraryItem; draft: string; change: (s:string) => void }) {
  const { state, updateLibraryItem } = useCaderno();
  const [open,setOpen] = useState(false);
  const [folder,setFolder] = useState("");
  const [links,setLinks] = useState<string[]>([]);
  const [blocks,setBlocks] = useState<string[]>([]);
  const [moved,setMoved] = useState(false);
  const [drag,setDrag] = useState<number>();
  const others = state.library.filter(i => i.id !== item.id && readerLabel(i));
  const incoming = others.filter(i => i.related?.includes(item.id));
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= blocks.length || to >= blocks.length) return;
    const next = [...blocks];
    next.splice(to,0,...next.splice(from,1));
    setMoved(true);
    setBlocks(next);
  }
  return <>
    <Button size="sm" variant="secondary" onClick={() => {
      setFolder(item.collection ?? "");
      setLinks(item.related ?? []);
      setBlocks(blocksOf(draft));
      setMoved(false);
      setOpen(true);
    }}>Organizar</Button>
    <Modal open={open} onClose={() => setOpen(false)} title="Organizar documento" subtitle="Arraste os blocos separados por linhas vazias ou use as setas.">
      <div className="space-y-4 text-sm">
        <label className="block">Pasta
          <input list="pastas" className="mt-1 w-full rounded-lg bg-[var(--surface-dark-bg)] p-2" placeholder="Estudos/Projeto" value={folder} onChange={e => setFolder(e.target.value)} />
        </label>
        <datalist id="pastas">{Array.from(new Set(state.library.map(i => i.collection).filter(Boolean))).map(name => <option key={name} value={name} />)}</datalist>
        <select aria-label="Vincular documento" value="" className="w-full rounded-lg bg-[var(--surface-dark-bg)] p-2"
          onChange={e => setLinks([...links,e.target.value])}>
          <option disabled value="">Vincular documento…</option>
          {others.filter(i => !links.includes(i.id)).map(i => <option key={i.id} value={i.id}>{i.title}</option>)}
        </select>
        {others.filter(i => links.includes(i.id) || incoming.includes(i)).map(i =>
          <div key={i.id} className="flex items-center justify-between gap-3">
            <a className="break-all underline" href={"/biblioteca/ler/" + encodeURIComponent(i.id)} target="_blank" rel="noopener">{i.title}</a>
            {links.includes(i.id) ? <button onClick={() => setLinks(links.filter(id => id !== i.id))}>Desvincular</button> : <span>Referência recebida</span>}
          </div>)}
        <ol className="max-h-64 space-y-2 overflow-y-auto">
          {blocks.map((block,index) => <li key={index} draggable onDragStart={() => setDrag(index)} onDragEnd={() => setDrag(undefined)}
            onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (drag !== undefined) move(drag,index); }}
            className="flex cursor-grab items-center rounded-lg bg-[var(--surface-dark-bg)] px-2 py-1">
            <GripVertical size={14} className="shrink-0" aria-hidden />
            <span className="flex-1 truncate px-2">{block}</span>
            {[-1,1].map(delta => <button key={delta} className="grid size-9 shrink-0 place-items-center disabled:opacity-30"
              aria-label={(delta < 0 ? "Subir" : "Descer") + " bloco " + (index+1)}
              disabled={!blocks[index+delta]} onClick={() => move(index,index+delta)}>
              {delta < 0 ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
            </button>)}
          </li>)}
        </ol>
        <Button onClick={() => {
          const collection = folder.split("/").map(part => part.trim()).filter(Boolean).join("/");
          updateLibraryItem(item.id,{ collection, related:links });
          if (moved) change(blocks.join("\n\n"));
          setOpen(false);
        }}>Aplicar organização</Button>
      </div>
    </Modal>
  </>;
}
