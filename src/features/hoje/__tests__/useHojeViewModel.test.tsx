import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { DataSourceError, ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryTodayAiDataSource } from "../infra/MemoryTodayAiDataSource";
import type { ITodayUseCases } from "../usecase/ITodayUseCases";
import { TodayUseCases } from "../usecase/TodayUseCases";
import { useHojeViewModel } from "../viewmodel/useHojeViewModel";
import { useTodayPlanViewModel } from "../viewmodel/useTodayPlanViewModel";

jest.mock("@/shared/lib/date", () => ({
  ...jest.requireActual<typeof import("@/shared/lib/date")>("@/shared/lib/date"),
  getTodayISO: () => "2026-12-11",
}));

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("useHojeViewModel & useTodayPlanViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("expõe estado inicial, filtros da agenda, criação de tarefa e fechamento do dia", () => {
    const { result } = renderHook(() => useHojeViewModel(), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].overlineDate).toBe("SEXTA-FEIRA, 11 DE DEZEMBRO");
    expect(result.current[0].todayTasks).toHaveLength(3);
    expect(result.current[0].agendaCompletedCount).toBe(1);

    act(() => {
      result.current[1].setAgendaFilter("work");
    });
    expect(result.current[0].filteredAgendaTasks).toHaveLength(2);

    let created = true;
    act(() => {
      created = result.current[1].createTask({
        title: "   ",
        subtitle: "",
        category: "work",
        date: "2026-12-11",
        time: "16:00",
        recurrence: "none",
        urgent: false,
      });
    });
    expect(created).toBe(false);
    expect(result.current[0].newTaskFormError).toBe("Informe um título para a tarefa.");

    act(() => {
      created = result.current[1].createTask({
        title: "Revisar PR",
        subtitle: "Frontend",
        category: "work",
        date: "2026-12-11",
        time: "17:00",
        recurrence: "none",
        urgent: false,
      });
    });
    expect(created).toBe(true);
    expect(result.current[0].newTaskFormError).toBe("");
    expect(result.current[0].todayTasks).toHaveLength(4);

    act(() => {
      result.current[1].movePendingTasksToTomorrow();
    });
    expect(result.current[0].movedFeedback).toContain("movidas para amanhã");

    act(() => {
      result.current[1].setWeeklyMetric("foco");
      result.current[1].setMonthlyMetric("minutes");
      result.current[1].setMonthlyMonth("2026-11");
    });
    expect(result.current[0].weeklyMetric).toBe("foco");
    expect(result.current[0].monthlyMetric).toBe("minutes");
    expect(result.current[0].monthlyMonth).toBe("2026-11");
    expect(result.current[1].getWeeklyReviewPrompt()).toContain("revisão rápida");
  });

  it("permite injeção de UseCase customizado e captura DomainError", () => {
    const baseUseCases = new TodayUseCases(new MemoryTodayAiDataSource());
    const spyUseCases: ITodayUseCases = {
      ...baseUseCases,
      getGreeting: (h) => baseUseCases.getGreeting(h),
      formatOverlineDate: (d) => baseUseCases.formatOverlineDate(d),
      summarizeToday: (s, t) => baseUseCases.summarizeToday(s, t),
      filterAgendaTasks: (ts, f) => baseUseCases.filterAgendaTasks(ts, f),
      countCompletedTasks: (ts) => baseUseCases.countCompletedTasks(ts),
      getReadingQueue: (l, lim) => baseUseCases.getReadingQueue(l, lim),
      buildGoalTitleMap: (gs) => baseUseCases.buildGoalTitleMap(gs),
      getHabitsDoneCount: (hs) => baseUseCases.getHabitsDoneCount(hs),
      prepareNewTask: () => {
        throw new ValidationError("Erro simulado no UseCase.");
      },
      computeDailyWrapUp: (s, t) => baseUseCases.computeDailyWrapUp(s, t),
      formatMovedPendingFeedback: (c) => baseUseCases.formatMovedPendingFeedback(c),
      computeWeeklyReview: (s, t, m) => baseUseCases.computeWeeklyReview(s, t, m),
      buildWeeklyReviewPrompt: (m) => baseUseCases.buildWeeklyReviewPrompt(m),
      isValidMonthKey: (m) => baseUseCases.isValidMonthKey(m),
      computeMonthBucket: (s, m, t) => baseUseCases.computeMonthBucket(s, m, t),
      computeMonthlyAnalysis: (s, m, mk, t) =>
        baseUseCases.computeMonthlyAnalysis(s, m, mk, t),
      proposeNextStep: (ts, d, n) => baseUseCases.proposeNextStep(ts, d, n),
      buildWeekPlan: (ts, t, n) => baseUseCases.buildWeekPlan(ts, t, n),
      reorderWeekPlan: (p, r) => baseUseCases.reorderWeekPlan(p, r),
      findHighlightedGoal: (gs) => baseUseCases.findHighlightedGoal(gs),
      buildDayPlanPrompt: (t, c, g) => baseUseCases.buildDayPlanPrompt(t, c, g),
      buildDayPlanContext: (s, t, n) => baseUseCases.buildDayPlanContext(s, t, n),
      suggestDayPlan: (i) => baseUseCases.suggestDayPlan(i),
      prioritizeWeekPlan: (i) => baseUseCases.prioritizeWeekPlan(i),
      getDefaultPanelLayout: () => baseUseCases.getDefaultPanelLayout(),
      normalizePanelLayout: (r) => baseUseCases.normalizePanelLayout(r),
      movePanelSection: (l, idx, d) => baseUseCases.movePanelSection(l, idx, d),
      togglePanelSection: (l, id, v) => baseUseCases.togglePanelSection(l, id, v),
    };

    const { result } = renderHook(() => useHojeViewModel(spyUseCases), {
      wrapper: createWrapper(),
    });

    let ok = true;
    act(() => {
      ok = result.current[1].createTask({
        title: "Teste",
        subtitle: "",
        category: "work",
        date: "2026-12-11",
        time: "15:00",
        recurrence: "none",
        urgent: false,
      });
    });

    expect(ok).toBe(false);
    expect(result.current[0].newTaskFormError).toBe("Erro simulado no UseCase.");
  });

  it("useTodayPlanViewModel gera plano com IA, trata erros de domínio e prioriza blocos", async () => {
    const useCases = new TodayUseCases(
      new MemoryTodayAiDataSource({
        planResponse: { content: "Plano da IA em memória", local: false },
        prioritizeReply: "1",
      }),
    );

    const { result } = renderHook(() => useTodayPlanViewModel(useCases), {
      wrapper: createWrapper(),
    });

    let generated = false;
    await act(async () => {
      generated = await result.current[1].generateAiPlan("default");
    });

    expect(generated).toBe(true);
    expect(result.current[0].preview?.text).toBe("Plano da IA em memória");
    expect(result.current[0].error).toBeNull();

    const failingUseCases = new TodayUseCases(
      new MemoryTodayAiDataSource({
        shouldFail: true,
        failureMessage: "Falha controlada na IA.",
      }),
    );
    const { result: failResult } = renderHook(
      () => useTodayPlanViewModel(failingUseCases),
      { wrapper: createWrapper() },
    );

    let failedOk = true;
    await act(async () => {
      failedOk = await failResult.current[1].generateAiPlan("default");
    });

    expect(failedOk).toBe(false);
    expect(failResult.current[0].error).toBe("Falha controlada na IA.");
    expect(failResult.current[0].preview?.text).toBe("Falha controlada na IA.");

    const baseUseCases = new TodayUseCases(new MemoryTodayAiDataSource());
    const prioritizeErrorSpy: ITodayUseCases = {
      ...baseUseCases,
      getGreeting: (h) => baseUseCases.getGreeting(h),
      formatOverlineDate: (d) => baseUseCases.formatOverlineDate(d),
      summarizeToday: (s, t) => baseUseCases.summarizeToday(s, t),
      filterAgendaTasks: (ts, f) => baseUseCases.filterAgendaTasks(ts, f),
      countCompletedTasks: (ts) => baseUseCases.countCompletedTasks(ts),
      getReadingQueue: (l, lim) => baseUseCases.getReadingQueue(l, lim),
      buildGoalTitleMap: (gs) => baseUseCases.buildGoalTitleMap(gs),
      getHabitsDoneCount: (hs) => baseUseCases.getHabitsDoneCount(hs),
      prepareNewTask: (i) => baseUseCases.prepareNewTask(i),
      computeDailyWrapUp: (s, t) => baseUseCases.computeDailyWrapUp(s, t),
      formatMovedPendingFeedback: (c) => baseUseCases.formatMovedPendingFeedback(c),
      computeWeeklyReview: (s, t, m) => baseUseCases.computeWeeklyReview(s, t, m),
      buildWeeklyReviewPrompt: (m) => baseUseCases.buildWeeklyReviewPrompt(m),
      isValidMonthKey: (m) => baseUseCases.isValidMonthKey(m),
      computeMonthBucket: (s, m, t) => baseUseCases.computeMonthBucket(s, m, t),
      computeMonthlyAnalysis: (s, m, mk, t) =>
        baseUseCases.computeMonthlyAnalysis(s, m, mk, t),
      proposeNextStep: (ts, d, n) => baseUseCases.proposeNextStep(ts, d, n),
      buildWeekPlan: (ts, t, n) => baseUseCases.buildWeekPlan(ts, t, n),
      reorderWeekPlan: (p, r) => baseUseCases.reorderWeekPlan(p, r),
      findHighlightedGoal: (gs) => baseUseCases.findHighlightedGoal(gs),
      buildDayPlanPrompt: (t, c, g) => baseUseCases.buildDayPlanPrompt(t, c, g),
      buildDayPlanContext: (s, t, n) => baseUseCases.buildDayPlanContext(s, t, n),
      suggestDayPlan: (i) => baseUseCases.suggestDayPlan(i),
      prioritizeWeekPlan: async () => {
        throw new DataSourceError("Ordem inválida simulada.");
      },
      getDefaultPanelLayout: () => baseUseCases.getDefaultPanelLayout(),
      normalizePanelLayout: (r) => baseUseCases.normalizePanelLayout(r),
      movePanelSection: (l, idx, d) => baseUseCases.movePanelSection(l, idx, d),
      togglePanelSection: (l, id, v) => baseUseCases.togglePanelSection(l, id, v),
    };

    const { result: rankResult } = renderHook(
      () => useTodayPlanViewModel(prioritizeErrorSpy),
      { wrapper: createWrapper() },
    );

    await act(async () => {
      await rankResult.current[1].prioritizeWithAi("default");
    });

    expect(rankResult.current[0].notice).toBe("Ordem inválida simulada.");
  });
});
