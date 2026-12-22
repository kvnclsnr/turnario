import { IconCalendarPlus, IconPencil, IconPlus } from '@tabler/icons-react';
import { useEffect } from 'react';

import { AutoHeight } from '@/components/AutoHeight';
import { Reveal } from '@/components/Reveal';
import { ShiftDial } from '@/components/ShiftDial';
import { ShiftIconView } from '@/components/ShiftTag';
import { Swap } from '@/components/Swap';
import type { CivilDate } from '@/domain/civilDate';
import type { DayState } from '@/domain/schedule';
import { mainTypeOf, shiftSpan } from '@/domain/shiftClock';
import { allFinished } from '@/domain/todayShifts';
import type { ShiftIcon } from '@/domain/types';
import { capitalize, formatHours, formatLongDate } from '@/lib/format';
import { syncThemeColor } from '@/lib/theme';
import { usePreferences, useSchedule, useVacationLook } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';
import { useNowMinutes } from '@/state/useNowMinutes';

import { dayColor, primaryName } from './dayDescription';
import { ShiftChoices } from './ShiftChoices';
import { plannedText, statusText, vacationText } from './todayTexts';
import { useShownShift } from './useShownShift';
import { WhatsNext } from './WhatsNext';

/** A long word would be cut in two at the usual size. */
const titleSize = (name: string) =>
  name.split(' ').some((word) => word.length > 10) ? 'text-[length:min(1.875rem,8.25vw)]' : 'text-[length:min(2.5rem,11.5vw)]';

/** Always about today, whatever month is on screen. It wears the color of the shift on show. */
export function TodayHeader({ today }: { today: CivilDate }) {
  const schedule = useSchedule();
  const { hourFormat, theme } = usePreferences();
  const now = useNowMinutes();
  const day = schedule.dayAt(today);
  const vacation = useVacationLook();
  const { shifts, shown, choose } = useShownShift(today, now);
  const color = shown?.type.color ?? dayColor(day, vacation.color) ?? 'none';
  // Without work, a rest day can still have hours of its own.
  const type = shown?.type ?? mainTypeOf(day);
  const hours = type ? formatHours(type, hourFormat) : null;
  const name = shown?.type.name ?? primaryName(day) ?? 'Sin turno';
  const status = shown ? statusText(shown, shifts.length > 1 && allFinished(shifts), hourFormat) : null;

  useEffect(() => syncThemeColor(), [color, theme]);

  return (
    <header
      data-shift={color}
      data-top-surface
      className='shift-fade header-room [--time-color:0s] flex flex-col justify-center bg-shift px-5 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-9 text-on-shift md:rounded-sheet md:p-6'
    >
      <AutoHeight>
        <div className='flex items-center gap-3'>
          <div className='min-w-0 flex-1'>
            {/* The ring and the row below follow this height instead of jumping to their new place. */}
            <AutoHeight>
              <div className='flex min-h-[min(5.75rem,29vw)] flex-col justify-center'>
                <p className='font-medium'>{capitalize(formatLongDate(today))}</p>
                <Swap id={shown?.key ?? name}>
                  <h1 className={`${titleSize(name)} leading-[1.05] font-bold tracking-tight break-words`}>
                    <span className='sr-only'>Hoy: </span>
                    {name}
                  </h1>
                  {hours ? <p className='mt-1 font-medium'>{hours}</p> : null}
                  {/* The minutes go by in place. Only a new stage is a change. */}
                  <Swap id={shown?.status.kind ?? 'none'}>{status ? <p className='mt-0.5 text-sm'>{status}</p> : null}</Swap>
                </Swap>
                {!shown && vacationText(day) ? <p className='mt-1 font-medium'>{vacationText(day)}</p> : null}
              </div>
            </AutoHeight>
          </div>
          <ShiftDial
            span={type ? shiftSpan(type) : null}
            untimed={shown !== null && shown.span === null}
            now={now}
            className='size-[min(5.75rem,29vw)]'
          >
            <Swap id={shown?.key ?? name} as='span' pop>
              {shown ? (
                <ShiftIconView type={shown.type} className='size-[min(2.25rem,11.25vw)]' />
              ) : (
                <DayIcon day={day} vacationIcon={vacation.icon} />
              )}
            </Swap>
          </ShiftDial>
        </div>

        <Reveal>
          {shown && shifts.length > 1 ? <ShiftChoices shifts={shifts} shownKey={shown.key} onChoose={choose} /> : null}
        </Reveal>
        <Reveal>
          {!shown && day.primary.kind === 'none' ? <EmptyActions today={today} hasRotation={schedule.rotations.length > 0} /> : null}
        </Reveal>
        <WhatsNext today={today} planned={shown ? plannedText(day) : null} withDetails={shifts.length > 1} />
      </AutoHeight>
    </header>
  );
}

function DayIcon({ day, vacationIcon }: { day: DayState; vacationIcon: ShiftIcon }) {
  if (day.primary.kind === 'vacation') return <ShiftIconView type={{ icon: vacationIcon }} className='size-[min(2.25rem,11.25vw)]' />;
  if (day.primary.kind === 'none') return <IconCalendarPlus className='size-[min(2.25rem,11.25vw)]' stroke={1.75} />;
  return <ShiftIconView type={day.primary.type} className='size-[min(2.25rem,11.25vw)]' />;
}

function EmptyActions({ today, hasRotation }: { today: CivilDate; hasRotation: boolean }) {
  const openSheet = useUiStore((state) => state.openSheet);
  const buttonClass = 'press inline-flex min-h-12 items-center gap-1.5 rounded-control px-4 font-semibold';
  return (
    <div className='mt-3'>
      {hasRotation ? null : <p className='mb-3 max-w-[30ch]'>Di cómo se repiten tus turnos y el calendario se llena solo.</p>}
      <div className='flex flex-wrap gap-2'>
        {hasRotation ? null : (
          <button
            type='button'
            className={`${buttonClass} bg-accent text-surface`}
            onClick={() => openSheet({ type: 'rotation', id: null, startDate: today })}
          >
            <IconPlus className='size-5' stroke={2.25} aria-hidden />
            Crear mi rotación
          </button>
        )}
        <button
          type='button'
          className={`${buttonClass} bg-surface text-ink`}
          onClick={() => openSheet({ type: 'day', date: today, view: 'manual' })}
        >
          <IconPencil className='size-5' aria-hidden />
          Poner turno
        </button>
      </div>
    </div>
  );
}
