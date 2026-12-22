import { useState } from 'react';

import { AutoHeight } from '@/components/AutoHeight';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { ErrorNote, InfoNote } from '@/components/Notes';
import { Reveal } from '@/components/Reveal';
import { ShiftIconView } from '@/components/ShiftTag';
import { Sheet, useSheetClose } from '@/components/Sheet';
import { removeVacation, saveVacation, type ChangeOptions, type Undo } from '@/data/repository';
import { describeError } from '@/data/errors';
import { addDays, daysBetween, type CivilDate } from '@/domain/civilDate';
import type { Vacation } from '@/domain/types';
import { assertVacation } from '@/domain/validation';
import { capitalize, formatDays, formatLongDate } from '@/lib/format';
import { useSchedule, useVacationLook } from '@/state/dataStore';
import { perform } from '@/state/perform';
import { useUiStore } from '@/state/uiStore';

interface VacationSheetProps {
  id: string | null;
  startDate: CivilDate;
  endDate: CivilDate;
  onClose: () => void;
}

/** Last look at the range before saving. The same panel edits an existing period. */
export function VacationSheet({ id, onClose, ...initial }: VacationSheetProps) {
  const look = useVacationLook();
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const dirty = id !== null && (startDate !== initial.startDate || endDate !== initial.endDate);
  const total = daysBetween(startDate, endDate) + 1;
  const setVacationRange = useUiStore((state) => state.setVacationRange);

  // One field never moves the other. A new period also changes on the calendar behind, so
  // going back finds what was corrected here.
  const change = (start: CivilDate, end: CivilDate) => {
    setStartDate(start);
    setEndDate(end);
    if (id === null && start <= end) setVacationRange(start, end);
  };

  return (
    <Sheet
      title={id === null ? 'Agregar vacaciones' : 'Editar vacaciones'}
      onClose={onClose}
      dirty={dirty}
      footer={<VacationActions id={id} startDate={startDate} endDate={endDate} />}
    >
      <div className='grid grid-cols-1 gap-4'>
        <div data-shift={look.color} className='flex items-center gap-3 rounded-panel bg-shift p-4 text-on-shift'>
          <ShiftIconView type={look} className='size-9' />
          <div className='min-w-0 flex-1'>
            <AutoHeight>
              <p className='text-2xl font-bold'>{total > 0 ? formatDays(total) : 'Revisa las fechas'}</p>
              <p className='mt-0.5'>
                {total < 1
                  ? 'El inicio va después del fin.'
                  : total === 1
                    ? `${capitalize(formatLongDate(startDate))}, inicio y fin`
                    : `Del ${formatLongDate(startDate)} al ${formatLongDate(endDate)}`}
              </p>
            </AutoHeight>
          </div>
        </div>
        <div>
          <div className='grid gap-4 sm:grid-cols-2'>
            <DateField label='Primer día' value={startDate} onChange={(date) => change(date, endDate)} />
            <DateField label='Último día' value={endDate} min={startDate} onChange={(date) => change(startDate, date)} />
          </div>
          <Reveal>
            {total > 0 ? (
              <div className='pt-4'>
                <ReturnNote endDate={endDate} />
              </div>
            ) : null}
          </Reveal>
        </div>
      </div>
    </Sheet>
  );
}

function ReturnNote({ endDate }: { endDate: CivilDate }) {
  const schedule = useSchedule();
  const back = addDays(endDate, 1);
  const shift = schedule.dayAt(back).rotationShift;
  return (
    <InfoNote>
      {shift
        ? `Tu rotación sigue contando mientras descansas. Al volver, el ${formatLongDate(back)}, te toca ${shift.type.name}.`
        : 'Tus turnos de esos días quedan guardados y vuelven a verse si quitas las vacaciones.'}
    </InfoNote>
  );
}

/** What would stop the save, said before trying. */
function findProblem(draft: Omit<Vacation, 'id'>, vacations: readonly Vacation[], id: string | null): string | null {
  try {
    assertVacation(draft, vacations, id);
    return null;
  } catch (error) {
    return describeError(error);
  }
}

function VacationActions({ id, startDate, endDate }: Pick<VacationSheetProps, 'id' | 'startDate' | 'endDate'>) {
  const close = useSheetClose();
  const cancelVacationPick = useUiStore((state) => state.cancelVacationPick);
  const { data } = useSchedule();
  const problem = findProblem({ startDate, endDate }, data.vacations, id);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const run = async (action: (options?: ChangeOptions) => Promise<Undo>, message: string) => {
    setBusy(true);
    const failure = await perform(action, message);
    setBusy(false);
    setError(failure);
    if (failure !== null) return;
    setDone(true);
    close(cancelVacationPick);
  };

  return (
    <div className='grid grid-cols-1 gap-2'>
      {/* While saving and once saved, the new period would be found crossing itself. */}
      <ErrorNote key={attempts} message={busy || done ? null : (problem ?? error)} />
      <Button
        variant='primary'
        wide
        disabled={busy || done}
        onClick={() => {
          // The reason is already on screen. Showing it again also announces it again.
          if (problem) setAttempts(attempts + 1);
          else void run((options) => saveVacation({ startDate, endDate }, id, options), 'Vacaciones guardadas');
        }}
      >
        Guardar vacaciones
      </Button>
      {id !== null ? (
        <Button variant='danger' wide disabled={busy} onClick={() => void run((options) => removeVacation(id, options), 'Vacaciones eliminadas')}>
          Eliminar vacaciones
        </Button>
      ) : (
        <div className='grid grid-cols-2 gap-2'>
          <Button disabled={busy} onClick={() => close()}>
            Corregir fechas
          </Button>
          <Button disabled={busy} onClick={() => close(cancelVacationPick)}>
            Cancelar
          </Button>
        </div>
      )}
    </div>
  );
}
