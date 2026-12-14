import { useState } from "react";
import { Book, Folder, Notebook, Star } from "lucide-react";
import type { Block, Sheet } from "../../lib/studio";
import styles from "./studio.module.css";

const icons={Livro:Book,Estrela:Star,Pasta:Folder,Caderno:Notebook};
const covers={
  Papel:"#fcfaf5", Grafite:"#222222",
  Linhas:"repeating-linear-gradient(#fcfaf5 0 23px,#d5d5d1 23px 24px)",
  Grade:"repeating-linear-gradient(90deg,transparent 0 23px,#d5d5d1 23px 24px),repeating-linear-gradient(#fcfaf5 0 23px,#d5d5d1 23px 24px)"
};
const kinds=["texto","título","tarefa","tabela","imagem"] as const;
function block(type:Block["type"],text=""):Block {
  return {type,text,id:crypto.randomUUID(),cells:type==="tabela"?[["",""],["",""]]:undefined};
}
export function newSheet(template="Em branco"):Sheet {
  const blocks=template==="Reunião"?[block("título","Participantes"),block("texto"),block("título","Decisões"),block("tarefa")]:
    template==="Estudo"?[block("título","Pergunta central"),block("texto"),block("título","Conceitos e exemplos"),block("tabela")]:
    template==="Projeto"?[block("título","Objetivo"),block("texto"),block("título","Próximos passos"),block("tarefa")]:[block("texto")];
  return {kind:"page",cover:"Papel",icon:"Caderno",columns:false,blocks};
}

export function PageEditor({data,change,title}:{data:Sheet;change:(next:Sheet)=>void;title:string}) {
  const [notice,setNotice]=useState("");
  const [read,setRead]=useState(false);
  const [loading,setLoading]=useState(false);
  const Icon=icons[data.icon];
  function replace(id:string,patch:Partial<Block>) {
    change({...data,blocks:data.blocks.map(b=>b.id===id?{...b,...patch}:b)});
  }
  function move(index:number,to:number){
    const blocks=data.blocks.slice();
    blocks.splice(to,0,blocks.splice(index,1)[0]);
    change({...data,blocks});
  }
  async function photo(file:File,id:string) {
    setLoading(true);
    setNotice("");
    try {
      if(!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size>10000000) throw Error();
      const bitmap=await createImageBitmap(file);
      const canvas=document.createElement("canvas");
      const factor=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*factor));
      canvas.height=Math.max(1,Math.round(bitmap.height*factor));
      canvas.getContext("2d")!.drawImage(bitmap,0,0,canvas.width,canvas.height);
      bitmap.close();
      const image=canvas.toDataURL("image/webp",.8);
      if(image.length>700000) throw Error();
      replace(id,{image});
    } catch {setNotice("Use uma imagem PNG, JPEG ou WebP menor, com até 10 MB antes da compressão.");}
    finally {setLoading(false);}
  }
  return <>
    <div className={styles.tools}>
      <button aria-pressed={read} onClick={()=>setRead(!read)}>{read?"Editar blocos":"Ler página"}</button>
      {!read && <>
        <label>Capa<select value={data.cover} onChange={e=>change({...data,cover:e.target.value as Sheet["cover"]})}>{Object.keys(covers).map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Ícone<select value={data.icon} onChange={e=>change({...data,icon:e.target.value as Sheet["icon"]})}>{Object.keys(icons).map(s=><option key={s}>{s}</option>)}</select></label>
        <button aria-pressed={data.columns} onClick={()=>change({...data,columns:!data.columns})}>Duas colunas</button>
      </>}
    </div>
    <header className="flex items-center gap-4 rounded-xl p-6" style={{background:covers[data.cover],color:data.cover==="Grafite"?"white":"#111"}}>
      <Icon size={32} className="shrink-0"/><h3 className="break-words text-2xl font-semibold">{title}</h3>
    </header>
    {notice&&<p role="alert">{notice}</p>}
    <fieldset disabled={loading} className={`${styles.paper} ${data.columns?styles.columns:""}`}>
      {data.blocks.map((b,i)=><div key={b.id} className={styles.block}>
        {!read&&<div className={styles.tools}>
          <span>{b.type}</span>
          <button aria-label={"Subir bloco "+(i+1)} disabled={!i} onClick={()=>move(i,i-1)}>↑</button>
          <button aria-label={"Descer bloco "+(i+1)} disabled={i===data.blocks.length-1} onClick={()=>move(i,i+1)}>↓</button>
          <button aria-label={"Excluir bloco "+(i+1)} onClick={()=>change({...data,blocks:data.blocks.filter(item=>item!==b)})}>Excluir</button>
        </div>}
        {b.type==="tabela" && b.cells ? <>
          <div className="overflow-x-auto"><table className="w-full"><tbody>
            {b.cells.map((row,r)=><tr key={r}>{row.map((v,c)=><td key={c} className="min-w-28 border border-[var(--surface-dark-border)] p-1">
              {read?v:<input className="w-full" aria-label={`Linha ${r+1} coluna ${c+1}`} value={v}
                onChange={e=>replace(b.id,{cells:b.cells!.map((line,j)=>j!==r?line:line.map((cell,k)=>k===c?e.target.value:cell))})}/>}
            </td>)}</tr>)}
          </tbody></table></div>
          {!read&&<div className={styles.tools}>
            <button onClick={()=>replace(b.id,{cells:[...b.cells!,b.cells![0].map(()=>"")]})}>Adicionar linha</button>
            <button onClick={()=>replace(b.id,{cells:b.cells!.map(row=>[...row,""])})}>Adicionar coluna</button>
            <button disabled={b.cells.length===1} onClick={()=>replace(b.id,{cells:b.cells!.slice(0,-1)})}>Remover última linha</button>
            <button disabled={b.cells[0].length===1} onClick={()=>replace(b.id,{cells:b.cells!.map(row=>row.slice(0,-1))})}>Remover última coluna</button>
          </div>}
        </>:<>
          {b.type==="imagem" && <>
            {!read && <input type="file" aria-label="Escolher imagem" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void photo(file,b.id);}}/>}
            {b.image && <picture><img alt={b.text || "Imagem da página"} src={b.image} className="max-h-96 max-w-full object-contain"/></picture>}
          </>}
          {b.type==="tarefa" && <label className="justify-start"><input type="checkbox" checked={!!b.done} onChange={e=>replace(b.id,{done:e.target.checked})}/>Concluída</label>}
          {read?<p className={`whitespace-pre-wrap break-words ${b.type==="título"?"text-xl font-semibold":""}`}>{b.text}</p>:
          <textarea aria-label={"Bloco "+(i+1)} rows={b.type==="texto"?4:1} placeholder={b.type==="imagem"?"Descrição da imagem":"Escreva ou digite /"} value={b.text}
            onChange={e=>replace(b.id,{text:e.target.value})}
            onKeyDown={e=>{
              const kind=kinds.find(k=>"/"+k===b.text.trim());
              if(kind&&e.key==="Enter"){e.preventDefault();replace(b.id,block(kind));}
            }}/>}
          {!read && b.text.startsWith("/") && <div className={styles.tools}>
            {kinds.filter(k=>("/"+k).startsWith(b.text)).map(k=><button key={k} onClick={()=>replace(b.id,block(k))}>/{k}</button>)}
          </div>}
        </>}
      </div>)}
    </fieldset>
    {!read&&<div className={styles.tools}>{kinds.map(k=><button key={k} disabled={loading} onClick={()=>change({...data,blocks:[...data.blocks,block(k)]})}>+ {k}</button>)}</div>}
  </>;
}
