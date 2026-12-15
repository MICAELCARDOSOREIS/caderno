import { getTodayISO } from "@/shared/lib/date";
import {
  ConflictError,
  ValidationError,
} from "@/shared/model/errors/DomainErrors";
import type { AgendaTask } from "@/shared/types/domain";
import type {
  BoardColumn,
  BoardColumnIndex,
  BoardSummary,
  CategoryFilter,
  DaySummary,
  EditTaskFormInput,
  GoogleCalendarEvent,
  GoogleCalendarExportEntry,
  GoogleCalendarImportEntry,
  MonthDayCell,
  MonthDaySummary,
  NewTaskFormInput,
  WeekDayInfo,
} from "../model/AgendaTypes";
import type { IGoogleCalendarDataSource } from "../model/IGoogleCalendarDataSource";
import type { IAgendaUseCases } from "./IAgendaUseCases";

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

const WEEKDAY_FULL = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

const BOARD_COLUMN_LABELS: readonly string[] = [
  "A fazer",
  "Em andamento",
  "Concluída",
];

export const GOOGLE_CALENDAR_TIME_ZONE = "America/Sao_Paulo";
export const GOOGLE_EVENT_DURATION_MS = 30 * 60_000;

/**
 * Casos de uso da feature Agenda: regras puras de calendário, tarefas,
 * quadro semanal e orquestração da sincronização com Google Calendar.
 */
export class AgendaUseCases implements IAgendaUseCases {
  constructor(
    private readonly googleCalendarDataSource: IGoogleCalendarDataSource,
  ) {}

  getTodayIso(): string {
    return getTodayISO();
  }

  parseIsoDate(iso: string): Date {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  formatIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  addDays(iso: string, days: number): string {
    const date = this.parseIsoDate(iso);
    date.setDate(date.getDate() + days);
    return this.formatIsoDate(date);
  }

  getWeekStartMonday(iso: string): string {
    const date = this.parseIsoDate(iso);
    const dayOfWeek = date.getDay(); // 0 (Dom) .. 6 (Sáb)
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    date.setDate(date.getDate() + diffToMonday);
    return this.formatIsoDate(date);
  }

  getWeekDays(
    weekStartIso: string,
    todayIso = this.getTodayIso(),
  ): WeekDayInfo[] {
    return Array.from({ length: 7 }, (_, index) => {
      const iso = this.addDays(weekStartIso, index);
      const date = this.parseIsoDate(iso);
      return {
        iso,
        weekdayShort: WEEKDAY_SHORT[date.getDay()],
        dayNumber: date.getDate(),
        isToday: iso === todayIso,
      };
    });
  }

  formatWeekRange(weekStartIso: string): string {
    const start = this.parseIsoDate(weekStartIso);
    const end = this.parseIsoDate(this.addDays(weekStartIso, 6));

    const startDay = start.getDate();
    const endDay = end.getDate();
    const startMonth = MONTH_NAMES[start.getMonth()];
    const endMonth = MONTH_NAMES[end.getMonth()];
    const startYear = start.getFullYear();
    const endYear = end.getFullYear();

    if (startYear !== endYear) {
      return `${startDay} de ${startMonth} de ${startYear} a ${endDay} de ${endMonth} de ${endYear}`;
    }

    if (start.getMonth() !== end.getMonth()) {
      return `${startDay} de ${startMonth} a ${endDay} de ${endMonth} de ${endYear}`;
    }

    return `${startDay} a ${endDay} de ${endMonth} de ${endYear}`;
  }

  formatFullDatePtBr(iso: string): string {
    const date = this.parseIsoDate(iso);
    const weekday = WEEKDAY_FULL[date.getDay()];
    const day = date.getDate();
    const month = MONTH_NAMES[date.getMonth()];
    return `${weekday}, ${day} de ${month}`;
  }

  formatMonthLabelPtBr(iso: string): string {
    const d = new Date(`${iso}T12:00:00Z`);
    const label = new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(d);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  getMonthDays(
    selectedDate: string,
    todayIso = this.getTodayIso(),
  ): MonthDayCell[] {
    const base = new Date(`${selectedDate}T12:00:00Z`);
    const year = base.getUTCFullYear();
    const month = base.getUTCMonth();
    const first = new Date(Date.UTC(year, month, 1, 12));
    const offset = (first.getUTCDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setUTCDate(first.getUTCDate() - offset);

    return Array.from({ length: 42 }, (_, idx) => {
      const cell = new Date(gridStart);
      cell.setUTCDate(gridStart.getUTCDate() + idx);
      const iso = cell.toISOString().slice(0, 10);
      return {
        iso,
        dayNumber: cell.getUTCDate(),
        inMonth: cell.getUTCMonth() === month,
        isToday: iso === todayIso,
      };
    });
  }

  shiftMonthIso(selectedDate: string, deltaMonths: number): string {
    const d = new Date(`${selectedDate}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + deltaMonths, 1);
    return d.toISOString().slice(0, 10);
  }

  getDayTasks(tasks: AgendaTask[], selectedDate: string): AgendaTask[] {
    return tasks
      .filter((task) => task.date === selectedDate)
      .sort((a, b) => a.time.localeCompare(b.time));
  }

  filterDayTasks(
    dayTasks: AgendaTask[],
    categoryFilter: CategoryFilter,
  ): AgendaTask[] {
    if (categoryFilter === "all") return dayTasks;
    return dayTasks.filter((task) => task.category === categoryFilter);
  }

  computeDaySummary(dayTasks: AgendaTask[]): DaySummary {
    const total = dayTasks.length;
    const completed = dayTasks.filter((t) => t.completed).length;
    const pendingTasks = dayTasks.filter((t) => !t.completed);
    const pendingWork = pendingTasks.filter(
      (t) => t.category === "work",
    ).length;
    const pendingPersonal = pendingTasks.filter(
      (t) => t.category === "personal",
    ).length;

    return {
      total,
      completed,
      pendingTotal: pendingTasks.length,
      pendingWork,
      pendingPersonal,
    };
  }

  computeMonthDayCounts(
    tasks: AgendaTask[],
  ): Record<string, MonthDaySummary> {
    const map: Record<string, MonthDaySummary> = {};
    for (const task of tasks) {
      const current = map[task.date] ?? { count: 0, hasUrgent: false };
      current.count += 1;
      if (task.urgent && !task.completed) {
        current.hasUrgent = true;
      }
      map[task.date] = current;
    }
    return map;
  }

  computeBoard(tasks: AgendaTask[], weekStart: string): BoardSummary {
    const weekEnd = this.addDays(weekStart, 7);
    const weekTasks = tasks
      .filter((t) => t.date >= weekStart && t.date < weekEnd)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

    const columns: BoardColumn[] = BOARD_COLUMN_LABELS.map((label, idx) => {
      const index = idx as BoardColumnIndex;
      return {
        index,
        label,
        tasks: weekTasks.filter(
          (t) => (t.completed ? 2 : t.inProgress ? 1 : 0) === index,
        ),
      };
    });

    const totalCompleted = weekTasks.filter((t) => t.completed).length;
    const completionPercentage = weekTasks.length
      ? Math.round((totalCompleted / weekTasks.length) * 100)
      : 0;

    return {
      start: weekStart,
      startFormatted: weekStart.split("-").reverse().join("/"),
      tasks: weekTasks,
      columns,
      totalCompleted,
      completionPercentage,
    };
  }

  resolveBoardTransition(
    task: AgendaTask,
    targetColumn: BoardColumnIndex,
  ): { shouldToggleCompleted: boolean; inProgress: boolean } {
    return {
      shouldToggleCompleted: task.completed !== (targetColumn === 2),
      inProgress: targetColumn === 1,
    };
  }

  prepareNewTask(
    input: NewTaskFormInput,
  ): Omit<AgendaTask, "id" | "completed"> {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe o título do compromisso.");
    }
    if (!input.date) {
      throw new ValidationError("Informe a data do compromisso.");
    }
    if (!input.time) {
      throw new ValidationError("Informe o horário do compromisso.");
    }

    return {
      title: trimmedTitle,
      subtitle:
        input.subtitle.trim() ||
        (input.category === "work" ? "Trabalho" : "Pessoal"),
      category: input.category,
      date: input.date,
      time: input.time,
      recurrence: input.recurrence,
      urgent: input.urgent,
      ...(input.goalId ? { goalId: input.goalId } : {}),
      ...(input.spaceId ? { spaceId: input.spaceId } : {}),
    };
  }

  prepareEditTask(
    editingTask: AgendaTask,
    input: EditTaskFormInput,
  ): Partial<Omit<AgendaTask, "id">> {
    const trimmedTitle = input.title.trim();
    if (!trimmedTitle) {
      throw new ValidationError("Informe o título do compromisso.");
    }
    if (!input.date) {
      throw new ValidationError("Informe a data do compromisso.");
    }
    if (!input.time) {
      throw new ValidationError("Informe o horário do compromisso.");
    }

    return {
      title: trimmedTitle,
      subtitle: input.subtitle.trim(),
      time: input.time,
      date: input.date,
      category: input.category,
      recurrence: input.recurrence,
      monthDay:
        input.date === editingTask.date && input.recurrence === "monthly"
          ? editingTask.monthDay
          : undefined,
      urgent: input.urgent,
    };
  }

  prepareSubtaskTitle(draft: string): string {
    const trimmed = draft.trim();
    if (!trimmed) {
      throw new ValidationError("Informe o título da subtarefa.");
    }
    return trimmed;
  }

  isValidGoogleClientId(clientId: string): boolean {
    return clientId.trim().endsWith(".apps.googleusercontent.com");
  }

  validateGoogleClientId(clientId: string): string {
    const trimmed = clientId.trim();
    if (!this.isValidGoogleClientId(trimmed)) {
      throw new ValidationError(
        "Informe um ID público do cliente OAuth Web válido (.apps.googleusercontent.com).",
      );
    }
    return trimmed;
  }

  getTaskStartMs(task: Pick<AgendaTask, "date" | "time">): number {
    return Date.parse(`${task.date}T${task.time}:00-03:00`);
  }

  hasEventOverlap(
    startMs: number,
    endMs: number,
    events: GoogleCalendarEvent[],
  ): boolean {
    return events.some(
      (event) =>
        event.transparency !== "transparent" &&
        (!event.start.dateTime ||
          !event.end.dateTime ||
          (Date.parse(event.start.dateTime) < endMs &&
            Date.parse(event.end.dateTime) > startMs)),
    );
  }

  formatGoogleLocalTime(dateTime: string): string {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: GOOGLE_CALENDAR_TIME_ZONE,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(dateTime));
  }

  buildGoogleImportEntries(
    events: GoogleCalendarEvent[],
    dayTasks: AgendaTask[],
    day: string,
  ): GoogleCalendarImportEntry[] {
    return events.map((event) => {
      const when = event.start.dateTime;
      const timeLabel = when ? this.formatGoogleLocalTime(when) : "";
      const startMs = Date.parse(when ?? "");
      const endMs = Date.parse(event.end.dateTime ?? "");
      const hasConflict = dayTasks.some((task) => {
        const taskStart = this.getTaskStartMs(task);
        return (
          taskStart < endMs && taskStart + GOOGLE_EVENT_DURATION_MS > startMs
        );
      });
      const canImport = Boolean(
        when && getTodayISO(new Date(when)) === day,
      );

      return {
        id: event.id,
        title: event.summary || "Compromisso",
        timeLabel,
        when,
        canImport,
        hasConflict,
      };
    });
  }

  buildGoogleExportEntries(
    dayTasks: AgendaTask[],
    events: GoogleCalendarEvent[],
  ): GoogleCalendarExportEntry[] {
    return dayTasks
      .filter((task) => !task.completed)
      .map((task) => {
        const start = this.getTaskStartMs(task);
        const unavailable =
          this.hasEventOverlap(
            start,
            start + GOOGLE_EVENT_DURATION_MS,
            events,
          ) || task.time > "23:30";
        return {
          task,
          unavailable,
        };
      });
  }

  async loadGoogleIdentity(): Promise<void> {
    return this.googleCalendarDataSource.loadIdentity();
  }

  async authorizeGoogle(clientId: string): Promise<string> {
    const validClientId = this.validateGoogleClientId(clientId);
    return this.googleCalendarDataSource.authorize(validClientId);
  }

  async listGoogleEvents(
    token: string,
    day: string,
  ): Promise<GoogleCalendarEvent[]> {
    const timeMin = `${day}T00:00:00-03:00`;
    const timeMax = `${this.addDays(day, 1)}T00:00:00-03:00`;
    const events = await this.googleCalendarDataSource.listEvents(
      token,
      timeMin,
      timeMax,
      GOOGLE_CALENDAR_TIME_ZONE,
    );
    return events.filter((event) => event.status !== "cancelled");
  }

  async sendTaskToGoogle(token: string, task: AgendaTask): Promise<void> {
    const start = this.getTaskStartMs(task);
    const events = await this.listGoogleEvents(token, task.date);
    if (
      this.hasEventOverlap(start, start + GOOGLE_EVENT_DURATION_MS, events)
    ) {
      throw new ConflictError("Esse horário já está ocupado no Google.");
    }

    await this.googleCalendarDataSource.createEvent(token, {
      summary: task.title,
      start: {
        dateTime: new Date(start).toISOString(),
        timeZone: GOOGLE_CALENDAR_TIME_ZONE,
      },
      end: {
        dateTime: new Date(start + GOOGLE_EVENT_DURATION_MS).toISOString(),
        timeZone: GOOGLE_CALENDAR_TIME_ZONE,
      },
    });
  }
}
