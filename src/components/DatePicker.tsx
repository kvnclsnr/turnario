import { IconChevronLeft, IconChevronRight, IconChevronsLeft, IconChevronsRight } from '@tabler/icons-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { addDays, parseCivilDate, type CivilDate } from '@/domain/civilDate';
import { buildMonthGrid, clampMonth, firstDayOfMonth, monthIndexOf, weekdaysFrom, yearOf } from '@/domain/monthGrid';
import { capitalize, formatFullDate, formatMonthName } from '@/lib/format';
import { usePreferences } from '@/state/dataStore';
import { useToday } from '@/state/useToday';

import { IconButton } from './Button';
import { SlidingPages } from './Slides';

interface DatePickerProps {
  value: CivilDate;
  min?: CivilDate;
  max?: CivilDate;
  /** Puts the focus on the chosen day when the panel opens. */
  focusOnOpen?: boolean;
  onChange: (date: CivilDate) => void;
}

const KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** A month to choose one date from. Arrow keys move by day, Page Up and Page Down by month. */
export function DatePicker({ value, min, max, focusOnOpen = false, onChange }: DatePickerProps) {
  const { weekStart } = usePreferences();
  const today = useToday();
  const grid = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState(value);
  const shouldFocus = useRef(focusOnOpen);
  const month = monthIndexOf(cursor);
  /** The closest date that can be chosen. A disabled day cannot take the focus. */
  const available = (date: CivilDate) => {
    if (min !== undefined && date < min) return min;
    return max !== undefined && date > max ? max : date;
  };
  const tabStop = available(cursor);

  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-slide-id]:not([inert]) [data-pick='${cursor}']`)?.focus({ preventScroll: true });
  }, [cursor]);

  const moveTo = (wanted: CivilDate, focus: boolean) => {
    const date = focus ? available(wanted) : wanted;
    const target = monthIndexOf(date);
    if (target !== clampMonth(target)) return;
    shouldFocus.current = focus;
    setCursor(date);
  };
  const goToMonth = (target: number, focus = false) =>
    moveTo(monthIndexOf(value) === target ? value : firstDayOfMonth(target), focus);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_STEPS[event.key];
    if (step !== undefined) moveTo(addDays(tabStop, step), true);
    else if (event.key === 'PageUp') goToMonth(month - 1, true);
    else if (event.key === 'PageDown') goToMonth(month + 1, true);
    else return;
    event.preventDefault();
  };

  return (
    <div>
      <div className='mb-2 flex items-center'>
        <IconButton icon={IconChevronsLeft} label='Año anterior' className='-ml-2' onClick={() => goToMonth(month - 12)} />
        <IconButton icon={IconChevronLeft} label='Mes anterior' onClick={() => goToMonth(month - 1)} />
        <p className='min-w-0 flex-1 text-center font-display text-lg leading-tight font-bold' aria-live='polite'>
          {formatMonthName(month)} <span className='font-normal text-muted tabular-nums'>{yearOf(month)}</span>
        </p>
        <IconButton icon={IconChevronRight} label='Mes siguiente' onClick={() => goToMonth(month + 1)} />
        <IconButton icon={IconChevronsRight} label='Año siguiente' className='-mr-2' onClick={() => goToMonth(month + 12)} />
      </div>
      <div className='mb-1 grid grid-cols-7 text-center text-sm text-muted' aria-hidden>
        {weekdaysFrom(weekStart).map((weekday) => (
          <span key={weekday.name}>{weekday.short}</span>
        ))}
      </div>
      <div ref={grid}>
        <SlidingPages page={month}>
          {(shown) => (
            <div role='grid' tabIndex={-1} aria-label={`${formatMonthName(shown)} ${yearOf(shown)}`} onKeyDown={onKeyDown}>
              {buildMonthGrid(shown, weekStart).map((week) => (
                <div role='row' key={week[0]} className='grid grid-cols-7'>
                  {week.map((date) => {
                    const chosen = date === value;
                    const inMonth = monthIndexOf(date) === shown;
                    const unavailable = (min !== undefined && date < min) || (max !== undefined && date > max);
                    return (
                      <div role='gridcell' key={date} aria-selected={chosen} className='grid place-items-center'>
                        <button
                          type='button'
                          data-pick={date}
                          tabIndex={date === tabStop ? 0 : -1}
                          disabled={unavailable}
                          aria-current={date === today ? 'date' : undefined}
                          aria-label={capitalize(formatFullDate(date))}
                          onClick={() => onChange(date)}
                          className={`press grid size-11 place-items-center rounded-full font-display text-base tabular-nums disabled:opacity-35 ${
                            chosen
                              ? 'bg-accent font-bold text-surface'
                              : `hover:bg-muted/12 ${inMonth ? 'font-semibold text-ink' : 'text-muted'} ${date === today ? 'border-2 border-accent' : ''}`
                          }`}
                        >
                          {parseCivilDate(date).day}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </SlidingPages>
      </div>
    </div>
  );
}
