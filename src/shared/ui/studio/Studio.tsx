"use client";
import { FilePlus2, Network, Paperclip } from "lucide-react";
import { useRef, useState } from "react";
import { useCaderno } from "../../lib/caderno-store";
import { studioText, type Sheet } from "../../lib/studio";
import type { LibraryItem } from "../../types/domain";
import { PageEditor, newSheet } from "./PageEditor";
import styles from "./studio.module.css";

type Draft={title:string;data:Sheet};
export function Studio({item,onClose}:{item:LibraryItem & {studio:Sheet};onClose:()=>void}) {
  const {state,updateLibraryItem,syncStatus}=useCaderno();
  const [draft,setDraft]=useState<Draft>(()=>({title:item.title,data:item.studio}));
  const undo=useRef<Draft[]>([]);
  const redo=useRef<Draft[]>([]);
  const [message,setMessage]=useState("");
  const save=(next:Draft)=>{
    const data={studio:next.data, title:next.title.trim()||"Sem título",content:studioText(next.data)};
    const before=item;
    if(new Blob([JSON.stringify(state)]).size-new Blob([JSON.stringify(before||{})]).size+
      new Blob([JSON.stringify({...before,...data})]).size>4998000) {
      setMessage("Sem espaço para salvar. Desfaça a última alteração ou reduza o conteúdo.");
      return false;
    }
    updateLibraryItem(item.id,data);
    setMessage("");
    return true;
  };
  function commit(next:Draft) {
    if (!save(next)) return;
    undo.current=[...undo.current.slice(-39),draft];
    redo.current=[];
    setDraft(next);
  }
  function travel(back:boolean) {
    const next=(back?undo:redo).current.pop();
    if(!next) return;
    if (!save(next)) { (back?undo:redo).current.push(next); return; }
    (back?redo:undo).current.push(draft);
    setDraft(next);setMessage("");
  }
  const change=(data:Sheet)=>commit({...draft,data});
  return (
    <div className={styles.work}>
      <div className={styles.tools}>
        <input className="flex-1 basis-52" aria-label="Título na Biblioteca" value={draft.title} maxLength={180} onChange={e=>commit({...draft,title:e.target.value})}/>
        <button disabled={!undo.current.length} onClick={()=>travel(true)}>Desfazer</button>
        <button disabled={!redo.current.length} onClick={()=>travel(false)}>Refazer</button>
        <button onClick={onClose}>Concluir</button>
      </div>
      <p className="text-xs" role="status">{message || (syncStatus==="error"?"Falha ao salvar. Feche o editor para conferir a sincronização.":syncStatus==="saving"?"Salvando na Biblioteca…":"Salvo na Biblioteca")}</p>
      <PageEditor data={draft.data} change={change} title={draft.title}/>
    </div>
  );
}

export function CreateStudio({ attach, onCreateMap, onCreatePage }: {
  attach: () => void;
  onCreateMap: () => void;
  onCreatePage: (title: string, data: Sheet) => void;
}) {
  const [template,setTemplate]=useState("Em branco");
  return (
    <div className={styles.create}>
      <div>
        <button onClick={()=>onCreatePage(template==="Em branco"?"Nova página":template, newSheet(template))}>
          <FilePlus2 aria-hidden="true" /> Criar página
        </button>
        <select aria-label="Modelo da página" value={template} onChange={e=>setTemplate(e.target.value)}>
          {["Em branco","Reunião","Estudo","Projeto"].map(t=><option key={t}>{t}</option>)}
        </select>
      </div>
      <button onClick={onCreateMap}>
        <Network aria-hidden="true" /> Criar mapa mental
      </button>
      <button onClick={attach}><Paperclip aria-hidden="true" /> Adicionar arquivo ou link</button>
    </div>
  );
}
