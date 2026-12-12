import { z } from "zod";
import type { CadernoState } from "../types/domain";
import { getShortDateLabel, getTodayISO } from "./date";

const title = z.string().trim().min(1).max(150);
const description = z.string().trim().max(1500).optional();
const date = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const category = z.enum(["work", "personal"]).optional();
const target = z.string().trim().min(1).max(200).describe("ID ou título exato e único do item existente");
const count = z.number().int().min(1).max(1000000);

export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("task"), title, date, time, category, description }),
  z.strictObject({ type: z.literal("reschedule"), target, date, time }),
  z.strictObject({ type: z.literal("complete"), target, done: z.boolean() }),
  z.strictObject({ type: z.literal("focus"), title, description }),
  z.strictObject({ type: z.literal("habit"), title, description, weekly: z.boolean().optional() }),
  z.strictObject({ type: z.literal("check"), target, done: z.boolean(), date }),
  z.strictObject({ type: z.literal("idea"), title, description, category }),
  z.strictObject({ type: z.literal("pin"), target, pinned: z.boolean() }),
  z.strictObject({ type: z.literal("goal"), title, description, total: count, unit: title }),
  z.strictObject({ type: z.literal("advance"), target, amount: count }),
  z.strictObject({ type: z.literal("material"), title, description,
    kind: z.enum(["Livro", "Documento", "Link"]), url: z.url({ protocol: /^https?$/ }).max(1000).optional() })
    .refine(a => a.kind !== "Link" || !!a.url),
  z.strictObject({ type: z.literal("space"), title, icon: z.enum(["projetos", "ideias", "metas", "leitura"]).optional() }),
  z.strictObject({ type: z.literal("note"), target, text: z.string().trim().min(1).max(1500) }),
]);
export const planSchema = z.array(actionSchema).min(1).max(8);
export type Action = z.infer<typeof actionSchema>;
export type Proposal = { action: Action; status?: "applied" | "dismissed"; error?: string };

export type ActionRole = "focus" | "work" | "personal" | "habit";

export interface ActionMeta {
  role: ActionRole;
  label: string;
  title: string;
  detail: string;
  route: string;
  routeLabel: string;
  color: string;
  bg: string;
}

const ROLE_COLORS: Record<ActionRole, { color: string; bg: string }> = {
  focus: { color: "var(--role-focus)", bg: "#241B14" },
  work: { color: "var(--role-work)", bg: "#162033" },
  personal: { color: "var(--role-personal)", bg: "#201A2E" },
  habit: { color: "var(--role-habit)", bg: "#15232B" },
};

export function getActionMeta(a: Action): ActionMeta {
  const when = "date" in a ? a.date.split("-").reverse().join("/") : "";
  const desc = "description" in a && a.description ? a.description : "";
  const pick = (role: ActionRole, label: string, titleText: string, detail: string, route: string, routeLabel: string): ActionMeta => ({
    role,
    label,
    title: titleText,
    detail,
    route,
    routeLabel,
    ...ROLE_COLORS[role],
  });

  switch (a.type) {
    case "task": {
      const role: ActionRole = a.category === "personal" ? "personal" : "work";
      return pick(role, a.category === "personal" ? "Tarefa · Pessoal" : "Tarefa · Trabalho", a.title, [ `${when} às ${a.time}`, desc ].filter(Boolean).join(" · "), "/agenda", "Agenda");
    }
    case "reschedule":
      return pick("work", "Reagendar tarefa", a.target, `Novo horário: ${when} às ${a.time}`, "/agenda", "Agenda");
    case "complete":
      return pick("work", a.done ? "Concluir tarefa" : "Reabrir tarefa", a.target, a.done ? "Marcar como concluída" : "Voltar para pendente", "/agenda", "Agenda");
    case "focus":
      return pick("focus", "Foco do Dia", a.title, desc || "Definir como prioridade principal", "/foco", "Foco do Dia");
    case "habit":
      return pick("habit", a.weekly ? "Hábito semanal" : "Hábito diário", a.title, desc || "Acompanhar constância", "/habitos", "Hábitos");
    case "check":
      return pick("habit", a.done ? "Check-in de hábito" : "Desmarcar hábito", a.target, `${when}`, "/habitos", "Hábitos");
    case "idea": {
      const role: ActionRole = a.category === "work" ? "work" : "personal";
      return pick(role, a.category === "work" ? "Ideia · Trabalho" : "Ideia · Pessoal", a.title, desc || "Salvar em Ideias", "/ideias", "Ideias");
    }
    case "pin":
      return pick("personal", a.pinned ? "Fixar ideia" : "Desafixar ideia", a.target, a.pinned ? "Destacar no topo" : "Remover destaque", "/ideias", "Ideias");
    case "goal":
      return pick("work", "Nova meta", a.title, [`Meta: ${a.total} ${a.unit}`, desc].filter(Boolean).join(" · "), "/metas", "Metas");
    case "advance":
      return pick("work", "Avançar meta", a.target, `Adicionar +${a.amount}`, "/metas", "Metas");
    case "material": {
      const role: ActionRole = a.kind === "Livro" ? "personal" : "work";
      return pick(role, `Biblioteca · ${a.kind}`, a.title, [desc, a.url].filter(Boolean).join(" · ") || "Salvar material", "/biblioteca", "Biblioteca");
    }
    case "space": {
      const icon = a.icon ?? "projetos";
      const role: ActionRole = icon === "ideias" || icon === "leitura" ? "personal" : "work";
      return pick(role, "Novo espaço", a.title, `Ícone: ${icon}`, "/hoje", "Espaços");
    }
    case "note":
      return pick("work", `Nota em ${a.target}`, a.text, "Adicionar anotação ao espaço", "/hoje", "Espaços");
  }
}

export function describeAction(a: Action) {
  const detail = "description" in a && a.description ? " · " + a.description : "";
  const when = "date" in a ? a.date.split("-").reverse().join("/") : "";
  switch (a.type) {
    case "task": return `Agendar · ${when} às ${a.time} · ${a.category === "personal" ? "Pessoal" : "Trabalho"} · ${a.title}${detail}`;
    case "reschedule": return `Remarcar · ${a.target} → ${when} às ${a.time}`;
    case "complete": return (a.done ? "Concluir tarefa · " : "Reabrir tarefa · ") + a.target;
    case "focus": return "Substituir prioridade de foco · " + a.title + detail;
    case "habit": return `Criar hábito ${a.weekly ? "semanal" : "diário"} · ${a.title}${detail}`;
    case "check": return `${a.done ? "Marcar" : "Desmarcar"} hábito · ${a.target} · ${when}`;
    case "idea": return `Salvar ideia · ${a.category === "work" ? "Trabalho" : "Pessoal"} · ${a.title}${detail}`;
    case "pin": return (a.pinned ? "Fixar ideia · " : "Desafixar ideia · ") + a.target;
    case "goal": return `Criar meta · ${a.title} · ${a.total} ${a.unit}${detail}`;
    case "advance": return `Avançar meta · ${a.target} · +${a.amount}`;
    case "material": return `Salvar na Biblioteca · ${a.kind} · ${a.title}${detail}${a.url ? " · " + a.url : ""}`;
    case "space": return "Criar espaço · " + a.title + " · " + (a.icon ?? "projetos");
    case "note": return `Anotar em ${a.target} · ${a.text}`;
  }
}

function find<T extends { id: string; title?: string; name?: string }>(items: T[], key: string) {
  const matches = items.filter(item => item.id === key ||
    (item.title ?? item.name)?.trim().toLocaleLowerCase("pt-BR") === key.toLocaleLowerCase("pt-BR"));
  if (matches.length !== 1) throw new Error(matches.length ? "Há vários itens com esse nome. Use o ID." : "Item não encontrado. Confira o nome ou ID.");
  return matches[0];
}

// A cópia permite rejeitar a operação inteira sem modificar o estado anterior.
export function applyAction(state: CadernoState, action: Action, id: string): CadernoState {
  const a = actionSchema.parse(action);
  const next = { ...state };
  const text = "description" in a ? a.description ?? "" : "";
  if (a.type === "task" || a.type === "reschedule") {
    const current = a.type === "reschedule" ? find(state.tasks, a.target) : null;
    if (state.tasks.some(t => t.id !== current?.id && t.date === a.date && t.time === a.time)) {
      throw new Error("Esse horário já está ocupado. Escolha outro horário.");
    }
  }
  switch (a.type) {
    case "task":
      next.tasks = [...state.tasks, { id, title: a.title, subtitle: text, category: a.category ?? "work", date: a.date, time: a.time, completed: false }];
      break;
    case "complete":
    case "reschedule": {
      const task = find(state.tasks, a.target);
      const patch = a.type === "complete" ? { completed: a.done } : { date: a.date, time: a.time };
      next.tasks = state.tasks.map(t => t === task ? { ...t, ...patch } : t);
      break;
    }
    case "focus":
      next.focus = { ...state.focus, priorityTitle: a.title, priorityDescription: text };
      break;
    case "habit":
      next.habits = [...state.habits, { id, title: a.title, description: text, frequency: a.weekly ? "Semanal" : "Diário", completedToday: false, dates: [] }];
      break;
    case "check": {
      if (a.date !== getTodayISO()) throw new Error("A marcação de hábitos só vale para hoje.");
      const habit = find(state.habits, a.target);
      const dates = new Set(habit.dates ?? []);
      if (a.done) dates.add(a.date);
      else dates.delete(a.date);
      next.habits = state.habits.map(h => h === habit ? { ...h, completedToday: a.done, dates: [...dates] } : h);
      break;
    }
    case "idea":
      next.ideas = [{ id, title: a.title, content: text, category: a.category ?? "personal", pinned: false, draft: false, dateLabel: getShortDateLabel() }, ...state.ideas];
      break;
    case "pin": {
      const idea = find(state.ideas, a.target);
      next.ideas = state.ideas.map(i => i === idea ? { ...i, pinned: a.pinned } : i);
      break;
    }
    case "goal":
      next.goals = [...state.goals, { id, title: a.title, description: text, badgeLabel: "Projeto", role: "work", current: 0, target: a.total, unitLabel: a.unit }];
      break;
    case "advance": {
      const goal = find(state.goals, a.target);
      if (goal.current + a.amount > goal.target) throw new Error("O avanço ultrapassa a meta.");
      next.goals = state.goals.map(g => g === goal ? { ...g, current: g.current + a.amount } : g);
      break;
    }
    case "material": {
      const shortSubtitle =
        text.length > 90 ? `${text.slice(0, 90).trimEnd()}…` : text;
      next.library = [
        {
          id,
          title: a.title,
          subtitle: shortSubtitle,
          type: a.kind,
          addedLabel: getShortDateLabel(),
          url: a.url,
          ...(text ? { content: text } : {}),
        },
        ...state.library,
      ];
      break;
    }
    case "space":
      next.spaces = [...state.spaces, { id, name: a.title, slug: "espaco-" + id, icon: a.icon ?? "projetos", notes: [] }];
      break;
    case "note": {
      const space = find(state.spaces, a.target);
      next.spaces = state.spaces.map(s => s === space ? { ...s, notes: [...(s.notes ?? []), { id, text: a.text, completed: false }] } : s);
      break;
    }
  }
  return next;
}
