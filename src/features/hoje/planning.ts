import type { AgendaTask } from "@/shared/types/domain";

export function propose(tasks: AgendaTask[], day: string, now: string) {
  const due = tasks.filter(t => !t.completed && t.date <= day)
    .sort((a,b) => Number(!!b.urgent) - Number(!!a.urgent) || a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const overdue = due.filter(t => t.date < day || t.time < now);
  const task = overdue[0] ?? due[0];
  const minutes = (time: string) => Number(time.slice(0,2)) * 60 + Number(time.slice(3));
  const busy = tasks.filter(t => t.date === day && t.id !== task?.id).map(t => minutes(t.time));
  let slot = "";
  if (overdue.length) {
    for (let start = 480; start <= 21 * 60; start += 30) {
      if (start <= minutes(now) || busy.some(n => Math.abs(start - n) < 30)) continue;
      slot = String(Math.floor(start / 60)).padStart(2,"0") + (start % 60 ? ":30" : ":00");
      break;
    }
  }
  return { task, count: overdue.length, slot };
}

// Blocos de 30 minutos no fuso do painel. Nunca altera uma tarefa por conta própria.
export function weekPlan(tasks: AgendaTask[], today: string, now: string) {
  const pending = tasks.filter(t => !t.completed && (t.date < today || (t.date === today && t.time < now)))
    .sort((a,b) => Number(!!b.urgent) - Number(!!a.urgent) || (a.date+a.time).localeCompare(b.date+b.time));
  const plan: { task: AgendaTask; date: string; time: string }[] = [];
  const day = new Date(today + "T12:00:00Z");
  for (let i = 0; i < 7 && plan.length < pending.length; i++, day.setUTCDate(day.getUTCDate()+1)) {
    const date = day.toISOString().slice(0,10);
    const busy = tasks.filter(t => t.date === date).map(t => Number(t.time.slice(0,2))*60 + Number(t.time.slice(3)));
    for (let n = 480; n <= 1260 && plan.length < pending.length; n += 30) {
      const time = String(Math.floor(n/60)).padStart(2,"0") + (n%60 ? ":30" : ":00");
      if ((!i && time <= now) || busy.some(m => Math.abs(m-n)<30)) continue;
      plan.push({ task: pending[plan.length], date, time });
    }
  }
  return plan;
}

// O modelo só pode permutar os blocos exibidos, sem criar tarefas ou horários.
export function reorderPlan(plan: ReturnType<typeof weekPlan>, reply: string) {
  if (!/^\s*\d+(?:\s*,\s*\d+)*\s*$/.test(reply)) return;
  const order = reply.split(",").map(Number);
  if (order.length !== plan.length || new Set(order).size !== plan.length ||
      order.some(n => n < 1 || n > plan.length)) return;
  return plan.map((block, i) => ({ ...block, task: plan[order[i]-1].task }));
}
