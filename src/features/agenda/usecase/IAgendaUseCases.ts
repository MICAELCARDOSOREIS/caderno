import type { AgendaTask } from "@/shared/types/domain";
import type {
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

export interface IAgendaUseCases {
  // Datas e calendário
  getTodayIso(): string;
  parseIsoDate(iso: string): Date;
  formatIsoDate(date: Date): string;
  addDays(iso: string, days: number): string;
  getWeekStartMonday(iso: string): string;
  getWeekDays(weekStartIso: string, todayIso?: string): WeekDayInfo[];
  formatWeekRange(weekStartIso: string): string;
  formatFullDatePtBr(iso: string): string;
  formatMonthLabelPtBr(iso: string): string;
  getMonthDays(selectedDate: string, todayIso?: string): MonthDayCell[];
  shiftMonthIso(selectedDate: string, deltaMonths: number): string;

  // Tarefas, filtros, resumo e quadro Kanban
  getDayTasks(tasks: AgendaTask[], selectedDate: string): AgendaTask[];
  filterDayTasks(
    dayTasks: AgendaTask[],
    categoryFilter: CategoryFilter,
  ): AgendaTask[];
  computeDaySummary(dayTasks: AgendaTask[]): DaySummary;
  computeMonthDayCounts(tasks: AgendaTask[]): Record<string, MonthDaySummary>;
  computeBoard(tasks: AgendaTask[], weekStart: string): BoardSummary;
  resolveBoardTransition(
    task: AgendaTask,
    targetColumn: BoardColumnIndex,
  ): { shouldToggleCompleted: boolean; inProgress: boolean };

  // Validação e preparação de criação/edição
  prepareNewTask(
    input: NewTaskFormInput,
  ): Omit<AgendaTask, "id" | "completed">;
  prepareEditTask(
    editingTask: AgendaTask,
    input: EditTaskFormInput,
  ): Partial<Omit<AgendaTask, "id">>;
  prepareSubtaskTitle(draft: string): string;

  // Integração e regras do Google Calendar
  validateGoogleClientId(clientId: string): string;
  isValidGoogleClientId(clientId: string): boolean;
  getTaskStartMs(task: Pick<AgendaTask, "date" | "time">): number;
  hasEventOverlap(
    startMs: number,
    endMs: number,
    events: GoogleCalendarEvent[],
  ): boolean;
  formatGoogleLocalTime(dateTime: string): string;
  buildGoogleImportEntries(
    events: GoogleCalendarEvent[],
    dayTasks: AgendaTask[],
    day: string,
  ): GoogleCalendarImportEntry[];
  buildGoogleExportEntries(
    dayTasks: AgendaTask[],
    events: GoogleCalendarEvent[],
  ): GoogleCalendarExportEntry[];
  loadGoogleIdentity(): Promise<void>;
  authorizeGoogle(clientId: string): Promise<string>;
  listGoogleEvents(token: string, day: string): Promise<GoogleCalendarEvent[]>;
  sendTaskToGoogle(token: string, task: AgendaTask): Promise<void>;
}
