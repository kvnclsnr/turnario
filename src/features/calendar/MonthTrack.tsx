import { animate, motion, useMotionValue, useReducedMotion, type PanInfo } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';

import { addDays, type CivilDate } from '@/domain/civilDate';
import { clampMonth, firstDayOfMonth, monthIndexOf, type MonthIndex } from '@/domain/monthGrid';
import type { VacationPick } from '@/domain/vacationPick';
import { SETTLE } from '@/lib/motion';
import { usePreferences, useSchedule } from '@/state/dataStore';

import { MonthGrid } from './MonthGrid';

const SWIPE_DISTANCE = 0.28;
const SWIPE_VELOCITY = 350;

interface MonthTrackProps {
  month: MonthIndex;
  today: CivilDate;
  selectedDate: CivilDate | null;
  pick: VacationPick | null;
  onMonthChange: (month: MonthIndex) => void;
  onSelect: (date: CivilDate) => void;
}

const KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/**
 * Three months side by side. When the month changes, from a swipe, a button or the
 * keyboard, the track is shifted so nothing jumps and then settles in place. That makes
 * it possible to interrupt the movement at any time. After a jump of several months, the one
 * that was on screen stays next to the new one until it is out of sight.
 */
export function MonthTrack({ month, today, selectedDate, pick, onMonthChange, onSelect }: MonthTrackProps) {
  const schedule = useSchedule();
  const { weekStart, hourFormat, vacationColor } = usePreferences();
  const reducedMotion = useReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const shownMonth = useRef(month);
  const releaseVelocity = useRef(0);
  const dragged = useRef(false);
  const pendingFocus = useRef<CivilDate | null>(null);
  const [current, setCurrent] = useState(month);
  const [from, setFrom] = useState<MonthIndex | null>(null);
  // Passing months quickly: the one before is still on its way out, one place further.
  const [trail, setTrail] = useState<MonthIndex | null>(null);
  if (current !== month) {
    setCurrent(month);
    setFrom(Math.abs(month - current) > 1 && !reducedMotion ? current : null);
    const step = Math.abs(month - current) === 1 && from === null ? month - current : 0;
    // Only when what is moving goes the same way.
    setTrail(step !== 0 && Math.sign(x.get()) === step ? month - 2 * step : null);
  }
  const leaving = useRef(false);
  const previous = from !== null && from < month ? from : month - 1;
  const following = from !== null && from > month ? from : month + 1;
  const places: [month: MonthIndex, place: number][] = [[previous, -1], [month, 0], [following, 1]];
  if (trail !== null) places.push([trail, trail - month]);

  const settle = useCallback(
    (velocity: number) =>
      animate(x, 0, {
        ...SETTLE,
        velocity,
        // Only when there is one: React keeps a change to the same value for the next render,
        // where it would remove the month of the next jump.
        onComplete: () => {
          if (!leaving.current) return;
          setFrom(null);
          setTrail(null);
        },
      }),
    [x],
  );

  useEffect(() => {
    viewport.current?.setAttribute('data-calendar-ready', '');
    return () => x.stop();
  }, [x]);

  /** Touching the track stops it, and only a drag would set it going again. */
  const resumeAfterTouch = () => {
    const resume = () => {
      window.removeEventListener('pointerup', resume);
      window.removeEventListener('pointercancel', resume);
      if (!dragged.current && x.get() !== 0) settle(0);
    };
    window.addEventListener('pointerup', resume);
    window.addEventListener('pointercancel', resume);
  };

  useLayoutEffect(() => {
    leaving.current = from !== null || trail !== null;
  }, [from, trail]);

  useLayoutEffect(() => {
    const delta = month - shownMonth.current;
    shownMonth.current = month;
    const target = pendingFocus.current;
    if (target) {
      pendingFocus.current = null;
      focusDate(viewport.current, target);
    }
    if (delta === 0) return;
    const width = viewport.current?.offsetWidth ?? 0;
    // The speed of the finger, or the one it already had from a change that was not over.
    const velocity = releaseVelocity.current || x.getVelocity();
    releaseVelocity.current = 0;
    if (reducedMotion) {
      x.set(0);
      return;
    }
    const reach = trail === null ? width : 2 * width;
    x.set(Math.max(-reach, Math.min(reach, x.get() + Math.sign(delta) * width)));
    settle(velocity);
  }, [month, reducedMotion, settle, trail, x]);

  const onDragEnd = (_event: unknown, info: PanInfo) => {
    window.setTimeout(() => {
      dragged.current = false;
    }, 0);
    const width = viewport.current?.offsetWidth ?? 1;
    const far = Math.abs(info.offset.x) > width * SWIPE_DISTANCE;
    const fast = Math.abs(info.velocity.x) > SWIPE_VELOCITY && Math.abs(info.offset.x) > 12;
    const target = clampMonth(info.offset.x < 0 ? following : previous);
    if ((far || fast) && target !== month) {
      releaseVelocity.current = info.velocity.x;
      onMonthChange(target);
    } else {
      settle(info.velocity.x);
    }
  };

  const onClickCapture = (event: MouseEvent) => {
    if (dragged.current) event.stopPropagation();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const from = event.target instanceof HTMLElement ? event.target.dataset.date : undefined;
    if (!from) return;
    const step = KEY_STEPS[event.key];
    if (step !== undefined) {
      event.preventDefault();
      const next = addDays(from, step);
      const nextMonth = monthIndexOf(next);
      if (nextMonth === month) {
        focusDate(viewport.current, next);
      } else {
        pendingFocus.current = next;
        onMonthChange(nextMonth);
      }
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      const nextMonth = month + (event.key === 'PageUp' ? -1 : 1);
      pendingFocus.current = firstDayOfMonth(nextMonth);
      onMonthChange(nextMonth);
    }
  };

  const tabbableDate =
    [selectedDate, pick?.startDate, pick?.endDate, today].find((date) => date && monthIndexOf(date) === month) ?? firstDayOfMonth(month);

  return (
    <div ref={viewport} className='relative -mx-3 min-h-0 flex-1 overflow-x-clip py-1'>
      <motion.div
        className='absolute inset-x-0 inset-y-1'
        style={{ x, touchAction: 'pan-y' }}
        drag='x'
        dragDirectionLock
        dragMomentum={false}
        onPointerDown={resumeAfterTouch}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={onDragEnd}
        onClickCapture={onClickCapture}
        onKeyDown={onKeyDown}
      >
        {places.map(([item, place]) => (
          <div
            key={item}
            inert={item !== month}
            data-active-month={item === month || undefined}
            className='absolute inset-y-0 w-full px-3'
            style={{ left: `${place * 100}%` }}
          >
            <MonthGrid
              month={item}
              schedule={schedule}
              today={today}
              weekStart={weekStart}
              hourFormat={hourFormat}
              selectedDate={selectedDate}
              pick={pick}
              vacationColor={vacationColor}
              tabbableDate={item === month ? tabbableDate : null}
              onSelect={onSelect}
            />
          </div>
        ))}
      </motion.div>
    </div>
  );
}

function focusDate(root: HTMLElement | null, date: CivilDate): void {
  root?.querySelector<HTMLElement>(`[data-active-month] [data-date='${date}']`)?.focus({ preventScroll: true });
}
