import { z } from "zod";
const id = z.string().min(1);
const color = z.enum(["marrom","azul","vermelho"]);
const node = z.object({id, title:z.string(), text:z.string(), x:z.number(), y:z.number(), color});
const edge = z.object({id, from:id, to:id, label:z.string()});
export const graphLink = z.object({from:id,to:id});
export const diagramSchema = z.object({kind:z.literal("map"), nodes:z.array(node).min(1),edges:z.array(edge)});
const block = z.object({
  id, type:z.enum(["texto","título","tabela","imagem","tarefa"]), text:z.string(),
  done:z.boolean().optional(), image:z.string().regex(/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i).optional(),
  cells:z.array(z.array(z.string()).min(1)).min(1).optional()
});
export const pageSchema = z.object({
  kind:z.literal("page"), icon:z.enum(["Livro","Estrela","Pasta","Caderno"]),
  cover:z.enum(["Papel","Linhas","Grade","Grafite"]), columns:z.boolean(), blocks:z.array(block)
});
export type Diagram = z.infer<typeof diagramSchema>;
export type Sheet = z.infer<typeof pageSchema>;
export type Concept = Diagram["nodes"][number];
export type Block = Sheet["blocks"][number];
export function newDiagram(branches: {title:string;items:string[];relation?:string;reverse?:string}[] = [{title:"Tema",items:[]}]) {
  const nodes: Concept[] = branches.map((b,i) => ({
    id:crypto.randomUUID(),title:b.title,text:b.items.join("\n"),x:140+i*270,y:100,
    color:i && i===branches.length-1 ? "vermelho" : i < Math.ceil((branches.length-1)/2) ? "marrom" : "azul"
  }));
  const edges: Diagram["edges"] = [];
  branches.slice(0,-1).forEach((b,i)=>{
    const from=nodes[i].id, to=nodes[i+1].id;
    if (b.relation || !b.reverse) edges.push({id:crypto.randomUUID(),from,to,label:b.relation || ""});
    if (b.reverse) edges.push({id:crypto.randomUUID(),from:to,to:from,label:b.reverse});
  });
  return {kind:"map" as const,nodes,edges};
}
export function studioText(data: Diagram | Sheet) {
  if(data.kind==="page") return data.blocks.map(b=>{
    if (b.type==="tabela") return b.cells?.map(row=>row.join(" | ")).join("\n");
    return (b.type==="título"?"## ":b.type==="tarefa"?b.done?"- [x] ":"- [ ] ":"")+b.text;
  }).join("\n\n");
  const labels=new Map(data.nodes.map(n=>[n.id,n.title]));
  return [...data.nodes.map(n=>"## "+n.title+"\n"+n.text),...data.edges.map(e=>labels.get(e.from)+" → "+labels.get(e.to)+" · "+e.label)].join("\n\n");
}
