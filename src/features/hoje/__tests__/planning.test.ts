import { expect, it } from "vitest";
import { propose, reorderPlan, weekPlan } from "../planning";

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
it("encaixa atrasos sem sobrepor horários e mantém o original", () => {
  const list = [task,{...task,id:"b",urgent:true},{...task,id:"c",date:"2026-12-12",time:"08:15"}];
  const plan = weekPlan(list,"2026-12-11","21:15");
  expect(plan.map(p => [p.task.id,p.date,p.time])).toEqual([["b","2026-12-12","09:00"],["a","2026-12-12","09:30"]]);
  expect(list[0].time).toBe("08:00");
});

it("aceita apenas uma permutação completa nos horários disponíveis", () => {
  const blocks = weekPlan([task,{...task,id:"b"}],task.date,"10:00");
  expect(reorderPlan(blocks,"2, 1")?.map(b=>[b.task.id,b.time])).toEqual([["b","10:30"],["a","11:00"]]);
  for (const invalid of ["1,1","2","1,3","1,2,3","agende 1,2"]) expect(reorderPlan(blocks,invalid)).toBeUndefined();
});
