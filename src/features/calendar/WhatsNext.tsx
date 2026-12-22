import { IconChevronRight } from '@tabler/icons-react';

import { addDays, daysBetween, type CivilDate } from '@/domain/civilDate';
import { findNextDay, isRestDay, isWorkDay } from '@/domain/shiftClock';
import { capitalize, formatWeekday } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { primaryName } from './dayDescription';

interface WhatsNextProps {
  today: CivilDate;
  /** The rest or the vacations that today's work has taken the place of. */
  planned: string | null;
  withDetails: boolean;
}

/** The two questions people ask next: what about tomorrow, and when do I rest. */
export function WhatsNext({ today, planned, withDetails }: WhatsNextProps) {
  const openSheet = useUiStore((state) => state.openSheet);
  const schedule = useSchedule();
  const day = schedule.dayAt(today);
  const tomorrow = schedule.dayAt(addDays(today, 1));
  const resting = isRestDay(day);
  const next = findNextDay(schedule, today, resting ? isWorkDay : isRestDay);
  const tomorrowName = primaryName(tomorrow) ?? (tomorrow.extras[0] ? `+ ${tomorrow.extras[0].type.name}` : null);
  if (!tomorrowName && !next && !planned && !withDetails) return null;
  return (
    <div className='mt-2 flex items-center gap-x-5 text-sm'>
      <div className='min-w-0 flex-1'>
        {planned ? <p>{planned}</p> : null}
        <dl className='flex flex-wrap gap-x-5'>
          {tomorrowName ? (
            <div className='flex min-w-0 gap-1.5'>
              <dt>Mañana</dt>
              <dd className='truncate font-bold'>{tomorrowName}</dd>
            </div>
          ) : null}
          {next ? (
            <div className='flex min-w-0 gap-1.5'>
              <dt>{resting ? 'Vuelves' : 'Descansas'}</dt>
              <dd className='truncate font-bold'>
                {daysBetween(today, next.date) === 1 ? 'Mañana' : capitalize(formatWeekday(next.date))}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
      {withDetails ? (
        <button
          type='button'
          aria-label='Detalles de hoy'
          onClick={() => openSheet({ type: 'day', date: today })}
          className='press -my-3 flex min-h-11 shrink-0 items-center rounded-control font-semibold focus-visible:outline-current'
        >
          Detalles
          <IconChevronRight className='size-4.5' stroke={2.25} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
