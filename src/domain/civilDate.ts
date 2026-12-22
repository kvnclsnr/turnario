/**
 * Work dates are civil dates: a day on the calendar with no time or zone.
 * They are stored as 'YYYY-MM-DD', which also sorts correctly as text.
 */
export type CivilDate = string;

const MS_PER_DAY = 86_400_000;
const CIVIL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Date.UTC reads two digit years as 19xx. The calendar starts later, with the last days of 1899 in view. */
const MIN_YEAR = 1000;

export interface DateParts {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

export function toCivilDate({ year, month, day }: DateParts): CivilDate {
  const pad = (value: number, size: number) => String(value).padStart(size, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

export function parseCivilDate(date: CivilDate): DateParts {
  const match = CIVIL_DATE_PATTERN.exec(date);
  if (!match) throw new RangeError(`Invalid civil date: ${date}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/**
 * Days since 1970-01-01. Date.UTC is used only as calendar arithmetic: no local
 * time is involved, so daylight saving and zone changes cannot shift the result.
 */
export function toDayNumber(date: CivilDate): number {
  const { year, month, day } = parseCivilDate(date);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

export function fromDayNumber(dayNumber: number): CivilDate {
  const date = new Date(dayNumber * MS_PER_DAY);
  return toCivilDate({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() });
}

export function isCivilDate(value: string): boolean {
  const match = CIVIL_DATE_PATTERN.exec(value);
  if (!match || Number(match[1]) < MIN_YEAR) return false;
  return fromDayNumber(toDayNumber(value)) === value;
}

export function addDays(date: CivilDate, amount: number): CivilDate {
  return fromDayNumber(toDayNumber(date) + amount);
}

/** Days from `start` to `end`. Zero when they are the same day. */
export function daysBetween(start: CivilDate, end: CivilDate): number {
  return toDayNumber(end) - toDayNumber(start);
}

/** 0 is Sunday, as in Date.getDay. */
export function weekdayOf(date: CivilDate): number {
  return (((toDayNumber(date) + 4) % 7) + 7) % 7;
}

export function minDate(a: CivilDate, b: CivilDate): CivilDate {
  return a < b ? a : b;
}

export function maxDate(a: CivilDate, b: CivilDate): CivilDate {
  return a > b ? a : b;
}

/** The civil date the person is living right now, in the device's own zone. */
export function todayFrom(now: Date): CivilDate {
  return toCivilDate({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

/** Local noon, safe to hand to formatters that expect a Date. */
export function toLocalDate(date: CivilDate): Date {
  const { year, month, day } = parseCivilDate(date);
  return new Date(year, month - 1, day, 12);
}
