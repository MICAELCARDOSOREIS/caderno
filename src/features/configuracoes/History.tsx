import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { Button } from "@/shared/ui";

const labels = { tasks:"Tarefa", habits:"Hábito", ideas:"Ideia", goals:"Meta", conversations:"Conversa", spaces:"Espaço" };
type Entry = { kind: keyof typeof labels; item: string; saved: number; title: string };
type Version = { revision: number; saved: number };
type History = { trash: Entry[]; versions: Version[] };
const date = (timestamp: number) => new Date(timestamp).toLocaleString("pt-BR");

export function History() {
  const { state, syncStatus, importBackup, updateLibraryItem } = useCaderno();
  const [history, setHistory] = useState<History>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const disabled = busy || syncStatus === "saving" || syncStatus === "error";
  async function read(query = "") {
    const result = await fetch("/api/history" + query, { cache: "no-store" });
    if (!result.ok) throw Error();
    const body = await result.json();
    if (body.email !== state.user.email) throw Error();
    return body;
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch { setError("Não foi possível acessar o histórico da conta. Atualize a lista e tente novamente."); }
    finally { setBusy(false); }
  }
  function restore(row: Entry | Version) {
    if ("revision" in row && !confirm("Substituir os dados atuais pela versão de " + date(row.saved) + "? A versão atual será guardada.")) return;
    void run(async () => {
      const query = "revision" in row ? { revision: String(row.revision) } : { kind: row.kind, item: row.item };
      const { data } = await read("?" + new URLSearchParams(Object.entries(query)));
      if ("revision" in row) importBackup(data);
      else if (data.id === row.item && !state[row.kind].some(i => i.id === row.item))
        importBackup({ ...state, [row.kind]: [...state[row.kind], data] });
      setHistory(undefined);
    });
  }
  const library = state.library.filter(i => i.trashed);
  return <details className="rounded-xl border border-[var(--surface-dark-border)] p-4 text-sm"
    onToggle={e => { if (e.currentTarget.open) void run(async () => setHistory(await read())); }}>
    <summary className="cursor-pointer font-semibold">Lixeira e versões automáticas</summary>
    <div className="mt-4 grid gap-3 break-words">
      <p>Recupere um item ou restaure uma das dez gravações anteriores da conta. As versões não incluem senhas, chaves nem cópias dos anexos.</p>
      <Button size="sm" disabled={disabled} onClick={() => run(async () => setHistory(await read()))}>Atualizar histórico</Button>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Aguarde…</p>}
      {history && <>
        <h3 className="font-medium">Lixeira</h3>
        {!history.trash.length && !library.length && <p>Lixeira vazia.</p>}
        {library.map(i => <div key={i.id}>Material · {i.title} <Button size="sm" disabled={disabled} onClick={() => updateLibraryItem(i.id,{trashed:false})}>Recuperar</Button></div>)}
        {history.trash.map(row => <div key={row.kind + row.item} className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 basis-52 break-all">{labels[row.kind]} · {row.title}</span>
          <Button size="sm" disabled={disabled} onClick={() => restore(row)}>Recuperar</Button>
          <Button size="sm" variant="secondary" disabled={disabled} onClick={() => {
            if (!confirm("Remover da lixeira? Versões e backups anteriores ainda podem conter esse item.")) return;
            void run(async () => {
              const result = await fetch("/api/history",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({...row,email:state.user.email})});
              if (!result.ok) throw Error();
              setHistory(await read());
            });
          }}>Remover da lixeira</Button>
        </div>)}
        <h3 className="mt-2 font-medium">Versões anteriores</h3>
        {!history.versions.length && <p>A próxima alteração em dados já salvos cria uma versão.</p>}
        {history.versions.map(row => <div className="flex flex-wrap items-center justify-between gap-2" key={row.revision}>
          {date(row.saved)} · v{row.revision}
          <Button size="sm" variant="secondary" disabled={disabled} onClick={() => restore(row)}>Restaurar versão</Button>
        </div>)}
      </>}
    </div>
  </details>;
}
