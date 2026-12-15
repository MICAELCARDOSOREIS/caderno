import React from "react";
import { act, renderHook } from "@testing-library/react";
import { CadernoProvider } from "@/shared/lib/caderno-store";
import { ValidationError } from "@/shared/model/errors/DomainErrors";
import { MemoryGoogleCalendarDataSource } from "../infra/MemoryGoogleCalendarDataSource";
import { AgendaUseCases } from "../usecase/AgendaUseCases";
import type { IAgendaUseCases } from "../usecase/IAgendaUseCases";
import { useAgendaViewModel } from "../viewmodel/useAgendaViewModel";
import { useGoogleCalendarViewModel } from "../viewmodel/useGoogleCalendarViewModel";

jest.mock("@/shared/lib/date", () => ({
  ...jest.requireActual<typeof import("@/shared/lib/date")>("@/shared/lib/date"),
  getTodayISO: () => "2026-12-11",
}));

function createWrapper() {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <CadernoProvider>{children}</CadernoProvider>;
  };
}

describe("useAgendaViewModel", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("expõe semana padrão, resumo do dia, filtro e navegação entre períodos", () => {
    const { result } = renderHook(() => useAgendaViewModel(), {
      wrapper: createWrapper(),
    });

    expect(result.current[0].selectedDate).toBe("2026-12-11");
    expect(result.current[0].weekRangeLabel).toBe("7 a 13 de dezembro de 2026");
    expect(result.current[0].summary).toEqual({
      total: 3,
      completed: 1,
      pendingTotal: 2,
      pendingWork: 1,
      pendingPersonal: 1,
    });

    act(() => {
      result.current[1].setCategoryFilter("personal");
    });
    expect(result.current[0].filteredTasks).toHaveLength(1);
    expect(result.current[0].filteredTasks[0].title).toBe("Passar no mercado");

    act(() => {
      result.current[1].goNextPeriod();
    });
    expect(result.current[0].selectedDate).toBe("2026-12-18");
    expect(result.current[0].weekRangeLabel).toBe(
      "14 a 20 de dezembro de 2026",
    );

    act(() => {
      result.current[1].goToday();
    });
    expect(result.current[0].selectedDate).toBe("2026-12-11");

    act(() => {
      result.current[1].setViewMode("month");
    });
    expect(result.current[0].monthLabel).toBe("Dezembro de 2026");
    act(() => {
      result.current[1].jumpToMonth("2027-02");
    });
    expect(result.current[0].selectedDate).toBe("2027-02-01");
  });

  it("cria, edita, move no board, gerencia subtarefas e captura ValidationError", () => {
    const { result } = renderHook(() => useAgendaViewModel(), {
      wrapper: createWrapper(),
    });

    let createdInvalid = true;
    act(() => {
      createdInvalid = result.current[1].createTaskFromForm({
        title: "   ",
        subtitle: "",
        category: "work",
        date: "2026-12-11",
        time: "10:00",
        recurrence: "none",
        urgent: false,
      });
    });
    expect(createdInvalid).toBe(false);
    expect(result.current[0].formError).toBe(
      "Informe o título do compromisso.",
    );

    let createdValid = false;
    act(() => {
      createdValid = result.current[1].createTaskFromForm({
        title: "Estudar MVVM",
        subtitle: "Arquitetura",
        category: "work",
        date: "2026-12-11",
        time: "19:00",
        recurrence: "none",
        urgent: true,
      });
    });
    expect(createdValid).toBe(true);
    expect(result.current[0].formError).toBeNull();

    const createdTask = result.current[0].dayTasks.find(
      (t) => t.title === "Estudar MVVM",
    )!;
    expect(createdTask).toBeDefined();

    act(() => {
      result.current[1].moveBoardTask(createdTask, 1);
    });
    expect(
      result.current[0].board.columns[1].tasks.some(
        (t) => t.id === createdTask.id,
      ),
    ).toBe(true);

    act(() => {
      result.current[1].addSubtask(createdTask.id, "Ler ADR-008");
    });
    const updatedTask = result.current[0].dayTasks.find(
      (t) => t.id === createdTask.id,
    )!;
    expect(updatedTask.subtasks).toHaveLength(1);

    let edited = false;
    act(() => {
      edited = result.current[1].updateTaskFromForm(updatedTask, {
        title: "Estudar MVVM Sofisticado",
        subtitle: "Atualizado",
        date: "2026-12-11",
        time: "20:00",
        category: "personal",
        recurrence: "none",
        urgent: false,
      });
    });
    expect(edited).toBe(true);
    expect(
      result.current[0].dayTasks.find((t) => t.id === createdTask.id)?.title,
    ).toBe("Estudar MVVM Sofisticado");

    act(() => {
      result.current[1].deleteTask(createdTask.id);
    });
    expect(
      result.current[0].dayTasks.some((t) => t.id === createdTask.id),
    ).toBe(false);
  });

  it("permite injeção de fake UseCase e captura DomainError", () => {
    const baseUseCases = new AgendaUseCases(new MemoryGoogleCalendarDataSource());
    const fakeUseCases: IAgendaUseCases = {
      ...baseUseCases,
      getTodayIso: () => baseUseCases.getTodayIso(),
      parseIsoDate: (iso) => baseUseCases.parseIsoDate(iso),
      formatIsoDate: (d) => baseUseCases.formatIsoDate(d),
      addDays: (iso, days) => baseUseCases.addDays(iso, days),
      getWeekStartMonday: (iso) => baseUseCases.getWeekStartMonday(iso),
      getWeekDays: (w, t) => baseUseCases.getWeekDays(w, t),
      formatWeekRange: (w) => baseUseCases.formatWeekRange(w),
      formatFullDatePtBr: (iso) => baseUseCases.formatFullDatePtBr(iso),
      formatMonthLabelPtBr: (iso) => baseUseCases.formatMonthLabelPtBr(iso),
      getMonthDays: (s, t) => baseUseCases.getMonthDays(s, t),
      shiftMonthIso: (s, d) => baseUseCases.shiftMonthIso(s, d),
      getDayTasks: (ts, d) => baseUseCases.getDayTasks(ts, d),
      filterDayTasks: (ts, f) => baseUseCases.filterDayTasks(ts, f),
      computeDaySummary: (ts) => baseUseCases.computeDaySummary(ts),
      computeMonthDayCounts: (ts) => baseUseCases.computeMonthDayCounts(ts),
      computeBoard: (ts, w) => baseUseCases.computeBoard(ts, w),
      resolveBoardTransition: (t, c) =>
        baseUseCases.resolveBoardTransition(t, c),
      prepareNewTask: () => {
        throw new ValidationError("Erro simulado pelo fake UseCase.");
      },
      prepareEditTask: (t, i) => baseUseCases.prepareEditTask(t, i),
      prepareSubtaskTitle: (d) => baseUseCases.prepareSubtaskTitle(d),
      validateGoogleClientId: (c) => baseUseCases.validateGoogleClientId(c),
      isValidGoogleClientId: (c) => baseUseCases.isValidGoogleClientId(c),
      getTaskStartMs: (t) => baseUseCases.getTaskStartMs(t),
      hasEventOverlap: (s, e, ev) => baseUseCases.hasEventOverlap(s, e, ev),
      formatGoogleLocalTime: (dt) => baseUseCases.formatGoogleLocalTime(dt),
      buildGoogleImportEntries: (ev, ts, d) =>
        baseUseCases.buildGoogleImportEntries(ev, ts, d),
      buildGoogleExportEntries: (ts, ev) =>
        baseUseCases.buildGoogleExportEntries(ts, ev),
      loadGoogleIdentity: () => baseUseCases.loadGoogleIdentity(),
      authorizeGoogle: (c) => baseUseCases.authorizeGoogle(c),
      listGoogleEvents: (tk, d) => baseUseCases.listGoogleEvents(tk, d),
      sendTaskToGoogle: (tk, t) => baseUseCases.sendTaskToGoogle(tk, t),
    };

    const { result } = renderHook(() => useAgendaViewModel(fakeUseCases), {
      wrapper: createWrapper(),
    });

    let ok = true;
    act(() => {
      ok = result.current[1].createTaskFromForm({
        title: "Qualquer",
        subtitle: "",
        category: "work",
        date: "2026-12-11",
        time: "10:00",
        recurrence: "none",
        urgent: false,
      });
    });

    expect(ok).toBe(false);
    expect(result.current[0].formError).toBe(
      "Erro simulado pelo fake UseCase.",
    );
  });

  it("conecta e sincroniza eventos no useGoogleCalendarViewModel via MemoryGoogleCalendarDataSource", async () => {
    const dataSource = new MemoryGoogleCalendarDataSource([
      {
        id: "ev-1",
        summary: "Dentista",
        start: { dateTime: "2026-12-11T16:00:00-03:00" },
        end: { dateTime: "2026-12-11T16:30:00-03:00" },
        status: "confirmed",
      },
    ]);
    const useCases = new AgendaUseCases(dataSource);

    const { result } = renderHook(
      () => useGoogleCalendarViewModel("2026-12-11", useCases),
      { wrapper: createWrapper() },
    );

    act(() => {
      result.current[1].openModal();
      result.current[1].setClientId("demo.apps.googleusercontent.com");
    });

    expect(result.current[0].open).toBe(true);
    expect(result.current[0].isClientIdValid).toBe(true);

    await act(async () => {
      await result.current[1].prepareIdentity();
    });
    expect(result.current[0].identityReady).toBe(true);

    await act(async () => {
      await result.current[1].connect();
    });
    expect(result.current[0].isConnected).toBe(true);
    expect(result.current[0].importEntries).toHaveLength(1);
    expect(result.current[0].importEntries[0].title).toBe("Dentista");

    act(() => {
      result.current[1].importEvent(result.current[0].importEntries[0]);
    });
    expect(result.current[0].importEntries[0].hasConflict).toBe(true);
  });
});
