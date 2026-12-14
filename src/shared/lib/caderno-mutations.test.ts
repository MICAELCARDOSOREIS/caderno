import { describe, expect, it } from "vitest";
import { INITIAL_CADERNO_STATE } from "./seed";
import {
  movePendingTasksToTomorrowInState,
  recordFocusSessionInState,
  toggleHabitInState,
  toggleTaskInState,
} from "./caderno-mutations";

describe("caderno-mutations", () => {
  it("atualiza meta vinculada ao concluir e reabrir tarefa", () => {
    const goal = {
      id: "goal-test",
      title: "Entregar módulo",
      description: "",
      badgeLabel: "Projeto" as const,
      role: "work" as const,
      current: 1,
      target: 3,
      unitLabel: "etapas",
    };
    const task = {
      id: "task-test",
      title: "Revisar PR",
      subtitle: "Trabalho",
      category: "work" as const,
      date: "2026-12-12",
      time: "10:00",
      completed: false,
      goalId: "goal-test",
    };

    const base = {
      ...INITIAL_CADERNO_STATE,
      goals: [goal],
      tasks: [task],
    };

    const afterDone = toggleTaskInState(base, "task-test");
    expect(afterDone.tasks[0].completed).toBe(true);
    expect(afterDone.goals[0].current).toBe(2);

    const afterUndo = toggleTaskInState(afterDone, "task-test");
    expect(afterUndo.tasks[0].completed).toBe(false);
    expect(afterUndo.goals[0].current).toBe(1);
  });

  it("atualiza meta vinculada ao marcar hábito e registrar sessão de foco", () => {
    const goal = {
      id: "goal-habit",
      title: "Constância",
      description: "",
      badgeLabel: "Foco" as const,
      role: "focus" as const,
      current: 0,
      target: 5,
      unitLabel: "vezes",
    };
    const habit = {
      id: "habit-test",
      title: "Ler 20 min",
      description: "",
      frequency: "Diário" as const,
      completedToday: false,
      goalId: "goal-habit",
    };

    const base = {
      ...INITIAL_CADERNO_STATE,
      goals: [goal],
      habits: [habit],
      focus: { ...INITIAL_CADERNO_STATE.focus, goalId: "goal-habit" },
    };

    const afterHabit = toggleHabitInState(base, "habit-test", "2026-12-12");
    expect(afterHabit.goals[0].current).toBe(1);

    const afterFocus = recordFocusSessionInState(
      afterHabit,
      25,
      "Leitura focada",
      "2026-12-12"
    );
    expect(afterFocus.goals[0].current).toBe(2);
    expect(afterFocus.focus.sessions?.[0].goalId).toBe("goal-habit");
  });

  it("move apenas tarefas pendentes de hoje para amanhã", () => {
    const base = {
      ...INITIAL_CADERNO_STATE,
      tasks: [
        {
          id: "t1",
          title: "Pendente hoje",
          subtitle: "Trabalho",
          category: "work" as const,
          date: "2026-12-12",
          time: "09:00",
          completed: false,
        },
        {
          id: "t2",
          title: "Concluída hoje",
          subtitle: "Trabalho",
          category: "work" as const,
          date: "2026-12-12",
          time: "11:00",
          completed: true,
        },
      ],
    };

    const { nextState, movedCount } = movePendingTasksToTomorrowInState(
      base,
      "2026-12-12"
    );
    expect(movedCount).toBe(1);
    expect(nextState.tasks.find((t) => t.id === "t1")?.date).toBe("2026-12-13");
    expect(nextState.tasks.find((t) => t.id === "t2")?.date).toBe("2026-12-12");
  });
});
it("preserva o dia de origem ao passar por fevereiro", () => {
  const task = {...INITIAL_CADERNO_STATE.tasks[0],date:"2028-01-31",completed:false,recurrence:"monthly" as const};
  const feb = toggleTaskInState({...INITIAL_CADERNO_STATE,tasks:[task]},task.id);
  const second = feb.tasks.find(t => t.date === "2028-02-29")!;
  expect(toggleTaskInState(feb,second.id).tasks.some(t => t.date === "2028-03-31")).toBe(true);
});
