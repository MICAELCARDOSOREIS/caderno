import {useState,useEffect,useRef} from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { records,connections } from "@/shared/lib/knowledge";
import { Button,Modal } from "@/shared/ui";

export function ProjectContext({value,select}:{value:string;select:(s:string)=>void}) {
  const {state}=useCaderno();
  const [open,show]=useState(false);
  const [key,setKey]=useState("");
  const [linked,include]=useState(false);
  const nodes=open?records(state):[];
  const center=nodes.find(n=>n.key===key)??nodes[0];
  const neighbors=center&&linked?connections(nodes,state.links,center).filter(r=>r.direct||r.manual).slice(0,8).map(r=>r.node):[];
  const text=center?[center,...neighbors].map(n=>n.kind+" · "+n.name+"\n"+n.text.slice(0,n===center?2000:Math.floor(3600/Math.max(1,neighbors.length)))).join("\n\n").slice(0,6000):"";
  if(!state.spaces.length&&!state.library.length&&!state.ideas.length&&!state.goals.length&&!state.tasks.length) return null;
  return <>
    <button type="button" className="min-h-9 rounded-lg border border-[var(--surface-dark-border)] px-3 text-xs" onClick={()=>{include(false);show(true);}}>Contexto do projeto</button>
    {value&&<button className="text-xs underline" onClick={()=>select("")}>Remover contexto</button>}
    {open&&<Modal open onClose={()=>show(false)} title="Contexto do próximo envio" subtitle="Confira os dados abaixo. Só esta prévia será anexada à próxima mensagem para o provedor de IA.">
      <label className="grid gap-2 text-sm">Fonte
        <select className="min-h-11 w-full rounded-lg bg-[var(--surface-dark-bg)] px-2" value={center?.key??""} onChange={e=>{setKey(e.target.value);include(false);}}>
          {nodes.map(n=><option key={n.key} value={n.key}>{n.kind} · {n.name}</option>)}
        </select>
      </label>
      <label className="my-3 flex gap-2 text-sm"><input type="checkbox" checked={linked} onChange={e=>include(e.target.checked)}/>Incluir até oito itens vinculados</label>
      <pre className="mb-4 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{text||"Nenhuma fonte disponível."}</pre>
      <Button disabled={!text} onClick={()=>{select(text);show(false);}}>Usar apenas no próximo envio</Button>
    </Modal>}
  </>;
}

export function Listen({text}:{text:string}) {
  const [status,set]=useState("");
  const speech=useRef<SpeechSynthesisUtterance|null>(null);
  function stop(){
    if(speech.current){speech.current=null;window.speechSynthesis.cancel();}
  }
  useEffect(()=>()=>stop(),[]);
  if(!text) return null;
  function toggle(){
    if(speech.current){stop();set("");return;}
    if(!window.speechSynthesis || !window.SpeechSynthesisUtterance) {set("Leitura por voz indisponível neste navegador.");return;}
    const utterance=new SpeechSynthesisUtterance(text.replace(/[*#`]/g,""));
    speech.current=utterance;
    utterance.lang="pt-BR";
    utterance.onend=()=>{if(speech.current===utterance){speech.current=null;set("");}};
    utterance.onerror=()=>{if(speech.current===utterance){speech.current=null;set("Não foi possível ler. Confira a voz do dispositivo.");}};
    set("Lendo");
    window.speechSynthesis.speak(utterance);
  }
  return <div className="text-xs"><button className="min-h-9 underline" onClick={toggle}>{status==="Lendo"?"Parar leitura":"Ouvir resposta"}</button>
    {status&&status!=="Lendo"&&<span role="status">{status}</span>}</div>;
}
