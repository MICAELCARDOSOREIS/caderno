import type {
  AgendaTask,
  TaskCategory,
  TaskRecurrence,
} from "@/shared/types/domain";

export type CategoryFilter = "all" | TaskCategory;

export type AgendaViewMode = "week" | "month";

export interface WeekDayInfo {
  iso: string;
  weekdayShort: string;
  dayNumber: number;
  isToday: boolean;
}

export interface MonthDayCell {
  iso: string;
  dayNumber: number;
  inMonth: boolean;
  isToday: boolean;
}

export interface MonthDaySummary {
  count: number;
  hasUrgent: boolean;
}

export interface DaySummary {
  total: number;
  completed: number;
  pendingTotal: number;
  pendingWork: number;
  pendingPersonal: number;
}

export type BoardColumnIndex = 0 | 1 | 2;

export interface BoardColumn {
  index: BoardColumnIndex;
  label: string;
  tasks: AgendaTask[];
}

export interface BoardSummary {
  start: string;
  startFormatted: string;
  tasks: AgendaTask[];
  columns: BoardColumn[];
  totalCompleted: number;
  completionPercentage: number;
}

export interface NewTaskFormInput {
  title: string;
  subtitle: string;
  category: TaskCategory;
  date: string;
  time: string;
  recurrence: TaskRecurrence;
  urgent: boolean;
  goalId?: string;
  spaceId?: string;
}

export interface EditTaskFormInput {
  title: string;
  subtitle: string;
  date: string;
  time: string;
  category: TaskCategory;
  recurrence: TaskRecurrence;
  urgent: boolean;
}

export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  start: { dateTime?: string };
  end: { dateTime?: string };
  transparency?: string;
  status?: string;
}

export interface GoogleCalendarEventCreatePayload {
  summary: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
}

export interface GoogleCalendarImportEntry {
  id: string;
  title: string;
  timeLabel: string;
  when?: string;
  canImport: boolean;
  hasConflict: boolean;
}

export interface GoogleCalendarExportEntry {
  task: AgendaTask;
  unavailable: boolean;
}
