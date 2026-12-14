"use client";
import { FilePlus2, Network, Paperclip } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCaderno } from "../../lib/caderno-store";
import { newDiagram, studioText, type Diagram, type Sheet } from "../../lib/studio";
import type { LibraryItem } from "../../types/domain";
import { Modal } from "../Modal";
import { PageEditor, newSheet } from "./PageEditor";
import { MapEditor } from "./MapEditor";
import styles from "./studio.module.css";

type Draft={title:string;data:Diagram|Sheet};
export function Studio({item,initial,onClose,boardId}:{boardId?:string;item?:LibraryItem;initial?:Draft;onClose:()=>void}) {
  const {state,addLibraryItem,updateLibraryItem,syncStatus}=useCaderno();
  const [draft,setDraft]=useState<Draft>(()=>initial ?? {title:item!.title,data:item!.studio!});
  const undo=useRef<Draft[]>([]);
  const redo=useRef<Draft[]>([]);
  const id=useRef(item?.id);
  const saved=useRef<Draft|undefined>(item?draft:undefined);
  const [message,setMessage]=useState("");
  const [dirty,setDirty]=useState(!item);
  const save=()=>{
    if(saved.current===draft) return true;
    const data={studio:draft.data, title:draft.title.trim()||"Sem título",content:studioText(draft.data)};
    const before=state.library.find(l=>l.id===id.current);
    if(new Blob([JSON.stringify(state)]).size-new Blob([JSON.stringify(before||{})]).size+
      new Blob([JSON.stringify({...before,...data})]).size>4998000) {
      setMessage("Sem espaço para salvar. Desfaça a última alteração ou reduza o conteúdo.");
      return false;
    }
    if(id.current) updateLibraryItem(id.current,data);
    else id.current=addLibraryItem({...data,boardId,type:"Documento",subtitle:data.studio.kind==="map"?"Mapa mental":"Página em blocos"});
    saved.current=draft;
    setDirty(false);
    setMessage("");
    return true;
  };
  useEffect(()=>{
    if(!dirty) return;
    const timer=setTimeout(save,550);
    const warn=(e:BeforeUnloadEvent)=>{if(saved.current!==draft)e.preventDefault();};
    window.addEventListener("beforeunload",warn);
    return ()=>{clearTimeout(timer);window.removeEventListener("beforeunload",warn);};
  });
  function commit(next:Draft) {
    undo.current=[...undo.current.slice(-39),draft];
    redo.current=[];
    setDirty(true);setDraft(next);
  }
  function travel(back:boolean) {
    const next=(back?undo:redo).current.pop();
    if(!next) return;
    (back?redo:undo).current.push(draft);
    setDraft(next);setDirty(true);setMessage("");
  }
  const change=(data:Diagram|Sheet)=>commit({...draft,data});
  function close() {
    if(save() || confirm("Descartar as alterações que não couberam na conta?")) onClose();
  }
  return <Modal wide open title={draft.data.kind==="map"?"Editor de mapa mental":"Página em blocos"} onClose={close}>
    <div className={styles.work}>
      <div className={styles.tools}>
        <input className="flex-1 basis-52" aria-label="Título na Biblioteca" value={draft.title} maxLength={180} onChange={e=>commit({...draft,title:e.target.value})}/>
        <button disabled={!undo.current.length} onClick={()=>travel(true)}>Desfazer</button>
        <button disabled={!redo.current.length} onClick={()=>travel(false)}>Refazer</button>
        <button onClick={close}>Concluir</button>
      </div>
      <p className="text-xs" role="status">{message || (syncStatus==="error"?"Falha ao salvar. Feche o editor para conferir a sincronização.":dirty||syncStatus==="saving"?"Salvando na Biblioteca…":"Salvo na Biblioteca")}</p>
      {draft.data.kind==="map"?<MapEditor data={draft.data} change={change} title={draft.title}/>:<PageEditor data={draft.data} change={change} title={draft.title}/>}
    </div>
  </Modal>;
}
export function CreateStudio({ attach, onCreateMap }: { attach: () => void; onCreateMap?: () => void }) {
  const [initial,start]=useState<Draft>();
  const [template,setTemplate]=useState("Em branco");
  return <>
    <div className={styles.create}>
      <div>
        <button onClick={()=>start({title:template==="Em branco"?"Nova página":template,data:newSheet(template)})}>
          <FilePlus2 aria-hidden="true" /> Criar página
        </button>
        <select aria-label="Modelo da página" value={template} onChange={e=>setTemplate(e.target.value)}>
          {["Em branco","Reunião","Estudo","Projeto"].map(t=><option key={t}>{t}</option>)}
        </select>
      </div>
      <button onClick={() => (onCreateMap ? onCreateMap() : start({ title: "Novo mapa", data: newDiagram() }))}>
        <Network aria-hidden="true" /> Criar mapa mental
      </button>
      <button onClick={attach}><Paperclip aria-hidden="true" /> Adicionar arquivo ou link</button>
    </div>
    {initial&&<Studio initial={initial} onClose={()=>start(undefined)}/>}
  </>;
}
