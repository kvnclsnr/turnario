import { useCallback, useEffect, useMemo, useRef, type PointerEvent } from 'react';

import type { CivilDate } from '@/domain/civilDate';
import { monthIndexOf, weekdaysFrom } from '@/domain/monthGrid';
import { useBackLayer } from '@/lib/history';
import { usePreferences } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';
import { useToday } from '@/state/useToday';

import { MonthBar } from './MonthBar';
import { MonthTrack } from './MonthTrack';
import { SelectedDayBar } from './SelectedDayBar';
import { TodayHeader } from './TodayHeader';

/** While the row of the chosen day opens, the days move under the finger. */
const SAME_TOUCH_MS = 450;
const SAME_TOUCH_PX = 24;

/** Undoes the last temporary step: one of the vacations, or the chosen day. */
function stepBack(): void {
  const { vacationPick, stepBackVacationPick, selectDate } = useUiStore.getState();
  if (vacationPick) stepBackVacationPick();
  else selectDate(null);
}

export function CalendarScreen() {
  const today = useToday();
  const { weekStart } = usePreferences();
  const month = useUiStore((state) => state.month);
  const selectedDate = useUiStore((state) => state.selectedDate);
  const vacationPick = useUiStore((state) => state.vacationPick);
  const setMonth = useUiStore((state) => state.setMonth);
  const selectDate = useUiStore((state) => state.selectDate);
  const openSheet = useUiStore((state) => state.openSheet);

  const weekdays = useMemo(() => weekdaysFrom(weekStart), [weekStart]);

  const press = useRef({ x: 0, y: 0, time: -Infinity });
  const selection = useRef({ x: 0, y: 0, time: -Infinity });

  useBackLayer(selectedDate !== null, stepBack);
  useBackLayer(vacationPick !== null, stepBack);
  useBackLayer(vacationPick !== null && vacationPick.startDate !== null, stepBack);
  useBackLayer(vacationPick !== null && vacationPick.endDate !== null, stepBack);
  useBackLayer(vacationPick !== null && vacationPick.editing !== null, stepBack);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) stepBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const onPointerDownCapture = (event: PointerEvent) => {
    press.current = { x: event.clientX, y: event.clientY, time: event.timeStamp };
  };

  const onSelect = useCallback((date: CivilDate) => {
    const ui = useUiStore.getState();
    if (!ui.vacationPick) {
      // The first touch chooses the day and the second one opens it.
      const now = press.current;
      const last = selection.current;
      const sameTouch =
        now.time > last.time && now.time - last.time < SAME_TOUCH_MS &&
        Math.hypot(now.x - last.x, now.y - last.y) < SAME_TOUCH_PX;
      if (ui.selectedDate !== null && (ui.selectedDate === date || sameTouch)) {
        ui.openSheet({ type: 'day', date: ui.selectedDate });
      } else {
        selection.current = { ...now };
        ui.selectDate(date);
      }
      return;
    }
    ui.touchVacationDay(date);
  }, []);

  return (
    <main className='page-enter mx-auto follow-window flex w-full max-w-6xl flex-col md:grid md:grid-cols-[20rem_minmax(0,1fr)] md:items-start md:gap-5 md:px-6 md:pt-6 md:pb-(--nav-space)'>
      <TodayHeader today={today} />
      <section
        aria-label='Calendario'
        className='-mt-6 flex shrink-0 grow-4 basis-auto flex-col rounded-t-sheet bg-surface px-3 pt-2 pb-(--nav-space) md:mt-0 md:min-h-[calc(100dvh-var(--nav-space)-1.5rem)] md:rounded-sheet md:p-4'
      >
        <div className='px-2'>
          <MonthBar
            month={month}
            isCurrent={month === monthIndexOf(today)}
            onMonthChange={setMonth}
            onToday={() => {
              setMonth(monthIndexOf(today));
              selectDate(today);
            }}
            onOpenPicker={() => openSheet({ type: 'monthPicker' })}
          />
        </div>
        <SelectedDayBar selectedDate={selectedDate} />
        <div className='grid grid-cols-7 gap-x-[min(0.375rem,1.3vw)]' aria-hidden>
          {weekdays.map((weekday) => (
            <span key={weekday.name} className='text-center text-[length:min(0.8125rem,3.6vw)] font-medium text-muted'>
              {weekday.short}
            </span>
          ))}
        </div>
        <div className='flex min-h-[26.5rem] flex-1 flex-col' onPointerDownCapture={onPointerDownCapture}>
          <MonthTrack
            month={month}
            today={today}
            selectedDate={selectedDate}
            pick={vacationPick}
            onMonthChange={setMonth}
            onSelect={onSelect}
          />
        </div>
      </section>
    </main>
  );
}
