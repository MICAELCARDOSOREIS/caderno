import { useState } from "react";
import { Button, Modal } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";

export function Memory({ value, select }: { value: string; select: (text:string) => void }) {
  const { state } = useCaderno();
  const [open,setOpen] = useState(false);
  const [draft,setDraft] = useState("");
  const [saved,setSaved] = useState("");
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);
  async function access(text?: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/memory", text === undefined ? { cache:"no-store" } : {
        method:"PUT", headers:{"Content-Type":"application/json"},body:JSON.stringify({ email:state.user.email,memory:text }),
      });
      if (!res.ok) throw Error();
      const { memory } = await res.json();
      setDraft(memory);
      setSaved(memory);
      if (value && value !== memory) select("");
    } catch { setError("Não foi possível acessar a memória da conta."); }
    finally { setLoading(false); }
  }
  return <>
    <button type="button" className="min-h-9 rounded-lg border border-[var(--surface-dark-border)] px-3 text-xs" onClick={() => { setOpen(true); void access(); }}>
      {value ? "Memória ativa" : "Memória"}
    </button>
    {value && <button className="text-xs underline" onClick={() => select("")}>Pausar memória</button>}
    <Modal open={open} title="Memória da IA" onClose={() => setOpen(false)}
      subtitle="Guarde preferências, objetivos e contexto na conta. Só o texto que você ativar será enviado ao provedor nas próximas mensagens desta conversa.">
      <textarea disabled={loading} className="w-full rounded-xl bg-[var(--surface-dark-bg)] p-3 text-sm" rows={6} maxLength={1500}
        aria-label="Preferências e objetivos" value={draft} placeholder="Prefiro respostas curtas. Estou estudando…" onChange={e => setDraft(e.target.value)} />
      <p role="status" className="my-3 text-xs">{error || (loading ? "Aguarde…" : draft === saved && saved ? "Salvo na conta." : draft.length + " / 1500")}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={loading || !draft.trim() || draft === saved} onClick={() => access(draft)}>Salvar memória</Button>
        <Button size="sm" variant="secondary" disabled={!!error || loading || !saved || saved !== draft} onClick={() => { select(saved); setOpen(false); }}>Usar nesta conversa</Button>
        <Button size="sm" variant="ghost" disabled={loading || !saved} onClick={() => {
          if (confirm("Apagar a memória da conta? Respostas anteriores permanecem no histórico.")) void access("");
        }}>Apagar memória</Button>
      </div>
    </Modal>
  </>;
}
