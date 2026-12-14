import type {CadernoState} from "../types/domain";

export interface RecordNode {
  key:string; name:string; kind:string; text:string; refs:string[]; url:string; keywords?:string[];
}
export function records(state:CadernoState):RecordNode[] {
  const nodes:RecordNode[]=[];
  const space=(id?:string)=>id?["space:"+id]:[];
  for(const i of state.spaces) nodes.push({key:"space:"+i.id,name:i.name,kind:"Espaço",text:i.notes?.map(n=>n.text).join("\n")||"",refs:[],url:"/espacos/"+encodeURIComponent(i.slug)});
  for(const i of state.library) if(!i.trashed&&!i.archived) nodes.push({key:"lib:"+i.id,name:i.title,kind:i.studio?.kind==="map"?"Mapa":i.type,text:[i.subtitle,i.content,i.notes].filter(Boolean).join("\n"),keywords:i.tags,refs:[...space(i.spaceId),...(i.related??[]).map(id=>"lib:"+id)],url:"/biblioteca?item="+encodeURIComponent(i.id)});
  for(const i of state.ideas) nodes.push({key:"idea:"+i.id,name:i.title,kind:"Ideia",text:i.content,refs:space(i.spaceId),url:"/ideias"});
  for(const i of state.tasks) nodes.push({key:"task:"+i.id,name:i.title,kind:"Tarefa",text:[i.date,i.time,i.completed?"Concluída":"Pendente",i.subtitle].join(" "),refs:[...space(i.spaceId),...(i.goalId?["goal:"+i.goalId]:[])],url:"/agenda"});
  for(const i of state.goals) nodes.push({key:"goal:"+i.id,name:i.title,kind:"Meta",text:i.current+"/"+i.target+" "+i.unitLabel+" · "+i.description,refs:space(i.spaceId),url:"/metas"});
  return nodes;
}
export function connections(nodes:RecordNode[],links:CadernoState["links"],center:RecordNode) {
  const explicit=new Set<string>();
  for(const l of links??[]) {
    if(l.from===center.key) explicit.add(l.to);
    if(l.to===center.key) explicit.add(l.from);
  }
  const words=(n:RecordNode)=>new Set([n.name,...(n.keywords||[])].join(" ").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=4 && !["para","como","sobre","pela","mais","novo","nova","este","essa","esta","meus"].includes(w)));
  const tokens=words(center);
  return nodes.filter(n=>n.key!==center.key).map(n=>{
    const common=[...words(n)].filter(w=>tokens.has(w));
    const direct=center.refs.includes(n.key)||n.refs.includes(center.key);
    const manual=explicit.has(n.key);
    return {node:n,direct,manual,common,weight:manual?3:direct?2:common.length?1:0};
  }).sort((a,b)=>b.weight-a.weight || b.common.length-a.common.length);
}
