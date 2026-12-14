import { useState, type ReactNode } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";

const names = ["Planejamento","Agenda e rotina","Acesso rápido","Fechamento","Revisão semanal","Produtividade mensal"];
const initial = names.map((_,i) => i);
export function Panel({ sections }: { sections: ReactNode[] }) {
  const { state } = useCaderno();
  const key = "caderno-painel:" + state.user.email;
  const [layout, setLayout] = useState<{ order:number[]; hidden:number[] }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (Array.isArray(saved?.order) && saved.order.length===5) saved.order.push(5);
      if (Array.isArray(saved?.order) && Array.isArray(saved.hidden) &&
          [...saved.order].sort().join() === initial.join()) return saved;
    } catch { /* Usa a disposição inicial. */ }
    return { order: initial, hidden: [] };
  });
  const [warning,setWarning] = useState("");
  const { order, hidden } = layout;
  function save(next: typeof layout) {
    setLayout(next);
    try { localStorage.setItem(key,JSON.stringify(next)); }
    catch { setWarning("A disposição vale até recarregar esta página."); }
  }
  function move(index:number, delta:number) {
    const next = [...order];
    next.splice(index + delta,0,next.splice(index,1)[0]);
    save({order:next,hidden});
  }
  return <>
    <details className="mb-5 text-sm">
      <summary className="w-fit cursor-pointer py-2 font-medium">Personalizar Hoje</summary>
      <div className="max-w-lg divide-y divide-[var(--surface-dark-border)]">
        {order.map((id,i) => <div key={id} className="flex flex-wrap items-center gap-2">
          <label className="flex flex-1 items-center gap-2 py-2">
            <input type="checkbox" checked={!hidden.includes(id)} disabled={!hidden.includes(id) && hidden.length === order.length-1}
              onChange={e => save({order,hidden:e.target.checked ? hidden.filter(n => n !== id) : [...hidden,id]})}/>
            {names[id]}
          </label>
          {[-1,1].map(delta => <button key={delta} type="button" className="size-11 cursor-pointer disabled:opacity-30"
            disabled={i+delta<0 || i+delta>=order.length}
            aria-label={(delta<0 ? "Subir " : "Descer ")+names[id]}
            onClick={() => move(i,delta)}>{delta<0 ? "↑" : "↓"}</button>)}
        </div>)}
        <button className="cursor-pointer py-3 underline" onClick={() => save({order:initial,hidden:[]})}>Restaurar disposição inicial</button>
        {warning && <p role="status">{warning}</p>}
      </div>
    </details>
    {order.filter(id => !hidden.includes(id)).map(id => <div className="mb-5 empty:hidden" key={id}>{sections[id]}</div>)}
  </>;
}
