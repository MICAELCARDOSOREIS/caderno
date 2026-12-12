import { DEFAULT_TODAY_ISO } from "@/shared/lib/seed";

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

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return formatIsoDate(date);
}

export function getWeekStartMonday(iso: string): string {
  const date = parseIsoDate(iso);
  const dayOfWeek = date.getDay(); // 0 (Dom) .. 6 (Sáb)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  date.setDate(date.getDate() + diffToMonday);
  return formatIsoDate(date);
}

export interface WeekDayInfo {
  iso: string;
  weekdayShort: string;
  dayNumber: number;
  isToday: boolean;
}

export function getWeekDays(weekStartIso: string): WeekDayInfo[] {
  return Array.from({ length: 7 }, (_, index) => {
    const iso = addDays(weekStartIso, index);
    const date = parseIsoDate(iso);
    return {
      iso,
      weekdayShort: WEEKDAY_SHORT[date.getDay()],
      dayNumber: date.getDate(),
      isToday: iso === DEFAULT_TODAY_ISO,
    };
  });
}

export function formatWeekRange(weekStartIso: string): string {
  const start = parseIsoDate(weekStartIso);
  const end = parseIsoDate(addDays(weekStartIso, 6));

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

export function formatFullDatePtBr(iso: string): string {
  const date = parseIsoDate(iso);
  const weekday = WEEKDAY_FULL[date.getDay()];
  const day = date.getDate();
  const month = MONTH_NAMES[date.getMonth()];
  return `${weekday}, ${day} de ${month}`;
}
