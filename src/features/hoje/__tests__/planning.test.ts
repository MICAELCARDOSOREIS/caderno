import { expect, it } from "vitest";
import { propose } from "../planning";

const task = { id: "a", title: "Revisar", date: "2026-12-11", time: "08:00", category: "work" as const, subtitle: "", completed: false };
it("prioriza uma pendência urgente e reserva distância de horários ocupados", () => {
  const tasks = [task, { ...task, id: "b", urgent: true }, { ...task, id: "c", date: "2026-12-12", time: "10:15" }];
  const plan = propose(tasks, "2026-12-12", "09:50");
  expect(plan).toMatchObject({ task: { id: "b" }, count: 2, slot: "11:00" });
  expect(tasks[1].date).toBe("2026-12-11");
});
it("ignora concluídas e não sugere mover uma tarefa para o passado", () => {
  expect(propose([{ ...task, completed: true }], task.date, "09:00").task).toBeUndefined();
  expect(propose([task], task.date, "22:00").slot).toBe("");
});
