import { memo } from 'react';

import { parseCivilDate } from '@/domain/civilDate';
import type { DayState } from '@/domain/schedule';
import type { ShiftColor } from '@/domain/types';
import type { PickMark } from '@/domain/vacationPick';
import { compactName, type HourFormat } from '@/lib/format';

import { dayColor, describeDay, VACATION_LABEL, VACATION_SHORT_LABEL } from './dayDescription';

interface DayCellProps {
  day: DayState;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  /** Its place in the vacations being chosen. */
  mark: PickMark | null;
  editing: boolean;
  /** While choosing vacations a touch picks dates, so it never promises details. */
  picking: boolean;
  tabbable: boolean;
  vacationColor: ShiftColor;
  hourFormat: HourFormat;
  onSelect: (date: string) => void;
}

/** The plus sign leaves room for little more than "Noche". */
const EXTRA_LENGTH = 5;
const MAX_DOTS = 2;

const MARK_LABELS: Record<PickMark, string | null> = { start: 'Inicio', end: 'Fin', single: '1 día', middle: null };

const MARK_DESCRIPTIONS: Record<PickMark, string> = {
  start: 'Inicio de las vacaciones que estás eligiendo.',
  end: 'Fin de las vacaciones que estás eligiendo.',
  single: '1 día, inicio y fin de las vacaciones que estás eligiendo.',
  middle: 'Dentro de las vacaciones que estás eligiendo.',
};

/** Whole pixels keep the dot round. A rotation starts (left corner) or ends (right corner). Inside the curve of the card and clear of the disc of today. */
const ROTATION_DOT =
  'absolute top-(--dot-inset) size-[5px] rounded-full bg-current [--dot-inset:min(0.25rem,5.25px)] max-[22rem]:size-[4px] md:[--dot-inset:0.5rem]';

/**
 * Today is a filled disc, always the reverse of what surrounds it. It is larger than the box
 * of the other numbers, and the negative margin gives that back, so nothing around it moves.
 */
function numberStyle(isToday: boolean, filled: boolean, inMonth: boolean): string {
  if (!isToday) return `size-[min(1.5rem,6.9vw)] ${inMonth ? 'font-semibold' : 'font-medium'}`;
  return `size-[min(1.75rem,7.9vw)] -my-[min(0.125rem,0.5vw)] font-bold ${filled ? 'day-today-on-shift' : 'bg-accent text-surface'}`;
}

function DayCellView({
  day, inMonth, isToday, isSelected, mark, editing, picking, tabbable, vacationColor, hourFormat, onSelect,
}: DayCellProps) {
  const { primary } = day;
  const color = mark ? vacationColor : dayColor(day, vacationColor);
  const description = describeDay(day, isToday, hourFormat);
  const label = mark ? `${description} ${MARK_DESCRIPTIONS[mark]}` : description;
  const markLabel = mark ? MARK_LABELS[mark] : null;

  return (
    <div role='gridcell' aria-selected={isSelected || mark !== null} className='min-w-0'>
      <button
        type='button'
        data-date={day.date}
        data-soft={inMonth ? undefined : ''}
        data-selected={isSelected || editing ? '' : undefined}
        data-pick-mark={mark ?? undefined}
        tabIndex={tabbable ? 0 : -1}
        aria-current={isToday ? 'date' : undefined}
        aria-label={isSelected && !picking ? `${label} Toca otra vez para ver los detalles.` : label}
        onClick={() => onSelect(day.date)}
        className='day-tile relative flex h-full w-full flex-col gap-(--day-seam) rounded-tile'
      >
        <span
          data-shift={color ?? 'none'}
          className={`shift-fade day-room relative flex min-h-0 w-full flex-1 flex-col items-center rounded-tile shift-surface ${day.extras.length > 0 ? 'rounded-b-seam' : 'day-room-extra'}`}
        >
          <span
            data-day-number
            className={`grid shrink-0 place-items-center rounded-full font-display text-[length:min(1rem,4.4vw)] leading-none tabular-nums ${numberStyle(isToday, color !== null, inMonth)}`}
          >
            {parseCivilDate(day.date).day}
          </span>
          <span className='max-h-1 flex-1' />
          <span
            data-slot='primary'
            className={`block h-4 w-full shrink-0 truncate text-center text-[length:min(0.75rem,3.25vw)] leading-4 md:h-5 md:text-sm md:leading-5 ${inMonth ? 'font-semibold' : 'font-medium'}`}
          >
            {markLabel ? (
              <span key={markLabel} className='pop day-today-on-shift inline-block rounded-full px-[min(0.3125rem,1.2vw)]'>
                {markLabel}
              </span>
            ) : null}
            {mark === 'middle' || (!mark && primary.kind === 'vacation') ? (
              <>
                <span className='lg:hidden'>{VACATION_SHORT_LABEL}</span>
                <span className='hidden lg:inline'>{VACATION_LABEL}</span>
              </>
            ) : null}
            {!mark && (primary.kind === 'manual' || primary.kind === 'rotation') ? compactName(primary.type) : null}
          </span>
          {day.rotationStarts ? <span data-mark='start' className={`${ROTATION_DOT} left-(--dot-inset)`} /> : null}
          {day.rotationEnds ? <span data-mark='end' className={`${ROTATION_DOT} right-(--dot-inset)`} /> : null}
        </span>
        {day.extras.length > 0 ? <ExtraPiece day={day} /> : null}
      </button>
    </div>
  );
}

/** The lower part of the card, cut from it by a thin seam and wearing the color of the extra. */
function ExtraPiece({ day: { extras } }: { day: DayState }) {
  const [first] = extras;
  if (!first) return null;
  const several = extras.length > 1;
  const name = compactName(first.type);
  return (
    <span
      data-slot='extras'
      data-shift={several ? 'none' : first.type.color}
      className='shift-fade shift-surface flex h-(--day-extra) w-full shrink-0 items-center justify-center gap-[min(0.25rem,0.9vw)] rounded-t-seam rounded-b-tile text-[length:min(0.6875rem,3vw)] leading-none font-semibold whitespace-nowrap'
    >
      {several ? `+${extras.length}` : `+${name.length <= EXTRA_LENGTH ? name : `${name.slice(0, 3)}.`}`}
      {several ? (
        <span className='flex gap-0.5'>
          {extras.slice(0, MAX_DOTS).map(({ extra, type }) => (
            <span key={extra.id} data-shift={type.color} className='size-[min(0.5rem,2.1vw)] rounded-full border border-on-shift bg-shift' />
          ))}
        </span>
      ) : null}
    </span>
  );
}

export const DayCell = memo(DayCellView);
