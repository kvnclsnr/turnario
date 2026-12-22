import { addDays, parseCivilDate } from '@/domain/civilDate';
import { cycleIndexOn, cycleLength, positionAt } from '@/domain/rotation';
import type { RotationDraft, ShiftType } from '@/domain/types';
import { compactName, formatDayAndMonth } from '@/lib/format';

interface RotationPreviewProps {
  draft: RotationDraft;
  typesById: ReadonlyMap<string, ShiftType>;
}

const PREVIEW_DAYS = 14;

/** First two weeks, drawn like the calendar so the result is easy to recognize. */
export function RotationPreview({ draft, typesById }: RotationPreviewProps) {
  if (cycleLength(draft.steps) === 0) return null;
  const days = Array.from({ length: PREVIEW_DAYS }, (_, index) => {
    const date = addDays(draft.startDate, index);
    const active = draft.manualEnd === null || date <= draft.manualEnd;
    const { typeId } = positionAt(draft.steps, cycleIndexOn(draft, date));
    return { date, type: active ? typesById.get(typeId) : undefined };
  });

  return (
    <ol className='grid grid-cols-7 gap-1'>
      {days.map(({ date, type }, index) => (
        <li
          key={index}
          data-shift={type?.color}
          className={`shift-fade min-w-0 rounded-tile bg-shift py-1.5 text-center ${type ? 'text-on-shift' : 'text-muted'}`}
        >
          <span className='block text-[length:min(0.75rem,3.2vw)] leading-tight'>
            <span className='sr-only'>{formatDayAndMonth(date)}: </span>
            <span aria-hidden>
              {formatDayAndMonth(date).slice(0, 3)}
              <span className='block font-display text-base font-semibold'>{parseCivilDate(date).day}</span>
            </span>
          </span>
          {type ? (
            <span
              className='block truncate px-0.5 text-[length:min(0.75rem,3.2vw)] leading-5 font-semibold'
            >
              {compactName(type)}
            </span>
          ) : (
            <span className='block text-xs leading-5'>Fin</span>
          )}
        </li>
      ))}
    </ol>
  );
}
