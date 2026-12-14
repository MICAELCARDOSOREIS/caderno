import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { addDays } from "./date-utils";

export function Board({ start }: { start: string }) {
  const [open,setOpen] = useState(false);
  const { state, toggleTask, updateTask } = useCaderno();
  const tasks = state.tasks.filter(t => t.date >= start && t.date < addDays(start,7))
    .sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time));
  const columns = ["A fazer","Em andamento","Concluída"];
  const total = tasks.filter(t => t.completed).length;
  return <details onToggle={e => setOpen(e.currentTarget.open)} className="rounded-xl border border-[var(--surface-dark-border)] p-4">
    <summary className="cursor-pointer text-sm font-medium">Kanban da semana · {total}/{tasks.length} concluídas</summary>
    <p className="my-3 text-xs">Semana de {start.split("-").reverse().join("/")} · {tasks.length ? Math.round(total/tasks.length*100) : 0}% concluído</p>
    {open && <div className="grid gap-4 md:grid-cols-3">
      {columns.map((label,index) => {
        const list = tasks.filter(t => (t.completed ? 2 : t.inProgress ? 1 : 0) === index);
        return <section key={label} className="min-w-0 space-y-2">
          <h3 className="text-sm font-semibold">{label} · {list.length}</h3>
          {list.map(t => <div key={t.id} className="grid gap-2 rounded-lg bg-[var(--surface-dark-card)] p-3 text-sm">
            <span className="text-xs text-[var(--text-dark-secondary)]">{t.date.slice(8)}/{t.date.slice(5,7)} · {t.time}{t.urgent && " · Urgente"}</span>
            <span className="break-words">{t.title}</span>
            <select aria-label={"Etapa de " + t.title} value={index} className="min-h-11 w-full rounded-lg bg-[var(--surface-dark-elevated)] px-2" onChange={e => {
              const next = Number(e.target.value);
              if (t.completed !== (next === 2)) toggleTask(t.id);
              updateTask(t.id,{ inProgress:next === 1 });
            }}>
              {columns.map((name,n) => <option key={name} value={n}>{name}</option>)}
            </select>
          </div>)}
        </section>;
      })}
    </div>}
  </details>;
}
