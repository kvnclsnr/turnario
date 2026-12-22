import type { RotationStep, ShiftType } from '@/domain/types';
import { formatDays } from '@/lib/format';

interface SequenceStripProps {
  steps: readonly RotationStep[];
  typesById: ReadonlyMap<string, ShiftType>;
  /** Day of the cycle to point out, counting from 0. */
  currentIndex?: number;
}

/** Above this the dots stop being countable at a glance and the text is enough. */
const MAX_DOTS = 7;

/** The rotation as a row of cards, each one as wide as the days it lasts. One dot per day. */
export function SequenceStrip({ steps, typesById, currentIndex }: SequenceStripProps) {
  const starts = steps.map((_, index) => steps.slice(0, index).reduce((total, step) => total + step.days, 0));
  return (
    <ol className='flex flex-wrap gap-1' aria-label='Orden de los turnos'>
      {steps.map((step, index) => {
        const type = typesById.get(step.typeId);
        if (!type) return null;
        const currentDay = currentIndex === undefined ? -1 : currentIndex - (starts[index] ?? 0);
        const isCurrent = currentDay >= 0 && currentDay < step.days;
        return (
          <li
            key={`${index}-${step.typeId}`}
            data-shift={type.color}
            aria-current={isCurrent ? 'step' : undefined}
            className='min-w-0 rounded-tile bg-shift px-2.5 py-2 text-on-shift'
            style={{ flex: `${step.days} 1 4.75rem` }}
          >
            <span className='block truncate font-display leading-tight font-bold'>{type.name}</span>
            <span className='block text-xs leading-tight'>{formatDays(step.days)}</span>
            {step.days <= MAX_DOTS ? (
              <span className='mt-1.5 flex h-2.5 items-center gap-1' aria-hidden>
                {Array.from({ length: step.days }, (_, day) => (
                  <span
                    key={day}
                    className={`rounded-full border-current ${day === currentDay ? 'size-2.5 bg-current' : 'size-1.5 border bg-transparent'}`}
                  />
                ))}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
