import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { AgendaTask, GoalItem, HabitItem } from "@/shared/types/domain";
import { MemoryGoalsDataSource } from "../infra/MemoryGoalsDataSource";
import { GoalsUseCases } from "../usecase/GoalsUseCases";

function makeGoal(overrides: Partial<GoalItem> = {}): GoalItem {
  return {
    id: "g-1",
    title: "Lançar módulo de metas",
    description: "Refatoração MVVM",
    badgeLabel: "Projeto",
    role: "work",
    current: 2,
    target: 4,
    unitLabel: "etapas",
    ...overrides,
  };
}

describe("GoalsUseCases", () => {
  it("calcula percentual e conclusão corretamente", () => {
    const useCases = new GoalsUseCases(new MemoryGoalsDataSource());

    expect(useCases.getPercentage({ current: 2, target: 4 })).toBe(50);
    expect(useCases.getPercentage({ current: 6, target: 4 })).toBe(100);
    expect(useCases.getPercentage({ current: 1, target: 0 })).toBe(0);

    expect(useCases.isCompleted({ current: 3, target: 4 })).toBe(false);
    expect(useCases.isCompleted({ current: 4, target: 4 })).toBe(true);
  });

  it("prepara criação de meta válida normalizando espaços e categoria", () => {
    const useCases = new GoalsUseCases(new MemoryGoalsDataSource());

    const payload = useCases.prepareCreateGoal({
      title: "  Ler livros técnicos  ",
      description: "  Capítulo por dia ",
      categoryIndex: 2,
      target: "6",
      unitLabel: "",
      spaceId: "space-1",
    });

    expect(payload).toEqual({
      title: "Ler livros técnicos",
      description: "Capítulo por dia",
      badgeLabel: "Leitura",
      role: "personal",
      current: 0,
      target: 6,
      unitLabel: "livros",
      spaceId: "space-1",
    });
  });

  it("rejeita criação e edição com título vazio ou total inválido usando ValidationError", () => {
    const useCases = new GoalsUseCases(new MemoryGoalsDataSource());

    expect(() =>
      useCases.prepareCreateGoal({
        title: "   ",
        description: "",
        categoryIndex: 0,
        target: "4",
        unitLabel: "etapas",
      }),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareCreateGoal({
        title: "Meta válida",
        description: "",
        categoryIndex: 0,
        target: "0",
        unitLabel: "etapas",
      }),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareCreateGoal({
        title: "Meta válida",
        description: "",
        categoryIndex: 0,
        target: "99",
        unitLabel: "etapas",
      }),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareUpdateGoal(
        {
          title: " ",
          description: "",
          target: "3",
          unitLabel: "etapas",
        },
        "etapas",
      ),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareUpdateGoal(
        {
          title: "Meta editada",
          description: "",
          target: "-2",
          unitLabel: "etapas",
        },
        "etapas",
      ),
    ).toThrow(ValidationError);
  });

  it("calcula vínculos com tarefas, hábitos e foco e gera resumo agrupado", () => {
    const useCases = new GoalsUseCases(new MemoryGoalsDataSource());
    const goal1 = makeGoal({ id: "g-1", title: "Meta A", current: 3, target: 4, spaceId: "s-1" });
    const goal2 = makeGoal({ id: "g-2", title: "Meta B", current: 5, target: 5, spaceId: "s-2" });

    const tasks: AgendaTask[] = [
      {
        id: "t-1",
        title: "Tarefa 1",
        subtitle: "",
        category: "work",
        date: "2026-12-15",
        time: "09:00",
        completed: true,
        goalId: "g-1",
      },
      {
        id: "t-2",
        title: "Tarefa 2",
        subtitle: "",
        category: "work",
        date: "2026-12-15",
        time: "10:00",
        completed: false,
        goalId: "g-1",
      },
    ];

    const habits: HabitItem[] = [
      {
        id: "h-1",
        title: "Revisão diária",
        description: "",
        frequency: "Diário",
        completedToday: false,
        goalId: "g-1",
      },
    ];

    const grouped = useCases.groupGoals(
      {
        goals: [goal1, goal2],
        tasks,
        habits,
        focus: {
          priorityTitle: "Foco",
          priorityDescription: "",
          durationMinutes: 25,
          goalId: "g-1",
          sessions: [
            {
              id: "fs-1",
              date: "2026-12-15",
              minutes: 25,
              label: "Bloco 1",
              goalId: "g-1",
            },
          ],
        },
      },
      { status: "in_progress", spaceId: "s-1" },
    );

    expect(grouped.inProgress).toHaveLength(1);
    expect(grouped.completed).toHaveLength(1);
    expect(grouped.filtered).toEqual([goal1]);
    expect(grouped.summary).toEqual({
      total: 2,
      inProgressCount: 1,
      completedCount: 1,
      completionRatio: 50,
      topGoal: goal1,
      topGoalPercentage: 75,
    });
    expect(grouped.linkedMetricsByGoalId["g-1"]).toEqual({
      tasksCount: 2,
      completedTasksCount: 1,
      habitsCount: 1,
      focusSessionsCount: 1,
      focusMinutesTotal: 25,
      isFocusPriority: true,
      totalLinks: 5,
    });
  });

  it("gera prompt para IA apenas quando há metas em andamento", () => {
    const useCases = new GoalsUseCases(new MemoryGoalsDataSource());

    expect(useCases.buildAiCoachingPrompt([])).toBeNull();
    const prompt = useCases.buildAiCoachingPrompt([makeGoal()]);
    expect(prompt).toContain("Lançar módulo de metas (2/4 etapas)");
  });

  it("executa ciclo completo no MemoryGoalsDataSource e traduz erro de registro ausente", async () => {
    const dataSource = new MemoryGoalsDataSource();
    const useCases = new GoalsUseCases(dataSource);

    const created = await useCases.createGoal({
      title: "Escrever testes",
      description: "Cobrir casos de uso",
      categoryIndex: 0,
      target: "2",
      unitLabel: "suítes",
    });

    expect(created.id).toBe("goal-mem-1");
    expect(await useCases.listGoals()).toHaveLength(1);

    const incremented = await useCases.incrementGoal(created.id);
    expect(incremented.current).toBe(1);

    const updated = await useCases.updateGoal(
      created.id,
      {
        title: "Escrever testes completos",
        description: "Cobrir sucesso e falha",
        target: "3",
        unitLabel: "suítes",
      },
      "etapas",
    );
    expect(updated.title).toBe("Escrever testes completos");
    expect(updated.target).toBe(3);

    await useCases.deleteGoal(created.id);
    expect(await useCases.listGoals()).toHaveLength(0);

    await expect(useCases.incrementGoal("inexistente")).rejects.toThrow(
      DataSourceError,
    );
  });
});
