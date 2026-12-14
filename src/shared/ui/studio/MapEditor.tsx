import { useRef, useState } from "react";
import type { Concept, Diagram } from "../../lib/studio";
import styles from "./studio.module.css";

const inks={marrom:"#563b30",azul:"#2469a4",vermelho:"#b43b26"};
function lines(text:string,limit:number) {
  const result:string[]=[];
  for (const paragraph of text.split("\n")) {
    let line="";
    for(const word of paragraph.trim().split(/\s+/)) {
      if(line && (line+" "+word).length>limit) {result.push(line);line="";}
      if(line) line+=" ";
      for(const letter of word) {
        if(line.length>=limit) {result.push(line);line="";}
        line+=letter;
      }
    }
    if(line) result.push(line);
  }
  return result;
}
const cardHeight=(n:Concept)=>Math.max(122,lines(n.text,22).length*24+32);
function frame(data:Diagram) {
  const left=Math.min(...data.nodes.map(n=>n.x))-137;
  const top=Math.min(...data.nodes.map(n=>n.y))-110;
  return [left,top,Math.max(...data.nodes.map(n=>n.x))+137-left,
    Math.max(...data.nodes.map(n=>n.y+cardHeight(n)))+145-top];
}

export function MapEditor({data,change,title}:{data:Diagram;change:(next:Diagram)=>void;title:string}) {
  const svg=useRef<SVGSVGElement>(null);
  const drag=useRef<{id?:string;x:number;y:number;pointer:number;start:number[]} | null>(null);
  const [preview,show]=useState<Concept>();
  const [selected,select]=useState(data.nodes[0].id);
  const [editing,edit]=useState(false);
  const [target,setTarget]=useState("");
  const [label,setLabel]=useState("");
  const [error,setError]=useState("");
  const [view,setView]=useState(()=>frame(data));
  const node=data.nodes.find(n=>n.id===selected) ?? data.nodes[0];
  const nodes=data.nodes.map(n=>preview?.id===n.id?preview:n);
  function patch(next:Partial<Concept>,id=node.id) {
    change({...data,nodes:data.nodes.map(n=>n.id===id?{...n,...next}:n)});
  }
  function zoom(factor:number) {
    const [x,y,w,h]=view;
    if(w*factor<100 || w*factor>50000) return;
    setView([x+w*(1-factor)/2,y+h*(1-factor)/2,w*factor,h*factor]);
  }
  function add() {
    const newNode:Concept={id:crypto.randomUUID(),title:"Conceito",text:"",color:"azul",x:node.x+270,y:node.y};
    while(data.nodes.some(n=>Math.abs(n.x-newNode.x)<250 && Math.abs(n.y-newNode.y)<330)) newNode.x+=270;
    const next={...data,nodes:[...data.nodes,newNode]};
    change(next); select(newNode.id);setView(frame(next));edit(true);
  }
  const peers=nodes.filter(n=>n.id!==node.id && !data.edges.some(e=>e.from===node.id && e.to===n.id));
  const chosen=peers.find(n=>n.id===target) ?? peers[0];
  return <>
    <div className={styles.tools}>
      <button onClick={add}>Adicionar conceito</button>
      <button aria-label="Diminuir mapa" onClick={()=>zoom(1.25)}>−</button>
      <button aria-label="Aumentar mapa" onClick={()=>zoom(.8)}>+</button>
      <button onClick={()=>setView(frame(data))}>Enquadrar</button>
      {["PNG","SVG","PDF"].map(format=><button key={format} onClick={async()=>{
        setError("");
        try { await (await import("./export")).exportDiagram(svg.current!,frame(data),title,format); }
        catch {setError("A exportação falhou. Tente novamente ou escolha outro formato.");}
      }}>{format}</button>)}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className={styles.split}>
      <svg ref={svg} className={styles.board} viewBox={view.join(" ")} aria-label="Área do mapa" fontFamily="Arial, sans-serif"
        onPointerDown={e=>{
          if(e.button!==0 || (e.target as Element).closest("foreignObject")) return;
          const id=(e.target as Element).closest("[data-node]")?.getAttribute("data-node") || undefined;
          if(id) select(id);
          edit(false);
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current={id,x:e.clientX,y:e.clientY,pointer:e.pointerId,start:view};
        }}
        onPointerMove={e=>{
          const d=drag.current;
          if(!d || e.pointerId!==d.pointer) return;
          const scale=e.currentTarget.getScreenCTM()?.a || 1;
          const dx=(e.clientX-d.x)/scale,dy=(e.clientY-d.y)/scale;
          const n=data.nodes.find(n=>n.id===d.id);
          if(n) show({...n,x:Math.round(n.x+dx),y:Math.round(n.y+dy)});
          else setView([d.start[0]-dx,d.start[1]-dy,d.start[2],d.start[3]]);
        }}
        onPointerCancel={()=>{drag.current=null;show(undefined);}}
        onPointerUp={e=>{
          if(drag.current?.pointer!==e.pointerId) return;
          if(preview) patch(preview,preview.id);
          drag.current=null;show(undefined);
        }}>
        {data.edges.map(edge=>{
          const a=nodes.find(n=>n.id===edge.from), b=nodes.find(n=>n.id===edge.to);
          if(!a||!b) return null;
          const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
          if(d<146) return null;
          const bend=data.edges.some(e=>e.from===edge.to&&e.to===edge.from)?-74:0;
          const color=inks[a.x>b.x?a.color:b.color];
          const angle=Math.atan2(dy,dx);
          const offset=bend?-26:0;
          const start=bend?65:72;
          return <g key={edge.id} stroke={color} strokeWidth="2.4" fill="none">
            <g transform={`translate(${a.x} ${a.y}) rotate(${angle*180/Math.PI})`}>
              <path d={`M ${start} ${offset} Q ${d/2} ${bend} ${d-start} ${offset}`}/>
              <path transform={`translate(${d-start} ${offset}) rotate(${Math.atan2(offset-bend,d/2-start)*180/Math.PI})`} d="M-11 -6 L0 0 L-11 6"/>
            </g>
            <text x={(a.x+b.x)/2-dy/d*bend*.87} y={(a.y+b.y)/2+dx/d*bend*.87-(!bend?12:dx<0?-8:6)}
              fill={color} stroke="#fcfaf5" strokeWidth="5" paintOrder="stroke" fontSize="17" fontWeight="600" textAnchor="middle">{edge.label}</text>
          </g>;
        })}
        {nodes.map(n=>{
          const ink=inks[n.color], words=lines(n.title,9), body=lines(n.text,22);
          const size=Math.min(29,90/Math.max(1,words.length),222/Math.max(1,...words.map(w=>w.length)));
          return <g data-node={n.id} key={n.id} transform={`translate(${n.x} ${n.y})`} fill={ink} textAnchor="middle"
            style={{cursor:"move"}} onDoubleClick={()=>{select(n.id);edit(true);}}>
            <circle r="69" fill="#fcfaf5" stroke={ink} strokeWidth="2.8"/>
            {node.id===n.id && <circle data-control="" r="76" strokeDasharray="4 6" fill="none" stroke={ink}/>}
            {words.map((word,i)=><text key={i} fontFamily="Kalam, cursive" fontSize={size} y={(i-(words.length-1)/2)*size+size*.35}>{word}</text>)}
            <path d="M0 79 V110 M-6 100 L0 110 L6 100" stroke={ink} fill="none" strokeWidth="2.3"/>
            <rect x="-115" y="120" width="230" height={cardHeight(n)} rx="14" fill="#fcfaf5" stroke={ink} strokeWidth="2"/>
            {body.map((line,i)=><text key={i} fontSize="17" y={126+cardHeight(n)/2+(i-(body.length-1)/2)*24}
              textLength={line.length>18?201:undefined} lengthAdjust="spacingAndGlyphs">{line}</text>)}
            {editing && node.id===n.id && <foreignObject data-control="" x="-88" y="-22" width="176" height="52">
              <input autoFocus aria-label="Editar no círculo" value={n.title} maxLength={42} onChange={e=>patch({title:e.target.value})}
                onBlur={()=>edit(false)} onKeyDown={e=>{if(e.key==="Enter") edit(false);}}/>
            </foreignObject>}
          </g>;
        })}
      </svg>
      <div className="grid content-start gap-3">
        <label>Conceito selecionado<select value={node.id} onChange={e=>select(e.target.value)}>
          {nodes.map(n=><option key={n.id} value={n.id}>{n.title||"Sem nome"}</option>)}
        </select></label>
        <label>Nome do conceito<input value={node.title} maxLength={42} onChange={e=>patch({title:e.target.value})}/></label>
        <label>Explicação<textarea rows={3} value={node.text} onChange={e=>patch({text:e.target.value})}/></label>
        <label>Tinta<select value={node.color} onChange={e=>patch({color:e.target.value as Concept["color"]})}>
          {Object.keys(inks).map(ink=><option key={ink}>{ink}</option>)}
        </select></label>
        <div className="grid grid-cols-2 gap-2">{(["x","y"] as const).map(axis=><label key={axis}>Posição {axis}
          <input type="number" value={node[axis]} onChange={e=>{const n=Number(e.target.value);if(Number.isFinite(n)) patch({[axis]:Math.min(10000,Math.max(-10000,n))});}}/></label>)}</div>
        {chosen && <>
          <label>Conectar a<select value={chosen.id} onChange={e=>setTarget(e.target.value)}>{peers.map(n=><option key={n.id} value={n.id}>{n.title}</option>)}</select></label>
          <label>Rótulo da seta<input maxLength={22} value={label} onChange={e=>setLabel(e.target.value)}/></label>
          <button onClick={()=>{change({...data,edges:[...data.edges,{id:crypto.randomUUID(),from:node.id,to:chosen.id,label}]});setLabel("");}}>Conectar</button>
        </>}
        {data.edges.filter(e=>e.from===node.id).map(edge=><div key={edge.id} className="flex gap-1">
          <label>Para {nodes.find(n=>n.id===edge.to)?.title}<input maxLength={22} value={edge.label} onChange={e=>change({...data,edges:data.edges.map(l=>l===edge?{...l,label:e.target.value}:l)})}/></label>
          <button aria-label="Remover seta" onClick={()=>change({...data,edges:data.edges.filter(l=>l!==edge)})}>×</button>
        </div>)}
        <button disabled={nodes.length<2} onClick={()=>change({...data,nodes:peersOf(data,node.id),edges:data.edges.filter(e=>e.from!==node.id && e.to!==node.id)})}>Remover conceito</button>
      </div>
    </div>
    <p>Arraste o fundo para navegar ou um círculo para movê-lo. Clique duas vezes no círculo para editar seu título.</p>
  </>;
}
function peersOf(data:Diagram,id:string) {return data.nodes.filter(n=>n.id!==id);}
