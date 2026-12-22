import { IconCalendarPlus } from '@tabler/icons-react';

import { ShiftDial } from '@/components/ShiftDial';
import { ShiftIconView } from '@/components/ShiftTag';
import type { DayState } from '@/domain/schedule';
import { mainTypeOf, shiftSpan } from '@/domain/shiftClock';
import { formatHours, formatRange, formatShortDate } from '@/lib/format';
import { usePreferences, useVacationLook } from '@/state/dataStore';

import { dayColor, primaryName } from '../calendar/dayDescription';

/** Says where the shift comes from, so nobody wonders why a day looks different. */
function originText(day: DayState): string {
  const { rotationShift } = day;
  const planned = rotationShift ? rotationShift.type.name : null;
  switch (day.primary.kind) {
    case 'vacation': {
      const hidden = day.manualType?.name ?? planned;
      return hidden ? `Sin vacaciones te tocaría ${hidden}.` : 'No hay ningún turno debajo.';
    }
    case 'manual':
      if (!rotationShift) return 'Lo pusiste a mano.';
      return rotationShift.type.id === day.primary.type.id
        ? 'Lo pusiste a mano y coincide con tu rotación.'
        : `Lo pusiste a mano. En tu rotación sería ${rotationShift.type.name}.`;
    case 'rotation': {
      const position = rotationShift?.position;
      return position && position.stepDays > 1
        ? `De tu rotación, día ${position.dayInStep} de ${position.stepDays}.`
        : 'De tu rotación.';
    }
    default:
      return 'No hay nada programado para este día.';
  }
}

export function DaySummary({ day }: { day: DayState }) {
  const { hourFormat } = usePreferences();
  const vacation = useVacationLook();
  const { primary, rotationShift } = day;
  const type = mainTypeOf(day);
  const span = type ? shiftSpan(type) : null;
  const detail =
    primary.kind === 'vacation'
      ? formatRange(primary.vacation.startDate, primary.vacation.endDate)
      : type
        ? formatHours(type, hourFormat)
        : null;

  return (
    <section data-shift={dayColor(day, vacation.color) ?? 'none'} className={`shift-fade rounded-panel bg-shift p-4 text-on-shift ${day.extras.length > 0 ? 'rounded-b-seam' : ''}`}>
      <div className='flex items-center gap-3'>
        <div className='min-w-0 flex-1'>
          <h2 className='text-[length:min(1.875rem,8vw)] leading-tight font-bold tracking-tight break-words'>
            {primaryName(day) ?? 'Sin turno'}
          </h2>
          {detail ? <p className='font-medium'>{detail}</p> : null}
        </div>
        {span ? (
          <ShiftDial span={span} className='size-18'>
            {type ? <ShiftIconView type={type} className='size-7' /> : null}
          </ShiftDial>
        ) : null}
        {type && !span ? <ShiftIconView type={type} className='size-10' /> : null}
        {primary.kind === 'vacation' ? <ShiftIconView type={vacation} className='size-10' /> : null}
        {primary.kind === 'none' ? <IconCalendarPlus className='size-10 shrink-0' stroke={1.75} aria-hidden /> : null}
      </div>
      <p className='mt-2 text-sm'>{originText(day)}</p>
      {day.rotationStarts ? <p className='mt-1 text-sm'>Este día empieza una rotación.</p> : null}
      {day.rotationEnds && rotationShift ? (
        <p className='mt-1 text-sm'>
          Este día termina la rotación que empezó el {formatShortDate(rotationShift.resolved.rotation.startDate)}.
        </p>
      ) : null}
    </section>
  );
}
