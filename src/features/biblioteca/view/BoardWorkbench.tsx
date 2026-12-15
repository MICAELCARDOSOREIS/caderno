import { useEffect, useState } from "react";
import { ArrowDown,ArrowUp,Plus,Star,X } from "lucide-react";
import { blockLabels,isBlockKind,type BlockKind } from "@/shared/lib/workspace-block";
import { getTodayISO } from "@/shared/lib/date";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";
import { combine, sheets, MAX_EXTRA_SHEETS_PER_DAY } from "@/shared/types/diary";
import { alignObjects } from "../viewmodel/boardPresentation";
import type { BoardVM } from "./BoardTransform";
import { Study } from "./Study";
import s from "../workbench.module.css";

export function BoardWorkbench({vm,open,toggle}:{vm:BoardVM;open:boolean;toggle:(open:boolean)=>void}) {
  const store=useCaderno();
  const [section,nameSection]=useState("");
  const [tab,show]=useState("Ferramentas");
  const [query,search]=useState("");
  const [study,learn]=useState(false);
  const [copied,copy]=useState<LibraryItem>();
  const [notice,notify]=useState("");
  const key="caderno:quadro:favoritos:"+vm.state.user.email;
  const [pins,pin]=useState<string[]>(()=>{
    try {return String(localStorage.getItem(key)||"").split(",").filter(isBlockKind);}catch{return [];}
  });
  const items=vm.selectedObjects.map(o=>o.item);
  const selected=items.length===1?items[0]:undefined;
  useEffect(()=>{
    function onKey(e:KeyboardEvent){
      if(e.defaultPrevented||e.ctrlKey||e.metaKey)return;
      if(e.altKey){
        const kind=pins[Number(e.key)-1];
        if(kind&&isBlockKind(kind)&&!(e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable=true],[role=dialog]"))){
          e.preventDefault();vm.changeMode(kind);toggle(false);
        }
        return;
      }
      if(e.key==="Escape")toggle(false);
      if(e.key!=="/" || (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable=true],[role=dialog]")))return;
      e.preventDefault();show("Ferramentas");search("");toggle(true);
    }
    window.addEventListener("keydown",onKey);
    return ()=>window.removeEventListener("keydown",onKey);
  },[toggle,pins,vm]);
  if(study)return <Study items={items} close={()=>learn(false)}/>;
  if(!open)return null;
  const create=(kind:BlockKind,source?:LibraryItem)=>{vm.createBlock(kind,source);toggle(false);};
  const kinds=(Object.keys(blockLabels) as BlockKind[]).filter(k=>blockLabels[k].toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").includes(query.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")))
    .sort((a,b)=>Number(pins.includes(b))-Number(pins.includes(a)));
  const layer=(item:LibraryItem,n:number)=>vm.updateLibraryItem(item.id,{layout:{...item.layout,layer:Math.max(-10000,Math.min(10000,n))}});
  const title=selected?.title||"Material do quadro";
  const description=selected?.content||selected?.subtitle||"";
  const today=getTodayISO();
  const previous=vm.state.diary?.[today];
  const actions={
    "Salvar no Chat sem enviar":()=>{
      const id=store.createConversation(title);
      store.addChatMessage(id,{sender:"user",content:title+"\n"+description,timestamp:new Date().toISOString()});
    },
    "Tarefa hoje às 9h":()=>store.addTask({title,subtitle:description,category:"personal",date:getTodayISO(),time:"09:00"}),
    "Ideia":()=>store.addIdea({title,content:description,category:"personal",pinned:false,draft:false}),
    "Meta":()=>store.addGoal({title,description,role:"personal",badgeLabel:"Projeto",current:0,target:1,unitLabel:"etapa"}),
    "Hábito diário":()=>store.addHabit({title,description,frequency:"Diário"}),
    "Definir como prioridade do Foco":()=>store.updateFocusPriority(title,description),
  };
  return <aside className={s.panel} aria-label="Ferramentas do quadro">
    <div className={s.actions}><strong>Quadro</strong><button aria-label="Fechar ferramentas" onClick={()=>toggle(false)}><X/></button></div>
    <div className={s.actions}>{["Ferramentas","Camadas","Histórico","Usar seleção","Subquadros"].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{show(t);notify("");}}>{t}</button>)}</div>
    {tab==="Subquadros"&&<>
      <div className={s.actions}><input placeholder="Nome do subquadro" aria-label="Nome do subquadro" maxLength={60} value={section} onChange={e=>nameSection(e.target.value)}/>
        <button disabled={!section.trim()||vm.sections.length>=50||vm.sections.includes(section.trim())} onClick={()=>{vm.switchSection(section.trim());nameSection("");}}>Criar</button></div>
      {["",...vm.sections].map(name=><div key={name} className={s.row}>
        <button aria-pressed={vm.activeSection===name} onClick={()=>{vm.switchSection(name);toggle(false);}}>{name||"Principal"}</button>
        {name!==vm.activeSection && items.some(i=>i.id!==vm.boardId&&!i.layout?.locked)&&<button onClick={()=>vm.switchSection(name,true)}>Mover seleção</button>}
      </div>)}
    </>}
    {tab==="Ferramentas"&&<>
      <input autoFocus type="search" aria-label="Buscar ferramenta" placeholder="Buscar ferramenta" value={query} onChange={e=>search(e.target.value)}/>
      {!kinds.length && <p>Nenhuma ferramenta encontrada.</p>}
      {kinds.map(k=><div className={s.row} key={k}>
        <button aria-pressed={pins.includes(k)} aria-label={"Favoritar "+blockLabels[k]} onClick={()=>{
          const next=pins.includes(k)?pins.filter(p=>p!==k):[k,...pins];
          pin(next);try{localStorage.setItem(key,next.join(","));}catch{notify("Favoritos nesta sessão.");}
        }}><Star fill={pins.includes(k)?"currentColor":"none"}/></button>
        <button aria-pressed={vm.mode===k} onClick={()=>{vm.changeMode(k);toggle(false);}}>{blockLabels[k]}{pins.includes(k)&&pins.indexOf(k)<9&&<small>Alt + {pins.indexOf(k)+1}</small>}</button>
        <button aria-label={"Adicionar "+blockLabels[k]} title="Criar em branco" onClick={()=>create(k)}><Plus/></button>
      </div>)}
    </>}
    {tab==="Camadas"&&<>
      {[...vm.boardObjects].reverse().sort((a,b)=>(b.item.layout?.layer??0)-(a.item.layout?.layer??0)).map(o=>{
        const {item}=o;
        return <div key={item.id} className={s.row}>
          <button aria-pressed={vm.selectedSet.has(item.id)} onClick={e=>{vm.choose("select");vm.selectItem(item.id,e.shiftKey);vm.move(vm.frameBoxes([o.box],vm.size,true));}}>{item.title||"Sem título"}</button>
          <button disabled={item.layout?.locked} aria-label={"Subir "+item.title} onClick={()=>layer(item,(item.layout?.layer??0)+1)}><ArrowUp/></button>
          <button disabled={item.layout?.locked} aria-label={"Descer "+item.title} onClick={()=>layer(item,(item.layout?.layer??0)-1)}><ArrowDown/></button>
        </div>;
      })}
      {items.length>1 && <div className={s.actions}>{(["x","y"] as const).map(axis=>
        [false,true].map(distribute=><button key={axis+distribute} onClick={()=>{
          vm.move(vm.view);
          for(const {id,position} of alignObjects(vm.selectedObjects,axis,distribute))vm.updateLibraryItem(id,{position});
        }}>{distribute?(axis==="x"?"Distribuir na horizontal":"Distribuir na vertical"):(axis==="x"?"Alinhar à esquerda":"Alinhar no topo")}</button>))}</div>}
      {selected && <>
        {!vm.transform.nativeSize(selected)&&<label>Rotação em graus<input type="number" min="-360" max="360" disabled={selected.layout?.locked} value={selected.layout?.angle??0} onChange={e=>vm.updateLibraryItem(selected.id,{layout:{...selected.layout,angle:Math.min(360,Math.max(-360,Number(e.target.value)))}})}/></label>}
        {selected.mark&&<><button onClick={()=>copy(selected)}>Copiar estilo</button><button disabled={!copied?.mark||selected.layout?.locked} onClick={()=>vm.updateLibraryItem(selected.id,{mark:{...copied!.mark!,kind:selected.mark!.kind}})}>Colar estilo</button></>}
      </>}
    </>}
    {tab==="Histórico"&&<>
      <div className={s.actions}><button disabled={!vm.boardHistory.canUndo} onClick={()=>vm.boardHistory.restore("undo")}>Desfazer</button><button disabled={!vm.boardHistory.canRedo} onClick={()=>vm.boardHistory.restore("redo")}>Refazer</button></div>
      {[...vm.boardHistory.entries].reverse().map((entry,i)=><details key={i}><summary>{entry.patches.map(p=>vm.state.library.find(x=>x.id===p.id)?.title).filter(Boolean).join(", ")||"Conexões"}</summary>
        {entry.patches.map(p=><p key={p.id}>{p.after.content?.slice(0,200)||p.after.title|| (p.after.layout?Math.round((p.after.layout.scale??1)*100)+"% · "+(p.after.layout.angle??0)+"°":p.after.position?"Movimento":"Edição")}</p>)}</details>)}
    </>}
    {tab==="Usar seleção"&&<>
      {!items.length?<p>Selecione um item no quadro ou em Camadas.</p>:<button onClick={()=>{toggle(false);learn(true);}}>Estudar com IA ({items.length})</button>}
      {selected&&<>
        <strong>{title}</strong>
        {(selected.studio?.kind==="table"||selected.block?.kind==="sheet")&&<button onClick={()=>create("chart",selected)}>Criar gráfico dos dados</button>}
        <button onClick={()=>create("slides",selected)}>Converter texto em slides</button>
        <button onClick={()=>create("study",selected)}>Anotar no caderno de estudo</button>
        {!!selected.reviews?.length&&<button onClick={()=>create("quiz",selected)}>Usar cartões em simulado</button>}
        <button onClick={()=>{vm.changeMode("documents");vm.addLibraryItem({title,content:description,subtitle:"Documento",boardId:vm.boardId,type:"Documento"});toggle(false);}}>Copiar para documento</button>
        <button onClick={()=>{
          const pages=previous?sheets(previous):[];
          if(pages.length>MAX_EXTRA_SHEETS_PER_DAY||description.length>30000||title.length>100){notify("Limite de folhas ou de texto do Diário atingido.");return;}
          store.writeDiary("principal",today,combine([...pages,{title,text:description}]));
          notify("Adicionado ao Diário de hoje.");
        }}>Nova folha no Diário</button>
        {Object.entries(actions).map(([name,act])=><button key={name} onClick={()=>{act();notify("Concluído · "+name);}}>{name}</button>)}
      </>}
    </>}
    <output>{notice}</output>
  </aside>;
}
