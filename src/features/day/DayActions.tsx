import {
  IconArrowBackUp, IconCalendarPlus, IconCalendarX, IconPencil, IconPlus, IconStack2, IconUmbrella,
} from '@tabler/icons-react';
import { useState } from 'react';

import { navigate, ROUTES } from '@/app/router';
import { ActionRow } from '@/components/ActionRow';
import { Button } from '@/components/Button';
import { SequenceStrip } from '@/components/SequenceStrip';
import { useSheetClose } from '@/components/Sheet';
import { removeManualShift, type ChangeOptions, type Undo } from '@/data/repository';
import type { DayState } from '@/domain/schedule';
import { cycleIndexOn } from '@/domain/rotation';
import { formatRange, formatShortDate } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { FinishRotationSheet } from '../rotations/FinishRotationSheet';
import type { DayView } from './DaySheet';

interface DayActionsProps {
  day: DayState;
  busy: boolean;
  onView: (view: DayView) => void;
  onSave: (action: (options?: ChangeOptions) => Promise<Undo>, message: string) => Promise<void>;
}

export function DayActions({ day, busy, onView, onSave }: DayActionsProps) {
  const close = useSheetClose();
  const openSheet = useUiStore((state) => state.openSheet);
  const pickVacation = useUiStore((state) => state.pickVacation);
  const [finishing, setFinishing] = useState(false);
  const { date, primary, rotationShift, manualType } = day;
  const { typesById } = useSchedule();
  const resolved = rotationShift?.resolved ?? null;

  return (
    <>
      <section aria-label='Acciones de este día' className='grid grid-cols-1 gap-2'>
        <div className='flex flex-wrap gap-2'>
          <Button variant='primary' icon={IconPencil} className='flex-[1_1_9rem] px-3!' onClick={() => onView({ name: 'manual' })}>
            {primary.kind === 'none' && !manualType ? 'Poner turno' : 'Cambiar turno'}
          </Button>
          <Button icon={IconPlus} aria-label='Agregar adicional' className='flex-[1_1_9rem] px-3!' onClick={() => onView({ name: 'extra', extraId: null })}>
            Adicional
          </Button>
        </div>
        {manualType ? (
          <div className='-mx-2'>
            <ActionRow
              icon={IconArrowBackUp}
              label={rotationShift ? 'Volver al turno de la rotación' : 'Quitar el turno'}
              detail={`Se quita ${manualType.name}, que pusiste a mano`}
              disabled={busy}
              onClick={() => void onSave((options) => removeManualShift(date, options), 'Turno manual quitado')}
            />
          </div>
        ) : null}
      </section>

      {resolved ? (
        <section>
          <h2 className='font-semibold'>Tu rotación</h2>
          <p className='mb-2 text-sm text-muted'>
            Desde el {formatShortDate(resolved.rotation.startDate)}
            {resolved.endDate ? ` hasta el ${formatShortDate(resolved.endDate)}` : ', sin fecha de fin'}
          </p>
          <SequenceStrip
            steps={resolved.rotation.steps}
            typesById={typesById}
            currentIndex={cycleIndexOn(resolved.rotation, date)}
          />
        </section>
      ) : null}

      {/* What is already on the day first, then what can be added, and what cuts a rotation short at the end. */}
      <section aria-label='Vacaciones y rotación' className='-mx-2 grid'>
        {primary.kind === 'vacation' ? (
          <ActionRow
            icon={IconUmbrella}
            label='Editar estas vacaciones'
            detail={formatRange(primary.vacation.startDate, primary.vacation.endDate)}
            onClick={() => close(() => openSheet({ type: 'vacation', ...primary.vacation }))}
          />
        ) : null}
        {resolved && day.rotationStarts ? (
          <ActionRow
            icon={IconPencil}
            label='Editar esta rotación'
            onClick={() =>
              close(() => openSheet({ type: 'rotation', id: resolved.rotation.id, startDate: resolved.rotation.startDate }))
            }
          />
        ) : null}
        {resolved ? (
          <ActionRow icon={IconStack2} label='Ver mis rotaciones' onClick={() => close(() => navigate(ROUTES.rotations))} />
        ) : null}
        {resolved && day.rotationStarts ? null : (
          <ActionRow
            icon={IconCalendarPlus}
            label='Crear una rotación desde este día'
            detail={resolved ? 'La actual terminará antes, y sus días se conservan' : undefined}
            onClick={() => close(() => openSheet({ type: 'rotation', id: null, startDate: date }))}
          />
        )}
        {primary.kind === 'vacation' ? null : (
          <ActionRow
            icon={IconUmbrella}
            label='Agregar vacaciones'
            detail='Desde este día. Después tocas el último'
            onClick={() => close(() => pickVacation(date))}
          />
        )}
        {resolved && resolved.endDate !== date ? (
          <ActionRow
            icon={IconCalendarX}
            label='Terminar la rotación aquí'
            detail='Este será su último día'
            onClick={() => setFinishing(true)}
          />
        ) : null}
      </section>

      {finishing && resolved ? (
        <FinishRotationSheet
          rotation={resolved.rotation}
          endDate={date}
          onClose={() => setFinishing(false)}
          onDone={() => close()}
        />
      ) : null}
    </>
  );
}
