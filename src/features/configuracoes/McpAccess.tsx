import { useState } from "react";
import { Button, Card } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";
import { describeAction, type Action } from "@/shared/lib/assistant-actions";

type Status = {
  access: { expires: number; can_read: number } | null;
  drafts: { id: string; plan: Action[] }[];
};
const levels = ["Somente propostas", "Consulta resumida e propostas", "Acesso completo aos conteúdos"];

export function McpAccess() {
  const { createConversation, addChatMessage } = useCaderno();
  const [status, setStatus] = useState<Status>();
  const [token, setToken] = useState("");
  const [level, setLevel] = useState("full");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run(action?: string, extra?: Record<string, string>) {
    setBusy(true);
    setMessage("");
    try {
      if (action) {
        const res = await fetch("/api/mcp-access", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({action, ...extra, mode:level, read:level === "read"}),
        });
        if (!res.ok) {
          setMessage(res.status === 429 ? "Aguarde antes de tentar novamente." : "Não foi possível concluir. Confira a sessão e a senha.");
          return;
        }
        const result = await res.json();
        if (action === "issue") setToken(result.token);
        if (action === "revoke") setToken("");
      }
      const res = await fetch("/api/mcp-access", {cache:"no-store"});
      if (!res.ok) throw Error();
      setStatus(await res.json());
    } catch {
      setMessage("Não foi possível consultar o acesso MCP.");
    } finally {
      setBusy(false);
    }
  }

  return <Card className="space-y-4 p-4 text-sm sm:p-6">
    <h3 className="font-semibold">Servidor MCP do Caderno</h3>
    <p>Conecte um cliente externo por HTTP. O acesso dura 30 dias e pode ser revogado a qualquer momento.</p>
    <Button disabled={busy} onClick={() => run()}>{status ? "Atualizar acesso e propostas" : "Configurar MCP"}</Button>
    {status && <>
      <p>Endereço do servidor</p>
      <code className="block break-all">{location.origin}/api/mcp</code>
      {status.access && <div className="flex flex-wrap items-center gap-3">
        <span>{levels[status.access.can_read]} até {new Date(status.access.expires).toLocaleDateString("pt-BR")}</span>
        <Button disabled={busy} onClick={() => {
          if (confirm("Revogar o acesso e descartar as propostas MCP pendentes?")) void run("revoke");
        }}>Revogar acesso</Button>
      </div>}
      <form className="space-y-3" onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget;
        const password = String(new FormData(form).get("password"));
        form.reset();
        void run("issue", {password});
      }}>
        <label className="block">Permissões MCP
          <select className="mt-1 block w-full rounded-xl bg-[var(--surface-dark-elevated)] p-3" value={level} onChange={e=>setLevel(e.target.value)}>
            {["draft","read","full"].map((key,i)=><option key={key} value={key}>{levels[i]}</option>)}
          </select>
        </label>
        {level === "full" && <p>Quem tiver o token poderá ler, criar, editar e excluir conteúdos, inclusive diários e conversas, sem pedir confirmação. Senhas e chaves de API ficam de fora.</p>}
        <label className="block">Senha da conta
          <input required name="password" type="password" autoComplete="current-password" className="mt-1 block w-full rounded-xl bg-[var(--surface-dark-elevated)] p-3" />
        </label>
        <Button disabled={busy} variant="primary" type="submit">{status.access ? "Substituir token atual" : "Gerar token MCP"}</Button>
      </form>
      {status.drafts.map(draft => <div className="space-y-2" key={draft.id}>
        {draft.plan.map((action,i)=><p key={i}>{describeAction(action)}</p>)}
        <Button disabled={busy} onClick={()=>{
          const id = createConversation("Proposta MCP");
          addChatMessage(id,{sender:"assistant",content:"Revise as ações recebidas pelo MCP.",timestamp:new Date().toLocaleTimeString("pt-BR"),proposals:draft.plan.map(action=>({action}))});
          void run("discard",{id:draft.id});
        }}>Enviar para revisão no Chat</Button>
        <Button disabled={busy} onClick={()=>run("discard",{id:draft.id})}>Descartar</Button>
      </div>)}
    </>}
    {token && <div className="space-y-2">
      <p>Copie agora para o cliente MCP. Use o cabeçalho <code>Authorization</code> com o valor <code>Bearer</code> seguido de espaço e do token.</p>
      <input type="password" readOnly value={token} aria-label="Token MCP" onFocus={e=>e.currentTarget.select()} />
      <Button onClick={async ()=>{
        try { await navigator.clipboard.writeText(token); setMessage("Token copiado."); }
        catch { setMessage("Selecione o token no campo e copie manualmente."); }
      }}>Copiar token</Button>
      <Button onClick={()=>setToken("")}>Ocultar definitivamente</Button>
    </div>}
    {message && <p role="status">{message}</p>}
  </Card>;
}
