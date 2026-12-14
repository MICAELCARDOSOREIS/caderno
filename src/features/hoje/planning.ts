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
