import type { DayState } from '@/domain/schedule';
import type { ShiftColor } from '@/domain/types';
import { capitalize, formatFullDate, formatHours, type HourFormat } from '@/lib/format';

export const VACATION_LABEL = 'Vacaciones';
export const VACATION_SHORT_LABEL = 'Vacac.';

export function primaryName(day: DayState): string | null {
  if (day.primary.kind === 'none') return null;
  return day.primary.kind === 'vacation' ? VACATION_LABEL : day.primary.type.name;
}

/** Palette key of the main state, or null when there is nothing. */
export function dayColor(day: DayState, vacationColor: ShiftColor): ShiftColor | null {
  if (day.primary.kind === 'none') return null;
  return day.primary.kind === 'vacation' ? vacationColor : day.primary.type.color;
}

/** Everything a calendar cell shows, as a sentence for screen readers. */
export function describeDay(day: DayState, isToday: boolean, hourFormat: HourFormat): string {
  const parts = [capitalize(formatFullDate(day.date))];
  if (isToday) parts.push('Hoy');
  parts.push(primaryName(day) ?? 'Sin turno');
  if (day.primary.kind === 'manual' || day.primary.kind === 'rotation') {
    const hours = formatHours(day.primary.type, hourFormat);
    if (hours) parts.push(hours);
  }
  if (day.primary.kind === 'manual') parts.push('Puesto a mano');
  if (day.extras.length > 0) parts.push(`Adicional: ${day.extras.map(({ type }) => type.name).join(', ')}`);
  if (day.rotationStarts) parts.push('Empieza una rotación');
  if (day.rotationEnds) parts.push('Termina una rotación');
  return `${parts.join('. ')}.`;
}
