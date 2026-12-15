import type { IHttpClient } from "@/shared/infra/http/httpClient";
import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { AgendaTask, GoalItem, HabitItem, LibraryItem } from "@/shared/types/domain";
import { HttpTodayAiDataSource } from "../infra/HttpTodayAiDataSource";
import { MemoryTodayAiDataSource } from "../infra/MemoryTodayAiDataSource";
import type { TodaySourceState } from "../model/todayTypes";
import { TodayUseCases } from "../usecase/TodayUseCases";

function makeTask(overrides: Partial<AgendaTask> = {}): AgendaTask {
  return {
    id: "t-1",
    title: "Revisar arquitetura",
    subtitle: "Projeto",
    category: "work",
    date: "2026-12-11",
    time: "09:00",
    completed: false,
    ...overrides,
  };
}

function makeState(overrides: Partial<TodaySourceState> = {}): TodaySourceState {
  const tasks: AgendaTask[] = [
    makeTask({ id: "t-1", title: "Em atraso urgente", date: "2026-12-10", time: "08:00", urgent: true }),
    makeTask({ id: "t-2", title: "Hoje pendente", date: "2026-12-11", time: "10:00", category: "personal", goalId: "g-1" }),
    makeTask({ id: "t-3", title: "Hoje concluída", date: "2026-12-11", time: "14:00", completed: true }),
  ];
  const habits: HabitItem[] = [
    {
      id: "h-1",
      title: "Meditar",
      description: "10 min",
      frequency: "Diário",
      completedToday: true,
      dates: ["2026-12-10", "2026-12-11"],
      goalId: "g-1",
    },
    {
      id: "h-2",
      title: "Ler",
      description: "20 min",
      frequency: "Diário",
      completedToday: false,
      dates: [],
    },
  ];
  const goals: GoalItem[] = [
    {
      id: "g-1",
      title: "Ler 10 livros",
      description: "Meta anual",
      badgeLabel: "Leitura",
      role: "personal",
      current: 8,
      target: 10,
      unitLabel: "livros",
    },
    {
      id: "g-2",
      title: "Meta concluída",
      description: "",
      badgeLabel: "Projeto",
      role: "work",
      current: 5,
      target: 5,
      unitLabel: "etapas",
    },
  ];
  const library: LibraryItem[] = [
    {
      id: "lib-1",
      type: "Livro",
      title: "Clean Architecture",
      subtitle: "Robert C. Martin",
      addedLabel: "10 dez",
      reading: "Lendo",
    },
    {
      id: "lib-2",
      type: "Livro",
      title: "Arquivado",
      subtitle: "",
      addedLabel: "10 dez",
      reading: "Quero ler",
      archived: true,
    },
  ];

  return {
    tasks,
    habits,
    goals,
    library,
    focus: {
      priorityTitle: "Foco principal",
      priorityDescription: "Descrição",
      durationMinutes: 25,
      sessions: [
        { id: "fs-1", date: "2026-12-11", minutes: 25, label: "Bloco 1" },
        { id: "fs-2", date: "2026-12-09", minutes: 30, label: "Bloco 2" },
      ],
    },
    ...overrides,
  };
}

describe("TodayUseCases", () => {
  it("calcula saudação, data formatada e resumo do dia", () => {
    const useCases = new TodayUseCases(new MemoryTodayAiDataSource());
    const state = makeState();

    expect(useCases.getGreeting(9)).toBe("Bom dia");
    expect(useCases.getGreeting(15)).toBe("Boa tarde");
    expect(useCases.getGreeting(20)).toBe("Boa noite");
    expect(useCases.formatOverlineDate("2026-12-11")).toBe("SEXTA-FEIRA, 11 DE DEZEMBRO");

    const summary = useCases.summarizeToday(state, "2026-12-11");
    expect(summary.todayTasks).toHaveLength(2);
    expect(summary.pendingTodayCount).toBe(1);
    expect(summary.readingQueue.map((item) => item.id)).toEqual(["lib-1"]);
    expect(summary.goalTitleById).toEqual({
      "g-1": "Ler 10 livros",
      "g-2": "Meta concluída",
    });

    expect(useCases.filterAgendaTasks(summary.todayTasks, "work")).toHaveLength(1);
    expect(useCases.filterAgendaTasks(summary.todayTasks, "personal")).toHaveLength(1);
    expect(useCases.countCompletedTasks(summary.todayTasks)).toBe(1);
    expect(useCases.getHabitsDoneCount(state.habits)).toBe(1);
  });

  it("valida e normaliza criação rápida de tarefa com ValidationError", () => {
    const useCases = new TodayUseCases(new MemoryTodayAiDataSource());

    expect(() =>
      useCases.prepareNewTask({
        title: "   ",
        subtitle: "",
        category: "work",
        date: "2026-12-11",
        time: "16:00",
        recurrence: "none",
        urgent: false,
      }),
    ).toThrow(ValidationError);

    expect(
      useCases.prepareNewTask({
        title: "  Enviar proposta  ",
        subtitle: "   ",
        category: "personal",
        date: "2026-12-11",
        time: "",
        recurrence: "weekly",
        urgent: true,
        goalId: "g-1",
        spaceId: "",
      }),
    ).toEqual({
      title: "Enviar proposta",
      subtitle: "Pessoal",
      category: "personal",
      date: "2026-12-11",
      time: "09:00",
      recurrence: "weekly",
      urgent: true,
      goalId: "g-1",
    });
  });

  it("calcula fechamento diário, revisão semanal e análise mensal", () => {
    const useCases = new TodayUseCases(new MemoryTodayAiDataSource());
    const state = makeState();

    expect(useCases.computeDailyWrapUp(state, "2026-12-11")).toEqual({
      totalTasks: 2,
      completedTasks: 1,
      pendingTasks: 1,
      habitsDone: 1,
      totalHabits: 2,
      focusMinutes: 25,
    });
    expect(useCases.formatMovedPendingFeedback(0)).toBe("");
    expect(useCases.formatMovedPendingFeedback(1)).toBe(
      "1 tarefa pendente movida para amanhã.",
    );
    expect(useCases.formatMovedPendingFeedback(3)).toBe(
      "3 tarefas pendentes movidas para amanhã.",
    );

    const weekly = useCases.computeWeeklyReview(state, "2026-12-11", "foco");
    expect(weekly.metrics).toEqual({
      completedTasks: 1,
      totalTasks: 3,
      habitChecks: 2,
      focusBlocks: 2,
      focusMinutes: 55,
      completedGoals: 1,
      totalGoals: 2,
    });
    expect(weekly.days).toHaveLength(7);
    expect(weekly.maxDayValue).toBe(30);
    expect(useCases.buildWeeklyReviewPrompt(weekly.metrics)).toContain("55 min");

    expect(useCases.isValidMonthKey("2026-12")).toBe(true);
    expect(useCases.isValidMonthKey("2026-1")).toBe(false);

    const monthly = useCases.computeMonthlyAnalysis(state, "2026-12", "done", "2026-12-11");
    expect(monthly.months).toHaveLength(6);
    expect(monthly.current).toEqual({
      date: "2026-12",
      done: 1,
      total: 3,
      minutes: 55,
      checks: 2,
    });
    expect(monthly.completionPercent).toBe(33);
    expect(monthly.diff).toBe(1);
  });

  it("orquestra sugestão de plano e priorização com IA via MemoryTodayAiDataSource", async () => {
    const dataSource = new MemoryTodayAiDataSource({
      planResponse: { content: "Plano gerado", local: false },
      prioritizeReply: "2, 1",
    });
    const useCases = new TodayUseCases(dataSource);
    const state = makeState();

    const context = useCases.buildDayPlanContext(state, "2026-12-11", "09:30");
    expect(context.highlightedGoal?.id).toBe("g-1");
    expect(context.prompt).toContain("Em atraso urgente");
    expect(context.prompt).toContain("Ler 10 livros");

    const plan = await useCases.suggestDayPlan({
      task: context.proposed.task,
      overdueCount: context.proposed.count,
      goal: context.highlightedGoal,
    });
    expect(plan.text).toBe("Plano gerado");

    const blocks = useCases.buildWeekPlan(
      [
        makeTask({ id: "a", title: "A", date: "2026-12-10", time: "08:00" }),
        makeTask({ id: "b", title: "B", date: "2026-12-10", time: "09:00" }),
      ],
      "2026-12-11",
      "10:00",
    );
    const reordered = await useCases.prioritizeWeekPlan({ blocks });
    expect(reordered.map((b) => b.task.id)).toEqual(["b", "a"]);
  });

  it("trata modo local, limites de blocos e respostas inválidas de IA com DomainError", async () => {
    const localUseCases = new TodayUseCases(
      new MemoryTodayAiDataSource({
        planResponse: { content: "", local: true },
        prioritizeReply: "invalido",
      }),
    );

    const localResult = await localUseCases.suggestDayPlan({
      task: makeTask(),
      overdueCount: 1,
    });
    expect(localResult.text).toContain("Configure um provedor de IA em Configurações");

    await expect(
      localUseCases.suggestDayPlan({ overdueCount: 0 }),
    ).rejects.toThrow(ValidationError);

    await expect(
      localUseCases.prioritizeWeekPlan({
        blocks: [{ task: makeTask(), date: "2026-12-11", time: "10:00" }],
      }),
    ).rejects.toThrow(ValidationError);

    await expect(
      localUseCases.prioritizeWeekPlan({
        blocks: [
          { task: makeTask({ id: "1" }), date: "2026-12-11", time: "10:00" },
          { task: makeTask({ id: "2" }), date: "2026-12-11", time: "10:30" },
        ],
      }),
    ).rejects.toThrow(DataSourceError);
  });

  it("HttpTodayAiDataSource usa IHttpClient e traduz erros para DataSourceError", async () => {
    const mockClient: IHttpClient = {
      request: jest.fn(),
      get: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
      post: jest
        .fn()
        .mockResolvedValueOnce({ content: "Sugestão HTTP", local: false })
        .mockResolvedValueOnce({ content: "2, 1" })
        .mockRejectedValueOnce(new Error("boom")),
    };

    const httpDs = new HttpTodayAiDataSource(mockClient);
    const plan = await httpDs.suggestDayPlan({ prompt: "Planeje meu dia", model: "custom:1" });
    expect(plan).toEqual({ content: "Sugestão HTTP", local: false });

    const order = await httpDs.prioritizeSchedule({
      blocks: [
        { task: makeTask({ id: "1" }), date: "2026-12-11", time: "10:00" },
        { task: makeTask({ id: "2" }), date: "2026-12-11", time: "10:30" },
      ],
      model: "custom:1",
    });
    expect(order).toBe("2, 1");

    await expect(httpDs.suggestDayPlan({ prompt: "Falha" })).rejects.toThrow(
      DataSourceError,
    );
  });

  it("normaliza, move e alterna visibilidade das seções do painel", () => {
    const useCases = new TodayUseCases(new MemoryTodayAiDataSource());
    const defaults = useCases.getDefaultPanelLayout();
    expect(defaults).toEqual({ order: [0, 1, 2, 3, 4, 5], hidden: [] });

    expect(useCases.normalizePanelLayout({ order: [4, 3, 2, 1, 0], hidden: [2] })).toEqual({
      order: [4, 3, 2, 1, 0, 5],
      hidden: [2],
    });
    expect(useCases.normalizePanelLayout({ order: [99], hidden: [] })).toEqual(defaults);

    const moved = useCases.movePanelSection(defaults, 1, -1);
    expect(moved.order).toEqual([1, 0, 2, 3, 4, 5]);

    const hiddenOne = useCases.togglePanelSection(defaults, 2, false);
    expect(hiddenOne.hidden).toEqual([2]);
    const restored = useCases.togglePanelSection(hiddenOne, 2, true);
    expect(restored.hidden).toEqual([]);
  });
});
