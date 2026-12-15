import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import type { FocusSessionState, GoalItem } from "@/shared/types/domain";
import { MemoryFocusDataSource } from "../infra/MemoryFocusDataSource";
import { FocusUseCases } from "../usecase/FocusUseCases";

function makeGoal(overrides: Partial<GoalItem> = {}): GoalItem {
  return {
    id: "goal-1",
    title: "Concluir refatoração MVVM",
    description: "Migrar features para MVVM Sofisticado",
    badgeLabel: "Projeto",
    role: "work",
    current: 3,
    target: 5,
    unitLabel: "features",
    ...overrides,
  };
}

describe("FocusUseCases", () => {
  it("formata segundos corretamente em MM:SS", () => {
    const useCases = new FocusUseCases(new MemoryFocusDataSource());

    expect(useCases.formatTimerSeconds(1500)).toBe("25:00");
    expect(useCases.formatTimerSeconds(65)).toBe("01:05");
    expect(useCases.formatTimerSeconds(0)).toBe("00:00");
    expect(useCases.formatTimerSeconds(-10)).toBe("00:00");
    expect(useCases.formatTimerSeconds(Number.NaN)).toBe("00:00");
    expect(useCases.formatTimerSeconds(12.9)).toBe("00:12");
  });

  it("valida e normaliza prioridade de foco e rejeita título vazio com ValidationError", () => {
    const useCases = new FocusUseCases(new MemoryFocusDataSource());

    expect(
      useCases.validatePriority({
        title: "  Revisar arquitetura  ",
        description: "  Conferir camadas do módulo  ",
        goalId: "  goal-1 ",
      }),
    ).toEqual({
      priorityTitle: "Revisar arquitetura",
      priorityDescription: "Conferir camadas do módulo",
      goalId: "goal-1",
    });

    expect(
      useCases.validatePriority({
        title: "Bloco livre",
        description: "",
        goalId: "   ",
      }),
    ).toEqual({
      priorityTitle: "Bloco livre",
      priorityDescription: "",
      goalId: undefined,
    });

    expect(() =>
      useCases.validatePriority({
        title: "   ",
        description: "Qualquer",
      }),
    ).toThrow(ValidationError);
  });

  it("valida duração do bloco entre 1 e 180 minutos e identifica pausas", () => {
    const useCases = new FocusUseCases(new MemoryFocusDataSource());

    expect(useCases.validateDurationMinutes(25)).toBe(25);
    expect(useCases.validateDurationMinutes(50.4)).toBe(50);

    expect(() => useCases.validateDurationMinutes(0)).toThrow(ValidationError);
    expect(() => useCases.validateDurationMinutes(181)).toThrow(ValidationError);
    expect(() => useCases.validateDurationMinutes(Number.NaN)).toThrow(
      ValidationError,
    );

    expect(useCases.isBreakDuration(5)).toBe(true);
    expect(useCases.isBreakDuration(15)).toBe(true);
    expect(useCases.isBreakDuration(25)).toBe(false);
  });

  it("calcula resumo diário e métricas de meta vinculada", () => {
    const useCases = new FocusUseCases(new MemoryFocusDataSource());
    const focusState: FocusSessionState = {
      priorityTitle: "Refatorar módulo",
      priorityDescription: "Separar camadas",
      durationMinutes: 25,
      goalId: "goal-1",
      sessions: [
        {
          id: "s-1",
          date: "2026-12-15",
          minutes: 25,
          label: "Bloco manhã",
          goalId: "goal-1",
        },
        {
          id: "s-2",
          date: "2026-12-15",
          minutes: 50,
          label: "Bloco tarde",
          goalId: "goal-2",
        },
        {
          id: "s-3",
          date: "2026-12-14",
          minutes: 25,
          label: "Ontem",
          goalId: "goal-1",
        },
      ],
    };

    const summary = useCases.computeTodaySummary(focusState, "2026-12-15", [
      makeGoal(),
    ]);

    expect(summary).toEqual({
      sessionsCount: 2,
      totalMinutes: 75,
      formattedSummary: "Hoje: 2 blocos · 75 min",
      linkedGoalId: "goal-1",
      linkedGoalTitle: "Concluir refatoração MVVM",
      linkedGoalSessionsCount: 2,
      linkedGoalMinutes: 50,
    });

    const singleBlockSummary = useCases.computeTodaySummary(
      {
        ...focusState,
        sessions: [focusState.sessions![0]],
      },
      "2026-12-15",
    );
    expect(singleBlockSummary.formattedSummary).toBe("Hoje: 1 bloco · 25 min");

    expect(useCases.computeGoalFocusMetrics("goal-1", focusState)).toEqual({
      sessionsCount: 2,
      totalMinutes: 50,
      isCurrentPriority: true,
    });
  });

  it("calcula geometria do anel de progresso do cronômetro", () => {
    const useCases = new FocusUseCases(new MemoryFocusDataSource());

    const empty = useCases.computeCircleGeometry(0);
    expect(empty.showDot).toBe(false);
    expect(empty.dashOffset).toBeGreaterThan(0);

    const full = useCases.computeCircleGeometry(1);
    expect(full.showDot).toBe(true);
    expect(full.dashOffset).toBeCloseTo(0);

    const clamped = useCases.computeCircleGeometry(2);
    expect(clamped.dashOffset).toBeCloseTo(0);
  });

  it("persiste prioridade, duração e sessão no MemoryFocusDataSource", async () => {
    const dataSource = new MemoryFocusDataSource();
    const useCases = new FocusUseCases(dataSource);

    const updatedPriority = await useCases.savePriority({
      title: "  Escrever testes  ",
      description: "  Cobrir UseCases ",
      goalId: "goal-1",
    });
    expect(updatedPriority.priorityTitle).toBe("Escrever testes");
    expect(updatedPriority.goalId).toBe("goal-1");

    const updatedDuration = await useCases.saveDuration(50);
    expect(updatedDuration.durationMinutes).toBe(50);

    const recorded = await useCases.recordCompletedSession(
      25,
      " ",
      "2026-12-15",
      "goal-1",
    );
    expect(recorded).toEqual({
      id: "focus-mem-1",
      date: "2026-12-15",
      minutes: 25,
      label: "Sessão de foco",
      goalId: "goal-1",
    });

    const latest = await useCases.getFocusState();
    expect(latest.sessions).toHaveLength(1);

    await expect(
      useCases.recordCompletedSession(25, "Teste", "   "),
    ).rejects.toThrow(ValidationError);

    await expect(dataSource.updateDuration(0)).rejects.toThrow(DataSourceError);
  });
});
