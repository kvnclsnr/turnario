import { useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { Reveal } from '@/components/Reveal';
import { Slides } from '@/components/Slides';
import { TimeField } from '@/components/TimeField';
import type { ShiftTypeDraft } from '@/domain/types';
import { endsNextDay } from '@/lib/format';

type Hours = Pick<ShiftTypeDraft, 'startTime' | 'endTime'>;

interface HoursFieldProps extends Hours {
  onChange: (hours: Hours) => void;
}

/** What the hours mean, when it is not obvious. */
function noteOf({ startTime, endTime }: Hours): string | null {
  if (startTime === null || endTime === null) return null;
  if (endsNextDay(startTime, endTime)) return 'Termina al día siguiente.';
  return startTime === endTime ? 'Empieza y termina a la misma hora, así que no se calcula cuánto dura.' : null;
}

export function HoursField({ startTime, endTime, onChange }: HoursFieldProps) {
  const box = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const hasHours = startTime !== null || endTime !== null;
  // While they leave, the fields keep the hours they had.
  const [shown, setShown] = useState<Hours>({ startTime, endTime });
  if (hasHours && (shown.startTime !== startTime || shown.endTime !== endTime)) setShown({ startTime, endTime });
  const note = noteOf(shown);

  // The button that was used is gone, so the focus moves to what replaced it.
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    box.current?.querySelector<HTMLElement>(`[data-hours='${hasHours}'] button`)?.focus({ preventScroll: true });
  }, [hasHours]);

  const replace = (hours: Hours) => {
    moveFocus.current = box.current?.contains(document.activeElement) ?? false;
    onChange(hours);
  };

  return (
    <div ref={box}>
      <Slides
        axis='y'
        selected={String(hasHours)}
        slides={[
          {
            id: 'false',
            content: (
              <div data-hours='false'>
                <Button onClick={() => replace({ startTime: '06:00', endTime: '18:00' })}>Agregar horario</Button>
                <p className='mt-1.5 text-sm text-muted'>Opcional. Lo verás en el turno de hoy.</p>
              </div>
            ),
          },
          {
            id: 'true',
            content: (
              <fieldset data-hours='true'>
                <legend className='sr-only'>Horario</legend>
                <div className='grid grid-cols-2 gap-3'>
                  <TimeField label='Empieza' value={shown.startTime ?? '06:00'} onChange={(time) => onChange({ startTime: time, endTime })} />
                  <TimeField label='Termina' value={shown.endTime ?? '18:00'} onChange={(time) => onChange({ startTime, endTime: time })} />
                </div>
                <Reveal id={note ?? undefined}>{note ? <p className='pt-2 text-sm text-muted'>{note}</p> : null}</Reveal>
                <Button variant='quiet' className='mt-2 -ml-4' onClick={() => replace({ startTime: null, endTime: null })}>
                  Quitar horario
                </Button>
              </fieldset>
            ),
          },
        ]}
      />
    </div>
  );
}
