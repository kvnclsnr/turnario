import { format } from 'date-fns';
import { es } from 'date-fns/locale/es';

import { parseCivilDate, toLocalDate, type CivilDate } from '@/domain/civilDate';
import { firstDayOfMonth, type MonthIndex } from '@/domain/monthGrid';
import type { ShiftType } from '@/domain/types';

export type HourFormat = '12' | '24';

const show = (date: CivilDate, pattern: string) => format(toLocalDate(date), pattern, { locale: es });

export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
}

/** martes 22 de diciembre */
export const formatLongDate = (date: CivilDate) => show(date, "EEEE d 'de' MMMM");
/** martes 22 de diciembre de 2026 */
export const formatFullDate = (date: CivilDate) => show(date, "EEEE d 'de' MMMM 'de' yyyy");
/** jueves 24 */
export const formatWeekday = (date: CivilDate) => show(date, 'EEEE d');
/** 22 dic 2026 */
export const formatShortDate = (date: CivilDate) => show(date, 'd MMM yyyy');
/** mar 22 dic 2026 */
export const formatWeekdayDate = (date: CivilDate) => show(date, 'EEE d MMM yyyy');
/** 22 dic */
export const formatDayMonth = (date: CivilDate) => show(date, 'd MMM');
/** mar 22 dic */
export const formatDayAndMonth = (date: CivilDate) => show(date, 'EEE d MMM');

export const formatMonthName = (month: MonthIndex) => capitalize(show(firstDayOfMonth(month), 'MMMM'));
export const formatShortMonth = (month: MonthIndex) => capitalize(show(firstDayOfMonth(month), 'MMM'));

export function formatRange(start: CivilDate, end: CivilDate): string {
  if (start === end) return formatShortDate(start);
  const sameYear = parseCivilDate(start).year === parseCivilDate(end).year;
  return `${show(start, sameYear ? 'd MMM' : 'd MMM yyyy')} al ${formatShortDate(end)}`;
}

export function formatTime(time: string, hourFormat: HourFormat): string {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const minuteText = String(minutes).padStart(2, '0');
  if (hourFormat === '24') return `${String(hours).padStart(2, '0')}:${minuteText}`;
  return `${hours % 12 || 12}:${minuteText} ${hours < 12 ? 'a.\u00A0m.' : 'p.\u00A0m.'}`;
}

export function endsNextDay(startTime: string, endTime: string): boolean {
  return endTime < startTime;
}

export function formatHours(
  type: Pick<ShiftType, 'startTime' | 'endTime'>,
  hourFormat: HourFormat,
): string | null {
  if (!type.startTime || !type.endTime) return null;
  return `${formatTime(type.startTime, hourFormat)} a ${formatTime(type.endTime, hourFormat)}`;
}

/** 45 min, 3 h, 3 h 20 min */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

const COMPACT_LENGTH = 8;

/** Name for a calendar cell: the short one if there is one, or a clean abbreviation. */
export function compactName(type: Pick<ShiftType, 'name' | 'shortName'>): string {
  if (type.shortName) return type.shortName;
  if (type.name.length <= COMPACT_LENGTH) return type.name;
  const [first = ''] = type.name.split(' ');
  return first.length >= 3 && first.length <= COMPACT_LENGTH ? first : `${type.name.slice(0, 6).trim()}.`;
}

export function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString('es')} ${count === 1 ? one : many}`;
}

export const formatDays = (count: number) => plural(count, 'día', 'días');

export function formatDateTime(iso: string): string {
  return format(new Date(iso), "d 'de' MMMM 'de' yyyy, H:mm", { locale: es });
}
