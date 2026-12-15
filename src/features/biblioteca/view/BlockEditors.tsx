import { useEffect, useRef, useState } from "react";
import { getTodayISO } from "@/shared/lib/date";
import type { EditorProps } from "./WorkspaceBlockCard";
import s from "../workbench.module.css";

export function BlockDeck({rows,set,saveRows}:EditorProps) {
  const [index,go]=useState(0);
  const [play,present]=useState(false);
  const i=Math.min(index,Math.max(0,rows.length-1));
  const [title="",body=""]=rows[i]??[];
  return <>
    <div className={s.actions}>
      <button disabled={!i} onClick={()=>go(i-1)}>Anterior</button>
      {i+1} / {rows.length}
      <button disabled={i+1>=rows.length} onClick={()=>go(i+1)}>Próximo</button>
      {!play && <><button disabled={rows.length>=200} onClick={()=>{saveRows([...rows,["",""]]);go(rows.length);}}>+ Cena</button>
        <button disabled={rows.length<2} onClick={()=>saveRows(rows.filter((_,j)=>j!==i))}>Excluir</button></>}
      <button onClick={()=>present(!play)}>{play?"Editar":"Apresentar"}</button>
    </div>
    {play?<section key={i} className={s.scene}><h2>{title}</h2>{body}</section>:<>
      <input aria-label="Título da cena" placeholder="Título" value={title} onChange={e=>set(i,0,e.target.value)}/>
      <textarea aria-label="Texto da cena" placeholder="Texto" value={body} onChange={e=>set(i,1,e.target.value)}/>
    </>}
  </>;
}

export function Quiz({rows,set,saveRows}:EditorProps) {
  const [step,go]=useState(-1);
  const [hits,score]=useState(0);
  const [choices,shuffle]=useState<string[][]>([]);
  if(step===rows.length) return <><h2>{hits} de {rows.length} acertos</h2><button onClick={()=>go(-1)}>Voltar</button></>;
  if(step>=0 && rows[step]) return <><h3>{rows[step][0]}</h3>{choices[step]?.map((answer,i)=><button key={i} onClick={()=>{
    if(answer===rows[step][1]) score(hits+1);
    go(step+1);
  }}>{answer}</button>)}<button onClick={()=>go(-1)}>Encerrar</button></>;
  return <>
    <div className={s.actions}><button disabled={rows.length>=200} onClick={()=>saveRows([...rows,["","","","",""]])}>+ Questão</button>
      <button disabled={!rows.length||rows.some(r=>!r[0]||!r[1]||!r[2])} onClick={()=>{
        shuffle(rows.map(r=>r.slice(1).filter(Boolean).map(v=>({v,key:Math.random()})).sort((a,b)=>a.key-b.key).map(x=>x.v)));
        score(0); go(0);
      }}>Responder</button></div>
    {rows.map((row,r)=><div key={r}>{["Pergunta","Resposta correta","Outra opção","Outra opção","Outra opção"].map((label,i)=>
      <input key={i} aria-label={label} placeholder={label} value={row[i]??""} onChange={e=>set(r,i,e.target.value)}/>)}
      <button disabled={rows.length<2} onClick={()=>saveRows(rows.filter((_,i)=>i!==r))}>Excluir questão</button></div>)}
  </>;
}

function RemoteMedia({url,type}:{url:string;type:string}) {
  const [load,open]=useState(false);
  if(!/^https?:\/\//i.test(url)) return null;
  if(!load) return <button onClick={()=>open(true)}>Carregar mídia externa</button>;
  return type==="Áudio"?<audio controls src={url}/>:type==="Vídeo"?<video controls src={url}/>:
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="Referência visual" referrerPolicy="no-referrer"/>;
}

function Recorder(){
  const recorder=useRef<MediaRecorder|null>(null);
  const [active,record]=useState(false);
  const [error,report]=useState("");
  useEffect(()=>()=>{const rec=recorder.current;if(rec){rec.onstop=null;rec.stream.getTracks().forEach(t=>t.stop());}},[]);
  async function start(){
    if(active){recorder.current?.stop();return;}
    let stream:MediaStream|undefined;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const rec=new MediaRecorder(stream);
      const chunks:Blob[]=[];
      recorder.current=rec;
      rec.ondataavailable=e=>chunks.push(e.data);
      rec.onstop=()=>{
        rec.stream.getTracks().forEach(t=>t.stop());
        const a=document.createElement("a");
        a.href=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}));
        a.download="gravacao."+(rec.mimeType.includes("mp4")?"m4a":"webm");
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);record(false);
      };
      rec.start();record(true);report("");
    }catch{stream?.getTracks().forEach(t=>t.stop());report("Microfone indisponível.");}
  }
  return <><button onClick={start}>{active?"Parar e baixar":"Gravar áudio"}</button>{error}</>;
}

export function BlockMedia({images,rows,set,saveRows}:EditorProps&{images:boolean}) {
  return <><div className={s.actions}><button disabled={rows.length>=200} onClick={()=>saveRows([...rows,["","",""]])}>+ Referência</button>{!images&&<Recorder/>}</div>
    <div className={s.gallery}>{rows.map(([url,type,caption],i)=><div key={i}>
      {!images&&<select aria-label="Formato" value={type||"Imagem"} onChange={e=>set(i,1,e.target.value)}>{["Imagem","Vídeo","Áudio"].map(t=><option key={t}>{t}</option>)}</select>}
      <input aria-label="Endereço da mídia" placeholder="https://" value={url??""} onChange={e=>set(i,0,e.target.value)}/>
      <RemoteMedia key={url} url={url} type={type}/>
      <input aria-label="Legenda" placeholder="Legenda" value={caption??""} onChange={e=>set(i,2,e.target.value)}/>
      <button disabled={rows.length<2} onClick={()=>saveRows(rows.filter((_,r)=>r!==i))}>Excluir</button>
    </div>)}</div></>;
}

export function ScreenEditor({rows,saveRows,set}:EditorProps) {
  const [page,go]=useState("1");
  const [play,preview]=useState(false);
  const [id,select]=useState(-1);
  const row=rows[id];
  return <>
    <div className={s.actions}>Tela <input type="number" aria-label="Tela atual" min={1} value={page} onChange={e=>{go(e.target.value);select(-1);}}/>
      {["Botão","Texto","Caixa"].map(kind=><button key={kind} disabled={play||rows.length>=200} onClick={()=>{
        saveRows([...rows,[page,kind,"20","20","",kind]]);select(rows.length);
      }}>+ {kind}</button>)}
      <button onClick={()=>preview(!play)}>{play?"Editar":"Testar"}</button>
    </div>
    <div className={s.screen}>
      {rows.map(([screen,label,x,y,destination,kind],i)=>screen===page&&<button key={i} aria-pressed={!play&&i===id}
        style={{left:Number(x),top:Number(y),position:"absolute",background:kind==="Texto"?"transparent":undefined,border:kind==="Caixa"?"1px solid":undefined,touchAction:"none"}}
        onPointerDown={e=>{if(!play){select(i);e.currentTarget.setPointerCapture(e.pointerId);}}}
        onPointerMove={e=>{
          if(!e.currentTarget.hasPointerCapture(e.pointerId)||play)return;
          const parent=e.currentTarget.parentElement!;
          const rect=parent.getBoundingClientRect();
          const at=(v:number,size:number)=>String(Math.round(Math.max(0,Math.min(size-40,v*size-20))));
          saveRows(rows.map((r,j)=>i===j?[screen,label,at((e.clientX-rect.left)/rect.width,parent.clientWidth),at((e.clientY-rect.top)/rect.height,parent.clientHeight),destination,kind]:r));
        }}
        onClick={()=>play?destination&&go(destination):select(i)}>{label}</button>)}
    </div>
    {!play&&row&&<div className={s.actions}><input aria-label="Rótulo" value={row[1]} onChange={e=>set(id,1,e.target.value)}/>
      <input aria-label="Tela de destino" type="number" min={1} placeholder="Tela de destino" value={row[4]} onChange={e=>set(id,4,e.target.value)}/>
      <button onClick={()=>{saveRows(rows.filter((_,i)=>i!==id));select(-1);}}>Excluir</button></div>}
  </>;
}

export function CalendarGrid({rows,saveRows}:EditorProps) {
  const [month,change]=useState(getTodayISO().slice(0,7));
  const [y,m]=month.split("-").map(Number);
  return <><input type="month" aria-label="Mês" value={month} onChange={e=>{if(e.target.value) change(e.target.value);}}/>
    <div className={s.month}>{["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(d=><b key={d}>{d}</b>)}
      {Array.from({length:new Date(y,m,0).getDate()},(_,i)=>{
        const date=month+"-"+String(i+1).padStart(2,"0");
        return <button key={date} style={{gridColumn:i===0?new Date(y,m-1,1).getDay()+1:undefined}} disabled={rows.length>=200} onClick={()=>saveRows([...rows,[date,"",""]])}>
          {i+1} {rows.filter(r=>r[0]===date).map(r=>r[1]).join(", ")}
        </button>;
      })}
    </div></>;
}

export function Locations({rows}:{rows:string[][]}) {
  return <svg viewBox="0 0 600 300" aria-label="Grade de latitude e longitude">
    <path d="M0 150H600M300 0V300" stroke="currentColor" opacity=".4"/>
    {rows.map(([name,a,b],i)=>{
      if(!a||!b)return null;
      const lat=Number(a.replace(",",".")),lon=Number(b.replace(",","."));
      return Math.abs(lat)<=90&&Math.abs(lon)<=180&&<g key={i} transform={"translate("+(300+lon*5/3)+","+(150-lat*5/3)+")"}>
        <circle r="5" fill="var(--role-work)"/><text y="-8" textAnchor="middle">{name}</text>
      </g>;
    })}
  </svg>;
}
