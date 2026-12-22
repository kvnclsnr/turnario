import { daysBetween } from '@/domain/civilDate';
import type { DayState } from '@/domain/schedule';
import type { TodayShift } from '@/domain/todayShifts';
import { formatDayMonth, formatDuration, formatLongDate, formatTime, type HourFormat } from '@/lib/format';

export function statusText({ type, status, fromYesterday }: TodayShift, noneLeft: boolean, hourFormat: HourFormat): string | null {
  switch (status.kind) {
    case 'before':
      return `Empieza en ${formatDuration(status.minutes)}`;
    case 'during':
      return `En curso${fromYesterday ? ' desde ayer' : ''}. Termina en ${formatDuration(status.minutes)}`;
    case 'after': {
      const ended = `Terminó a las ${formatTime(type.endTime ?? '', hourFormat)}`;
      // «p. m.» already brings its own full stop.
      return noneLeft ? `${ended.replace(/\.$/, '')}. No te quedan turnos hoy` : ended;
    }
    case 'unknown':
      return type.startTime ? null : 'Sin horario';
  }
}

export function vacationText(day: DayState): string | null {
  if (day.primary.kind !== 'vacation') return null;
  const left = daysBetween(day.date, day.primary.vacation.endDate);
  if (left === 0) return 'Hoy es tu último día';
  return `Hasta el ${formatLongDate(day.primary.vacation.endDate)}`;
}

/** What was planned for a day off that has work anyway. It stays in view, below the shift. */
export function plannedText(day: DayState): string | null {
  if (day.primary.kind === 'vacation') return `Programado hoy: Vacaciones, hasta el ${formatDayMonth(day.primary.vacation.endDate)}`;
  if (day.primary.kind === 'none' || day.primary.type.kind === 'work') return null;
  return `Programado hoy: ${day.primary.type.name}`;
}
