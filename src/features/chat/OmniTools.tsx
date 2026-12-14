import { useState } from "react";
import { Button, Modal } from "@/shared/ui";

type Tool = { name:string; description?:string; inputSchema:object };
const field = "block mt-1 w-full min-w-0 rounded-lg border border-[var(--surface-dark-border)] bg-[var(--surface-dark-bg)] p-2 text-sm";

export function OmniTools({insert}:{insert:(text:string)=>void}) {
  const [open, show] = useState(false);
  return <>
    <Button size="sm" onClick={()=>show(true)}>MCP</Button>
    {open && <Modal open title="Ferramentas MCP do OmniRoute" onClose={()=>show(false)}>
      <Tools insert={text=>{insert(text);show(false);}} />
    </Modal>}
  </>;
}

function Tools({insert}:{insert:(text:string)=>void}) {
  const [token,key] = useState("");
  const [tools,list] = useState<Tool[]>([]);
  const [name,select] = useState("");
  const [args,edit] = useState("{}");
  const [busy,wait] = useState(false);
  const [error,warn] = useState("");
  const [output,result] = useState("");
  const current = tools.find(t=>t.name===name);

  async function run(tool?:string) {
    warn("");result("");
    let data;
    try { data=JSON.parse(args); } catch { warn("Revise o JSON dos argumentos."); return; }
    if (tool && !confirm("Executar " + tool + " no OmniRoute? Esta ação pode alterar dados e configurações.")) return;
    wait(true);
    try {
      const res=await fetch("/api/omniroute-mcp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,tool,args:data})});
      const response=await res.json();
      if (!res.ok) {warn(response.error || "O OmniRoute recusou a operação.");return;}
      if (tool) {
        if (response.failed) warn("A ferramenta informou um erro.");
        result(response.output);
      } else {
        list(response.tools);
        if (!response.tools.length) warn("A chave não disponibilizou ferramentas.");
      }
    } catch {warn("Falha de conexão. Confira o resultado antes de repetir a operação.");}
    finally {wait(false);}
  }
  return <div className="space-y-3 text-sm">
    <p>Conexão local na porta 20128. A chave fica neste painel até você fechá-lo. Cada ferramenta exige sua confirmação.</p>
    <label className="block">Chave MCP do OmniRoute
      <input className={field} type="password" autoComplete="off" value={token} disabled={busy}
        onChange={e=>{key(e.target.value);list([]);select("");result("");edit("{}");}} />
    </label>
    <Button disabled={busy || !token.trim()} onClick={()=>run()}>Listar ferramentas</Button>
    {!!tools.length && <label className="block">Ferramenta
      <select className={field} disabled={busy} value={name} onChange={e=>{select(e.target.value);edit("{}");result("");warn("");}}>
        <option value="">Escolha uma ferramenta</option>
        {tools.map(t=><option key={t.name}>{t.name}</option>)}
      </select>
    </label>}
    {current && <>
      <p className="break-words">{current.description}</p>
      <details><summary>Formato dos argumentos</summary><pre className="overflow-auto text-xs">{JSON.stringify(current.inputSchema,null,2)}</pre></details>
      <label className="block">Argumentos em JSON<textarea className={field} rows={4} value={args} onChange={e=>edit(e.target.value)} /></label>
      <Button disabled={busy} onClick={()=>run(name)}>Executar ferramenta</Button>
    </>}
    {busy && <p role="status">Consultando OmniRoute…</p>}
    {error && <p role="alert">{error}</p>}
    {output && <>
      <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all text-xs">{output}</pre>
      <p>Revise o resultado e remova dados sensíveis antes do envio.</p>
      <Button onClick={()=>insert(output.slice(0,1800))}>Inserir no rascunho do Chat</Button>
    </>}
  </div>;
}
