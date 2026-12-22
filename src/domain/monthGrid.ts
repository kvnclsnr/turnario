import { addDays, parseCivilDate, toCivilDate, weekdayOf, type CivilDate } from './civilDate';

const WEEKS_PER_MONTH_VIEW = 6;
const DAYS_PER_WEEK = 7;

export type WeekStart = 0 | 1;

/** In the order of weekdayOf. */
const WEEKDAYS = [
  { short: 'Dom', name: 'Domingo' },
  { short: 'Lun', name: 'Lunes' },
  { short: 'Mar', name: 'Martes' },
  { short: 'Mié', name: 'Miércoles' },
  { short: 'Jue', name: 'Jueves' },
  { short: 'Vie', name: 'Viernes' },
  { short: 'Sáb', name: 'Sábado' },
];

/** The names above the columns of a month. */
export const weekdaysFrom = (weekStart: WeekStart) => [...WEEKDAYS.slice(weekStart), ...WEEKDAYS.slice(0, weekStart)];

/** Months counted from year 0, so moving between them is plain addition. */
export type MonthIndex = number;

export const FIRST_YEAR = 1900;
export const LAST_YEAR = 9998;

/** Beyond these years the dates of a month could not be stored. */
export const clampMonth = (month: MonthIndex): MonthIndex =>
  Math.min(Math.max(month, FIRST_YEAR * 12), LAST_YEAR * 12 + 11);

export const yearOf = (month: MonthIndex) => Math.floor(month / 12);

export function monthIndexOf(date: CivilDate): MonthIndex {
  const { year, month } = parseCivilDate(date);
  return year * 12 + month - 1;
}

export function firstDayOfMonth(month: MonthIndex): CivilDate {
  return toCivilDate({ year: yearOf(month), month: (month % 12) + 1, day: 1 });
}

/** Always six weeks and 42 days, with day 1 in the first week. */
export function buildMonthGrid(month: MonthIndex, weekStart: WeekStart): CivilDate[][] {
  const first = firstDayOfMonth(month);
  const leading = (weekdayOf(first) - weekStart + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  const gridStart = addDays(first, -leading);
  return Array.from({ length: WEEKS_PER_MONTH_VIEW }, (_, week) =>
    Array.from({ length: DAYS_PER_WEEK }, (_day, day) => addDays(gridStart, week * DAYS_PER_WEEK + day)),
  );
}
