import { memo, useMemo } from 'react';

import type { CivilDate } from '@/domain/civilDate';
import { buildMonthGrid, monthIndexOf, yearOf, type MonthIndex, type WeekStart } from '@/domain/monthGrid';
import type { Schedule } from '@/domain/schedule';
import type { ShiftColor } from '@/domain/types';
import { pickMark, type VacationPick } from '@/domain/vacationPick';
import { formatMonthName, type HourFormat } from '@/lib/format';

import { DayCell } from './DayCell';

interface MonthGridProps {
  month: MonthIndex;
  schedule: Schedule;
  today: CivilDate;
  weekStart: WeekStart;
  hourFormat: HourFormat;
  selectedDate: CivilDate | null;
  pick: VacationPick | null;
  vacationColor: ShiftColor;
  /** The one day reachable with Tab. Arrow keys move from there. */
  tabbableDate: CivilDate | null;
  onSelect: (date: CivilDate) => void;
}

/** The end being changed, whose card wears the ring of a chosen day. */
function isEdited(pick: VacationPick | null, date: CivilDate): boolean {
  if (pick?.editing === 'start') return date === pick.startDate;
  return pick?.editing === 'end' && date === pick.endDate;
}

function MonthGridView({
  month, schedule, today, weekStart, hourFormat, selectedDate, pick, vacationColor, tabbableDate, onSelect,
}: MonthGridProps) {
  const weeks = useMemo(
    () => buildMonthGrid(month, weekStart).map((week) => week.map((date) => schedule.dayAt(date))),
    [month, weekStart, schedule],
  );

  return (
    <div
      role='grid'
      aria-label={`${formatMonthName(month)} ${yearOf(month)}`}
      className='grid h-full grid-rows-[repeat(6,minmax(0,1fr))] gap-y-[0.3125rem]'
    >
      {weeks.map((week) => (
        <div role='row' key={week[0]?.date} className='grid grid-cols-[repeat(7,minmax(0,1fr))] gap-x-[min(0.375rem,1.3vw)]'>
          {week.map((day) => (
            <DayCell
              key={day.date}
              day={day}
              inMonth={monthIndexOf(day.date) === month}
              isToday={day.date === today}
              isSelected={day.date === selectedDate}
              mark={pickMark(pick, day.date)}
              editing={isEdited(pick, day.date)}
              picking={pick !== null}
              vacationColor={vacationColor}
              tabbable={day.date === tabbableDate}
              hourFormat={hourFormat}
              onSelect={onSelect}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export const MonthGrid = memo(MonthGridView);
