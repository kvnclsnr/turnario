import { IconArrowBackUp } from '@tabler/icons-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/Button';
import { ErrorNote, InfoNote } from '@/components/Notes';
import { Sheet, useSheetClose } from '@/components/Sheet';
import { Swap } from '@/components/Swap';
import { TypeList } from '@/components/TypeList';
import { removeExtraShift, saveExtraShift, setManualShift, type ChangeOptions, type Undo } from '@/data/repository';
import type { CivilDate } from '@/domain/civilDate';
import { repeatsExtra, repeatsPrimary, repeatsRotation } from '@/domain/repeats';
import { capitalize, formatLongDate } from '@/lib/format';
import { useAvailableTypes, useSchedule } from '@/state/dataStore';
import { perform } from '@/state/perform';

import { DayActions } from './DayActions';
import { DayExtras } from './DayExtras';
import { DaySummary } from './DaySummary';

export type DayView = { name: 'summary' } | { name: 'manual' } | { name: 'extra'; extraId: string | null };

interface DaySheetProps {
  date: CivilDate;
  initialView?: 'manual';
  onClose: () => void;
}

export function DaySheet({ date, initialView, onClose }: DaySheetProps) {
  return (
    <Sheet title={capitalize(formatLongDate(date))} onClose={onClose}>
      <DayContent date={date} initialView={initialView ?? 'summary'} />
    </Sheet>
  );
}

function DayContent({ date, initialView }: { date: CivilDate; initialView: 'manual' | 'summary' }) {
  const close = useSheetClose();
  const { dayAt, typesById } = useSchedule();
  const day = dayAt(date);
  const types = useAvailableTypes();
  const [view, setView] = useState<DayView>(initialView === 'manual' ? { name: 'manual' } : { name: 'summary' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const heading = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  const shownView = useRef(view.name);

  // The button that was used is gone, so the focus moves to what replaced it.
  useEffect(() => {
    const returned = view.name === 'summary' && shownView.current !== 'summary';
    shownView.current = view.name;
    (returned ? summary : heading).current?.focus({ preventScroll: true });
  }, [view.name]);

  const save = async (action: (options?: ChangeOptions) => Promise<Undo>, message: string) => {
    setBusy(true);
    const problem = await perform(action, message);
    setBusy(false);
    setError(problem);
    if (problem === null) close();
  };

  // A view inside the panel comes from the side of what is further in, like the sections.
  const show = (content: ReactNode) => (
    <Swap id={view.name} order={view.name === 'summary' ? 0 : 1}>
      {content}
    </Swap>
  );

  if (view.name === 'summary') {
    return show(
      <div ref={summary} tabIndex={-1} className='grid grid-cols-1 gap-4 outline-none'>
        <div>
          <DaySummary day={day} />
          <DayExtras
            day={day}
            busy={busy}
            onEdit={(extraId) => setView({ name: 'extra', extraId })}
            onRemove={(extraId) => void save(() => removeExtraShift(extraId), 'Adicional eliminado')}
          />
        </div>
        <ErrorNote message={error} />
        <DayActions day={day} busy={busy} onView={setView} onSave={save} />
      </div>,
    );
  }

  const back = (
    <Button variant='quiet' icon={IconArrowBackUp} className='-ml-3 justify-self-start' onClick={() => setView({ name: 'summary' })}>
      Volver
    </Button>
  );

  if (view.name === 'manual') {
    return show(
      <div className='grid grid-cols-1 gap-3'>
        <h2 ref={heading} tabIndex={-1} className='text-lg font-semibold outline-none'>¿Qué turno tendrás este día?</h2>
        {day.primary.kind === 'vacation' ? (
          <InfoNote>Este día estás de vacaciones. El turno quedará guardado, pero no se verá mientras sigan ahí.</InfoNote>
        ) : null}
        <ErrorNote message={error} />
        <TypeList
          label='Turnos'
          types={types}
          selectedId={day.manualType?.id ?? null}
          disabled={busy}
          blockedReason={(type) => {
            if (!repeatsRotation(day, type, typesById)) return null;
            return day.manualType ? 'Es el de tu rotación. Para recuperarlo, quita el turno puesto a mano' : 'Ya te toca por tu rotación';
          }}
          onChoose={(type) => void save((options) => setManualShift(date, type.id, options), 'Turno guardado')}
        />
        {back}
      </div>,
    );
  }

  const editing = day.extras.find(({ extra }) => extra.id === view.extraId) ?? null;
  const workTypes = types.filter((type) => type.kind === 'work');
  return show(
    <div className='grid grid-cols-1 gap-3'>
      <h2 ref={heading} tabIndex={-1} className='text-lg font-semibold outline-none'>{editing ? 'Cambiar turno adicional' : '¿Qué turno vas a sumar?'}</h2>
      <ErrorNote message={error} />
      {workTypes.length === 0 ? (
        <InfoNote>No tienes turnos de trabajo. Crea uno en Ajustes, Turnos y vacaciones.</InfoNote>
      ) : null}
      <TypeList
        label='Turnos de trabajo'
        types={workTypes}
        selectedId={editing?.type.id ?? null}
        disabled={busy}
        blockedReason={(type) => {
          if (repeatsPrimary(day, type, typesById)) return 'Ya es tu turno principal este día';
          return repeatsExtra(day, type, typesById, view.extraId) ? 'Ya es un adicional de este día' : null;
        }}
        onChoose={(type) => void save(() => saveExtraShift(date, type.id, view.extraId), 'Adicional guardado')}
      />
      {editing ? (
        <Button
          variant='danger'
          disabled={busy}
          onClick={() => void save(() => removeExtraShift(editing.extra.id), 'Adicional eliminado')}
        >
          Eliminar adicional
        </Button>
      ) : null}
      {back}
    </div>,
  );
}
