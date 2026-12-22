import { addDays, type CivilDate } from './civilDate';
import type { DayState, Schedule } from './schedule';
import { MINUTES_PER_DAY, shiftSpan, workTypeOf, type ShiftSpan } from './shiftClock';
import type { ShiftType } from './types';

export type ShiftStatus =
  | { kind: 'before' | 'during'; minutes: number }
  | { kind: 'after' }
  /** Without hours nobody knows whether it started. It is never guessed. */
  | { kind: 'unknown' };

export interface TodayShift {
  /** The same while the day lasts, so a chosen shift can be followed. */
  key: string;
  type: ShiftType;
  span: ShiftSpan | null;
  status: ShiftStatus;
  /** It started the day before and is still going. */
  fromYesterday: boolean;
}

function statusOf(span: ShiftSpan | null, now: number): ShiftStatus {
  if (!span) return { kind: 'unknown' };
  if (now < span.start) return { kind: 'before', minutes: span.start - now };
  if (now < span.end) return { kind: 'during', minutes: span.end - now };
  return { kind: 'after' };
}

/** The work of a day: the main shift and the extras, which are always work. */
function workOf(day: DayState): { key: string; type: ShiftType }[] {
  const main = workTypeOf(day);
  return [...(main ? [{ key: 'main', type: main }] : []), ...day.extras.map(({ extra, type }) => ({ key: extra.id, type }))];
}

/** On the clock of today: a shift from yesterday starts before zero. */
const startOf = ({ span, fromYesterday }: TodayShift) => (span ? span.start - (fromYesterday ? MINUTES_PER_DAY : 0) : Infinity);
const endOf = ({ span, fromYesterday }: TodayShift) => (span ? span.end - (fromYesterday ? MINUTES_PER_DAY : 0) : -Infinity);

/**
 * Everything to work today, in the order it starts, with last night's shifts while they last.
 * What has no hours goes at the end. Ties keep the main shift first and then the extras in order.
 */
export function shiftsOfToday(schedule: Schedule, today: CivilDate, now: number): TodayShift[] {
  const shifts: TodayShift[] = [];
  for (const { key, type } of workOf(schedule.dayAt(addDays(today, -1)))) {
    const span = shiftSpan(type);
    const status = statusOf(span, now + MINUTES_PER_DAY);
    if (status.kind === 'during') shifts.push({ key: `yesterday-${key}`, type, span, status, fromYesterday: true });
  }
  for (const { key, type } of workOf(schedule.dayAt(today))) {
    const span = shiftSpan(type);
    shifts.push({ key, type, span, status: statusOf(span, now), fromYesterday: false });
  }
  return shifts.toSorted((a, b) => (startOf(a) === startOf(b) ? 0 : startOf(a) - startOf(b)));
}

/**
 * The one to show without being asked: in progress, then the next to start, then one without
 * hours, which may still be ahead, and at last the one that ended latest. With several in
 * progress it is the one that started first, so it does not change when another begins.
 */
export function pickShift(shifts: TodayShift[]): TodayShift | null {
  const first = (kind: ShiftStatus['kind']) => shifts.find(({ status }) => status.kind === kind);
  return (
    first('during') ?? first('before') ?? first('unknown') ??
    shifts.reduce<TodayShift | null>((last, shift) => (last && endOf(last) >= endOf(shift) ? last : shift), null)
  );
}

export const allFinished = (shifts: TodayShift[]) => shifts.length > 0 && shifts.every(({ status }) => status.kind === 'after');
