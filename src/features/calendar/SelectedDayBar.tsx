import { IconCalendarPlus, IconChevronRight, IconX } from '@tabler/icons-react';
import { useState } from 'react';

import { AutoHeight } from '@/components/AutoHeight';
import { ShiftIconView } from '@/components/ShiftTag';
import { Swap } from '@/components/Swap';
import type { CivilDate } from '@/domain/civilDate';
import { repeatsEarlierExtra, repeatsPrimary } from '@/domain/repeats';
import { capitalize, formatLongDate } from '@/lib/format';
import { useSchedule, useVacationLook } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { dayColor, primaryName } from './dayDescription';
import { focusCalendar } from './focusCalendar';

/** Opens above the days only while one is chosen. Nothing is shown otherwise. */
export function SelectedDayBar({ selectedDate }: { selectedDate: CivilDate | null }) {
  // The last day stays drawn while the row closes, so it does not empty before leaving.
  const [shownDate, setShownDate] = useState(selectedDate);
  if (selectedDate !== null && selectedDate !== shownDate) setShownDate(selectedDate);

  return (
    <div data-selected-bar data-open={selectedDate === null ? undefined : ''} inert={selectedDate === null} className='reveal'>
      <div className='min-h-0 overflow-hidden'>
        <AutoHeight>{shownDate ? <SelectedDay date={shownDate} /> : null}</AutoHeight>
      </div>
    </div>
  );
}

function SelectedDay({ date }: { date: CivilDate }) {
  const { dayAt, typesById } = useSchedule();
  const day = dayAt(date);
  const vacation = useVacationLook();
  const openSheet = useUiStore((state) => state.openSheet);
  const selectDate = useUiStore((state) => state.selectDate);
  const { primary } = day;
  const type = primary.kind === 'vacation' ? vacation : primary.kind === 'none' ? null : primary.type;
  const extras = day.extras.map((entry) => {
    const repeated = repeatsPrimary(day, entry.type, typesById) || repeatsEarlierExtra(day, entry, typesById);
    return `${entry.type.name}${repeated ? ' (repetido)' : ''}`;
  });
  const summary = [primaryName(day) ?? 'Sin turno', ...extras].join(' + ');
  const longDate = formatLongDate(date);

  return (
    <div className='pb-2'>
      <div className='flex items-center rounded-control bg-muted/12'>
        <button
          type='button'
          onClick={() => openSheet({ type: 'day', date })}
          className='press flex min-h-13 min-w-0 flex-1 items-center gap-2.5 rounded-control py-1 pl-1.5 text-left focus-visible:-outline-offset-3'
        >
          <span
            data-shift={dayColor(day, vacation.color) ?? 'none'}
            className={`color-fade grid size-10 shrink-0 place-items-center rounded-tag ${type ? 'bg-shift text-on-shift' : 'bg-surface text-ink'}`}
          >
            <Swap id={type?.icon ?? 'none'} as='span' pop>
              {type ? <ShiftIconView type={type} className='size-5.5' /> : <IconCalendarPlus className='size-5.5' aria-hidden />}
            </Swap>
          </span>
          <Swap id={date} as='span' className='min-w-0 flex-1 leading-tight'>
            <span className='block truncate text-sm text-muted'>{capitalize(longDate)}</span>
            {/* Two lines at most. The details list everything. */}
            <span className='line-clamp-2 font-semibold break-words'>{summary}</span>
          </Swap>
          <span className='flex shrink-0 items-center text-sm font-semibold text-accent'>
            Detalles
            <IconChevronRight className='size-4.5 max-[22rem]:hidden' stroke={2.25} aria-hidden />
          </span>
        </button>
        <button
          type='button'
          aria-label='Quitar la selección'
          onClick={() => {
            selectDate(null);
            focusCalendar(date);
          }}
          className='press grid min-h-13 w-11 shrink-0 place-items-center rounded-control text-muted focus-visible:-outline-offset-3'
        >
          <IconX className='size-5' stroke={2} aria-hidden />
        </button>
      </div>
      <p className='sr-only' aria-live='polite'>{`${capitalize(longDate)}, elegido. ${summary}.`}</p>
    </div>
  );
}
