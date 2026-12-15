import { useState } from "react";
import { GripHorizontal, Plus, Trash2 } from "lucide-react";
import { blockLabels, type WorkspaceBlock } from "@/shared/lib/workspace-block";
import type { LibraryItem } from "@/shared/types/domain";
import { blockText, sheetValues } from "../viewmodel/boardPresentation";
import { FunctionPlot, Plot } from "./BlockPlots";
import { BlockDeck, BlockMedia, ScreenEditor, Quiz, CalendarGrid, Locations } from "./BlockEditors";
import s from "../workbench.module.css";

const fields:Partial<Record<WorkspaceBlock["kind"],string[]>> = {
  glossary:["Termo","Definição","Exemplo"], errors:["Questão","Erro","Correção","Rever em"],
  formulas:["Nome","Fórmula","Aplicação"], hierarchy:["Nome","Cargo","Responde a"],
  calendar:["Data","Evento","Observação"], schedule:["Data","Matéria","Objetivo"],
  geo:["Lugar","Latitude","Longitude"], study:["Perguntas","Anotações","Resumo","Explique com suas palavras"],
};
export type EditorProps = {rows:string[][]; set:(r:number,c:number,v:string)=>void; saveRows:(rows:string[][])=>void};
function Editor({block,save}:{block:WorkspaceBlock;save:(b:WorkspaceBlock)=>void}) {
  const {kind,rows,variant} = block;
  const [filter,search]=useState("");
  const [editing,edit]=useState("");
  const saveRows=(rows:string[][])=>save({...block,rows});
  const set=(r:number,c:number,v:string)=>{
    const copy=rows.slice();
    copy[r]=[...(copy[r]??[])];
    while(copy[r].length<c) copy[r].push("");
    copy[r][c]=v;
    saveRows(copy);
  };
  const props={rows,set,saveRows};
  if(kind==="slides" || kind==="storyboard") return <BlockDeck {...props}/>;
  if(kind==="media" || kind==="moodboard") return <BlockMedia {...props} images={kind==="moodboard"}/>;
  if(kind==="quiz") return <Quiz {...props}/>;
  if(kind==="wireframe" || kind==="prototype") return <ScreenEditor {...props}/>;
  const value=rows[0]?.[0]??"";
  if(kind==="math") return <><input aria-label="Função" value={value} onChange={e=>set(0,0,e.target.value)} placeholder="f(x)"/><FunctionPlot expression={value}/></>;
  if(kind==="code") return <><textarea aria-label="Código" spellCheck={false} value={value} onChange={e=>set(0,0,e.target.value)}/>
    <pre>{value.split(/(\b(?:const|let|if|else|return|class|def|import|from|function|for|while|var|true|false|async|await)\b)/g).map((part,i)=>i%2?<b key={i}>{part}</b>:part)}</pre></>;
  const labels=fields[kind];
  const table=!labels;
  const width=labels?.length||rows[0]?.length||2;
  const calculated=kind==="sheet"||kind==="chart"?sheetValues(rows):rows;
  return <>
    <div className={s.actions}>
      <input type="search" aria-label="Filtrar linhas" placeholder="Filtrar linhas" value={filter} onChange={e=>search(e.target.value)}/>
      <button disabled={rows.length>=200} onClick={()=>saveRows([...rows,Array(width).fill("")])}><Plus size={14}/>Linha</button>
      {table && <button disabled={width>=26} onClick={()=>saveRows(rows.map(r=>[...r,""]))}><Plus size={14}/>Coluna</button>}
      {kind==="chart" && <select aria-label="Tipo de gráfico" value={variant||"Barras"} onChange={e=>save({...block,variant:e.target.value})}>
        {["Barras","Linha","Pizza","Radar","Dispersão"].map(v=><option key={v}>{v}</option>)}</select>}
    </div>
    {kind==="sheet" && <small>Use =SOMA(A1:A3), =MEDIA(B1:B5) ou =A1*B1. As referências seguem a posição das células.</small>}
    {kind==="chart" && <Plot rows={calculated} variant={variant||"Barras"}/>}
    {kind==="calendar" && <CalendarGrid {...props}/>}
    {kind==="geo" && <Locations rows={rows}/>}
    {kind==="hierarchy" && rows.map(([name,role,boss],i)=>name&&<p key={i}>{boss&&boss+" → "}<b>{name}</b> {role}</p>)}
    <table>
      <thead><tr><th/>{Array.from({length:width},(_,c)=><th key={c}>{labels?.[c]??String.fromCharCode(65+c)}
        {table && width>2 && <button aria-label={"Excluir coluna "+(c+1)} onClick={()=>saveRows(rows.map(row=>row.filter((_,j)=>c!==j)))}>×</button>}</th>)}</tr></thead>
      <tbody>{rows.map((row,r)=>{
        const header=table&&r===0;
        if(!header && filter && !calculated[r].join(" ").toLowerCase().includes(filter.toLowerCase())) return null;
        return <tr key={r}><th>{header?"":table?r:r+1}</th>
          {Array.from({length:width},(_,c)=>{
            const id=String.fromCharCode(65+c)+r;
            const name=labels?labels[c]+" "+(r+1):id;
            const attrs={"aria-label":name,value:(editing===id?row[c]:calculated[r]?.[c])??"",onFocus:()=>edit(id),onBlur:()=>edit("")};
            return <td key={c}>{kind==="study"?<textarea {...attrs} onChange={e=>set(r,c,e.target.value)}/>:
              <input {...attrs} type={labels?.[c]==="Data"||labels?.[c]==="Rever em"?"date":"text"} onChange={e=>set(r,c,e.target.value)}/>}</td>;
          })}
          <td>{!header && <button aria-label={"Excluir linha "+(r+1)} disabled={rows.length<=(table?2:1)} onClick={()=>saveRows(rows.filter((_,i)=>r!==i))}><Trash2 size={14}/></button>}</td>
        </tr>;
      })}</tbody>
    </table>
  </>;
}

export function WorkspaceBlockCard({item,point,onSelect,onUpdate}:{item:LibraryItem;point:{x:number;y:number};onSelect:(id:string,additive:boolean)=>void;onUpdate:(id:string,patch:Partial<LibraryItem>)=>void}) {
  const block=item.block!;
  return <article className={s.block} data-card={item.id} style={{left:point.x,top:point.y}}>
    <header data-grip onClick={e=>onSelect(item.id,e.shiftKey)}><GripHorizontal size={18}/>{blockLabels[block.kind]}
      <input aria-label="Título do componente" disabled={item.layout?.locked} value={item.title} onClick={e=>e.stopPropagation()} onChange={e=>onUpdate(item.id,{title:e.target.value})}/>
    </header>
    <fieldset data-editor disabled={item.layout?.locked}>
      <Editor block={block} save={next=>onUpdate(item.id,{block:next,content:blockText(next)})}/>
    </fieldset>
  </article>;
}
