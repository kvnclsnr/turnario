import { addDays, type CivilDate } from './civilDate';
import type { DayState, Schedule } from './schedule';
import type { ShiftType } from './types';

export const MINUTES_PER_DAY = 1440;
/** Enough for any reasonable pattern, and still instant. */
const SEARCH_DAYS = 120;

function minutesOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export interface ShiftSpan {
  start: number;
  /** Greater than 1440 when the shift ends the next day. */
  end: number;
}

/** Null without hours, and also when both are the same: that could be 0 or 24 hours. */
export function shiftSpan(type: Pick<ShiftType, 'startTime' | 'endTime'>): ShiftSpan | null {
  if (!type.startTime || !type.endTime || type.startTime === type.endTime) return null;
  const start = minutesOf(type.startTime);
  const end = minutesOf(type.endTime);
  return { start, end: end > start ? end : end + MINUTES_PER_DAY };
}

/** The shift in the place of the main one, work or rest. Vacations are not a shift. */
export function mainTypeOf(day: DayState): ShiftType | null {
  return day.primary.kind === 'manual' || day.primary.kind === 'rotation' ? day.primary.type : null;
}

/** The main shift of a day when it is work. */
export function workTypeOf(day: DayState): ShiftType | null {
  const type = mainTypeOf(day);
  return type?.kind === 'work' ? type : null;
}

export const isRestDay = (day: DayState) =>
  day.extras.length === 0 && (day.primary.kind === 'vacation' || mainTypeOf(day)?.kind === 'rest');

export const isWorkDay = (day: DayState) => day.extras.length > 0 || workTypeOf(day) !== null;

/** First day after `from` that satisfies the condition, or null if none is close. */
export function findNextDay(schedule: Schedule, from: CivilDate, matches: (day: DayState) => boolean): DayState | null {
  for (let offset = 1; offset <= SEARCH_DAYS; offset += 1) {
    const day = schedule.dayAt(addDays(from, offset));
    if (matches(day)) return day;
  }
  return null;
}
