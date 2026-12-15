import {
  AuthError,
  ConflictError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import type { AgendaTask } from "@/shared/types/domain";
import { MemoryGoogleCalendarDataSource } from "../infra/MemoryGoogleCalendarDataSource";
import { AgendaUseCases } from "../usecase/AgendaUseCases";

const sampleTasks: AgendaTask[] = [
  {
    id: "t1",
    title: "Reunião de produto",
    subtitle: "Sala 2",
    category: "work",
    date: "2026-12-11",
    time: "14:00",
    completed: false,
    urgent: true,
  },
  {
    id: "t2",
    title: "Daily",
    subtitle: "Equipe",
    category: "work",
    date: "2026-12-11",
    time: "09:00",
    completed: true,
  },
  {
    id: "t3",
    title: "Mercado",
    subtitle: "Pessoal",
    category: "personal",
    date: "2026-12-11",
    time: "18:30",
    completed: false,
    inProgress: true,
  },
  {
    id: "t4",
    title: "Próxima semana",
    subtitle: "Planejamento",
    category: "work",
    date: "2026-12-14",
    time: "10:00",
    completed: false,
  },
];

describe("AgendaUseCases", () => {
  it("calcula semana, mês e formatações em português corretamente", () => {
    const useCases = new AgendaUseCases(new MemoryGoogleCalendarDataSource());

    expect(useCases.getWeekStartMonday("2026-12-11")).toBe("2026-12-07");
    expect(useCases.formatWeekRange("2026-12-07")).toBe(
      "7 a 13 de dezembro de 2026",
    );
    expect(useCases.formatWeekRange("2026-12-28")).toBe(
      "28 de dezembro de 2026 a 3 de janeiro de 2027",
    );
    expect(useCases.formatFullDatePtBr("2026-12-11")).toBe(
      "Sexta-feira, 11 de dezembro",
    );
    expect(useCases.formatMonthLabelPtBr("2026-12-11")).toBe("Dezembro de 2026");
    expect(useCases.shiftMonthIso("2026-12-11", 1)).toBe("2027-01-01");

    const weekDays = useCases.getWeekDays("2026-12-07", "2026-12-11");
    expect(weekDays).toHaveLength(7);
    expect(weekDays[4]).toEqual({
      iso: "2026-12-11",
      weekdayShort: "Sex",
      dayNumber: 11,
      isToday: true,
    });

    const monthDays = useCases.getMonthDays("2026-12-11", "2026-12-11");
    expect(monthDays).toHaveLength(42);
    expect(monthDays.some((d) => d.iso === "2026-12-11" && d.isToday)).toBe(
      true,
    );
  });

  it("ordena, filtra, resume dia e monta board semanal", () => {
    const useCases = new AgendaUseCases(new MemoryGoogleCalendarDataSource());

    const dayTasks = useCases.getDayTasks(sampleTasks, "2026-12-11");
    expect(dayTasks.map((t) => t.id)).toEqual(["t2", "t1", "t3"]);

    expect(useCases.filterDayTasks(dayTasks, "work").map((t) => t.id)).toEqual([
      "t2",
      "t1",
    ]);
    expect(
      useCases.filterDayTasks(dayTasks, "personal").map((t) => t.id),
    ).toEqual(["t3"]);

    expect(useCases.computeDaySummary(dayTasks)).toEqual({
      total: 3,
      completed: 1,
      pendingTotal: 2,
      pendingWork: 1,
      pendingPersonal: 1,
    });

    const counts = useCases.computeMonthDayCounts(sampleTasks);
    expect(counts["2026-12-11"]).toEqual({ count: 3, hasUrgent: true });

    const board = useCases.computeBoard(sampleTasks, "2026-12-07");
    expect(board.tasks.map((t) => t.id)).toEqual(["t2", "t1", "t3"]);
    expect(board.totalCompleted).toBe(1);
    expect(board.completionPercentage).toBe(33);
    expect(board.columns[0].tasks.map((t) => t.id)).toEqual(["t1"]);
    expect(board.columns[1].tasks.map((t) => t.id)).toEqual(["t3"]);
    expect(board.columns[2].tasks.map((t) => t.id)).toEqual(["t2"]);

    expect(useCases.resolveBoardTransition(sampleTasks[0], 2)).toEqual({
      shouldToggleCompleted: true,
      inProgress: false,
    });
    expect(useCases.resolveBoardTransition(sampleTasks[0], 1)).toEqual({
      shouldToggleCompleted: false,
      inProgress: true,
    });
  });

  it("valida criação, edição e subtarefas com ValidationError", () => {
    const useCases = new AgendaUseCases(new MemoryGoogleCalendarDataSource());

    expect(() =>
      useCases.prepareNewTask({
        title: "   ",
        subtitle: "",
        category: "work",
        date: "2026-12-11",
        time: "10:00",
        recurrence: "none",
        urgent: false,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      useCases.prepareNewTask({
        title: "Reunião",
        subtitle: "",
        category: "work",
        date: "",
        time: "10:00",
        recurrence: "none",
        urgent: false,
      }),
    ).toThrow("Informe a data do compromisso.");

    const prepared = useCases.prepareNewTask({
      title: "  Revisar PR  ",
      subtitle: "",
      category: "personal",
      date: "2026-12-11",
      time: "10:00",
      recurrence: "weekly",
      urgent: true,
      goalId: "g1",
    });
    expect(prepared).toEqual({
      title: "Revisar PR",
      subtitle: "Pessoal",
      category: "personal",
      date: "2026-12-11",
      time: "10:00",
      recurrence: "weekly",
      urgent: true,
      goalId: "g1",
    });

    const monthlyTask: AgendaTask = {
      ...sampleTasks[0],
      recurrence: "monthly",
      monthDay: 11,
    };
    const editedSameDate = useCases.prepareEditTask(monthlyTask, {
      title: "Atualizada",
      subtitle: "Detalhe",
      date: "2026-12-11",
      time: "15:00",
      category: "work",
      recurrence: "monthly",
      urgent: false,
    });
    expect(editedSameDate.monthDay).toBe(11);

    const editedNewDate = useCases.prepareEditTask(monthlyTask, {
      title: "Atualizada",
      subtitle: "Detalhe",
      date: "2026-12-12",
      time: "15:00",
      category: "work",
      recurrence: "monthly",
      urgent: false,
    });
    expect(editedNewDate.monthDay).toBeUndefined();

    expect(() => useCases.prepareSubtaskTitle("  ")).toThrow(ValidationError);
    expect(useCases.prepareSubtaskTitle("  Etapa 1 ")).toBe("Etapa 1");
  });

  it("orquestra Google Calendar em memória detectando conflitos e criando eventos", async () => {
    const dataSource = new MemoryGoogleCalendarDataSource([
      {
        id: "g1",
        summary: "Almoço",
        start: { dateTime: "2026-12-11T12:00:00-03:00" },
        end: { dateTime: "2026-12-11T13:00:00-03:00" },
        status: "confirmed",
      },
      {
        id: "g2",
        summary: "Cancelado",
        start: { dateTime: "2026-12-11T15:00:00-03:00" },
        end: { dateTime: "2026-12-11T15:30:00-03:00" },
        status: "cancelled",
      },
    ]);
    const useCases = new AgendaUseCases(dataSource);

    await expect(useCases.authorizeGoogle("invalido")).rejects.toThrow(
      ValidationError,
    );
    await expect(
      dataSource.authorize("invalido.com"),
    ).rejects.toThrow(AuthError);

    await useCases.loadGoogleIdentity();
    const token = await useCases.authorizeGoogle(
      "client-id.apps.googleusercontent.com",
    );
    const events = await useCases.listGoogleEvents(token, "2026-12-11");
    expect(events).toHaveLength(1);
    expect(events[0].summary).toBe("Almoço");

    const conflictingTask: AgendaTask = {
      id: "tc",
      title: "Conflito",
      subtitle: "",
      category: "work",
      date: "2026-12-11",
      time: "12:30",
      completed: false,
    };

    await expect(
      useCases.sendTaskToGoogle(token, conflictingTask),
    ).rejects.toThrow(ConflictError);

    const freeTask: AgendaTask = {
      id: "tf",
      title: "Consulta",
      subtitle: "",
      category: "personal",
      date: "2026-12-11",
      time: "16:00",
      completed: false,
    };
    await useCases.sendTaskToGoogle(token, freeTask);

    const updatedEvents = await useCases.listGoogleEvents(token, "2026-12-11");
    expect(updatedEvents).toHaveLength(2);

    const importEntries = useCases.buildGoogleImportEntries(
      updatedEvents,
      [conflictingTask],
      "2026-12-11",
    );
    expect(importEntries[0].hasConflict).toBe(true);
    expect(importEntries[1].hasConflict).toBe(false);
    expect(importEntries[1].canImport).toBe(true);

    const exportEntries = useCases.buildGoogleExportEntries(
      [conflictingTask, { ...freeTask, time: "23:45" }],
      updatedEvents,
    );
    expect(exportEntries[0].unavailable).toBe(true);
    expect(exportEntries[1].unavailable).toBe(true);
  });
});
