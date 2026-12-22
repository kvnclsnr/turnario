import { useLayoutEffect, useRef } from 'react';

import type { TodayShift } from '@/domain/todayShifts';
import { formatHours } from '@/lib/format';
import { prefersReducedMotion } from '@/lib/motion';
import { usePreferences } from '@/state/dataStore';

/** Room at both ends of the row of shifts, so the next one can be seen and touched. */
const ROW_MARGIN = 40;

interface ShiftChoicesProps {
  shifts: TodayShift[];
  shownKey: string;
  onChoose: (key: string) => void;
}

/** Every shift of today in one row, always in the same place. Touching one shows it above. */
export function ShiftChoices({ shifts, shownKey, onChoose }: ShiftChoicesProps) {
  const { hourFormat } = usePreferences();
  const row = useRef<HTMLDivElement>(null);
  const placed = useRef(false);

  // Brings the one on show into the row, without moving the page.
  useLayoutEffect(() => {
    const box = row.current;
    const chip = box?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!box || !chip) return;
    const [left, right] = [chip.offsetLeft - ROW_MARGIN, chip.offsetLeft + chip.offsetWidth + ROW_MARGIN];
    const behavior = placed.current && !prefersReducedMotion() ? 'smooth' : 'instant';
    placed.current = true;
    if (left < box.scrollLeft) box.scrollTo({ left, behavior });
    else if (right > box.scrollLeft + box.clientWidth) box.scrollTo({ left: right - box.clientWidth, behavior });
  }, [shownKey]);

  return (
    <div
      ref={row}
      role='group'
      aria-label='Turnos de hoy'
      className='scroll-row relative -mx-5 mt-2 flex gap-2 px-5 py-1 md:mx-0 md:flex-wrap md:px-0'
    >
      {shifts.map(({ key, type, status, fromYesterday }) => (
        <button
          key={key}
          type='button'
          aria-pressed={key === shownKey}
          onClick={() => onChoose(key)}
          className='shift-chip min-h-11 shrink-0 grow rounded-control border border-current px-3 py-1 text-left leading-tight focus-visible:outline-current'
        >
          <span className='flex max-w-[60vw] items-center gap-1.5 text-sm font-semibold md:max-w-52'>
            <span className='truncate'>{type.name}</span>
            {status.kind === 'during' ? (
              <>
                <span className='size-1.5 shrink-0 rounded-full bg-current' aria-hidden />
                <span className='sr-only'>, en curso{fromYesterday ? ' desde ayer' : ''}.</span>
              </>
            ) : null}
          </span>
          <span className='block text-xs whitespace-nowrap'>{formatHours(type, hourFormat) ?? 'Sin horario'}</span>
        </button>
      ))}
    </div>
  );
}
