import { useState } from "react";
import { getTodayISO } from "@/shared/lib/date";
import type { CadernoState } from "@/shared/types/domain";
import { useCaderno } from "@/shared/lib/caderno-store";

export function monthStats(s:CadernoState,month:string) {
  const tasks=s.tasks.filter(t=>t.date.slice(0,7)===month);
  const done=tasks.filter(t=>t.completed).length;
  const sessions=s.focus.sessions?.filter(f=>f.date.slice(0,7)===month)??[];
  const minutes=sessions.reduce((n,f)=>n+f.minutes,0);
  const checks=s.habits.flatMap(h=>h.dates??(h.completedToday?[getTodayISO()]:[])).filter(d=>d.slice(0,7)===month).length;
  return {done,total:tasks.length,minutes,checks};
}

export function Monthly() {
  const {state}=useCaderno();
  const [month,setMonth]=useState(getTodayISO().slice(0,7));
  const [metric,select]=useState<"done"|"minutes"|"checks">("done");
  const months=Array.from({length:6},(_,i)=>{
    const d=new Date(month+"-01T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth()+i-5);
    const date=d.toISOString().slice(0,7);
    return {date,...monthStats(state,date)};
  });
  const current=months[5],prev=months[4];
  const high=Math.max(1,...months.map(m=>m[metric]));
  const diff=current[metric]-prev[metric];
  const names={done:"Tarefas concluídas",minutes:"Minutos de foco",checks:"Registros de hábitos"};
  return <details className="rounded-xl border border-[var(--surface-dark-border)] bg-[var(--surface-dark-card)] p-4 text-sm">
    <summary className="cursor-pointer font-medium">Produtividade mensal · {current.done}/{current.total} tarefas</summary>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <input aria-label="Mês da análise" type="month" min="1900-01" max="9999-12" value={month} className="min-w-0 rounded-lg bg-[var(--surface-dark-elevated)] p-2" onChange={e=>{if(e.target.validity.valid&&/^\d{4}-\d{2}$/.test(e.target.value))setMonth(e.target.value);}}/>
      <p>{current.total?Math.round(current.done/current.total*100)+"% das tarefas do mês concluídas":"Sem tarefas neste mês"}</p>
    </div>
    <div className="my-4 grid gap-2 sm:grid-cols-3">
      {(Object.keys(names) as (keyof typeof names)[]).map(key=><button key={key} className="flex flex-wrap justify-between gap-2 rounded-lg border border-[var(--surface-dark-border)] p-3 text-left aria-pressed:bg-[var(--surface-dark-elevated)]" aria-pressed={metric===key} onClick={()=>select(key)}>
        {names[key]} <strong>{current[key]}</strong>
      </button>)}
    </div>
    <h3>{names[metric]} · {diff>0?"+":""}{diff} em relação ao mês anterior</h3>
    <ol className="mt-4 grid grid-cols-6 gap-1 text-center text-xs tabular-nums">
      {months.map(m=><li key={m.date} className="flex flex-col justify-end gap-2">
        {m[metric]}<div className="mx-auto w-3/5 rounded-t bg-[var(--role-work)]" style={{height:Math.round(m[metric]/high*90)}}/>
        {m.date.slice(5)}/{m.date.slice(2,4)}
      </li>)}
    </ol>
    <p className="mt-4 text-xs text-[var(--text-dark-secondary)]">Tarefas pela data agendada. Foco e hábitos pelo dia do registro.</p>
  </details>;
}
