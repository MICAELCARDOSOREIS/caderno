import type { CadernoState } from "../types/domain";
import { getTodayISO } from "../lib/date";

export const sections = ["agenda", "foco", "habitos", "ideias", "metas", "biblioteca", "espacos"] as const;
export type Section = typeof sections[number];

export function listSection(state: CadernoState, section: Section) {
  const today = getTodayISO();
  const short = (text: string) => String(text ?? "").slice(0, 400);
  const since = new Date(today + "T12:00:00Z");
  since.setUTCDate(since.getUTCDate()-6);
  const first = since.toISOString().slice(0,10);
  switch (section) {
    case "agenda": return state.tasks.map(({ id, title, time, date, completed, category }) => ({ id, title: short(title), time, date, completed, category }));
    case "foco": return [{ title: short(state.focus.priorityTitle), description: short(state.focus.priorityDescription) }];
    case "habitos": return state.habits.map(({ id, title, dates, frequency, completedToday }) => ({ id, title: short(title), frequency, checks7d: dates?.filter(d => d >= first && d <= today).length ?? Number(completedToday), completed: dates?.includes(today) ?? completedToday }));
    case "metas": return state.goals.map(({ id, title, target, current, unitLabel }) => ({ id, title: short(title), target, current, unitLabel }));
    case "ideias": return state.ideas.map(({ id, title, content, pinned }) => ({ id, title: short(title), content: short(content), pinned }));
    case "biblioteca": return state.library.filter(l => !l.trashed && !l.archived).map(({ id, title, type, subtitle }) => ({ id, title: short(title), type, subtitle: short(subtitle) }));
    case "espacos": return state.spaces.map(({ id, name, notes }) => ({ id, name: short(name), notes: notes?.slice(-5).map(n => short(n.text)) }));
  }
}

export function contextSummary(state: CadernoState, full: boolean, future = false) {
  const today = getTodayISO();
  const summary: Record<string, unknown> = {};
  for (const section of sections) {
    if (!full && ["ideias", "biblioteca", "espacos"].includes(section)) continue;
    let rows: unknown[] = listSection(state, section);
    if (section === "agenda") rows = (rows as { date: string }[]).filter(t => full || future ? t.date >= today : t.date === today)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (section === "metas") rows = (rows as { current: number; target: number }[]).filter(g => g.current < g.target);
    summary[section] = rows.slice(0, section === "agenda" ? 30 : section === "habitos" ? 20 : section === "metas" ? 15 : 6);
  }
  return JSON.stringify(summary).slice(0, 18000);
}
