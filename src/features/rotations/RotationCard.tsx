import { useState } from 'react';

import { AutoHeight } from '@/components/AutoHeight';
import { SequenceStrip } from '@/components/SequenceStrip';
import type { CivilDate } from '@/domain/civilDate';
import { cycleIndexOn, cycleLength, positionAt, rotationStatus, type ResolvedRotation } from '@/domain/rotation';
import type { ShiftType } from '@/domain/types';
import { formatDays, formatShortDate } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';
import { useToday } from '@/state/useToday';

import { DeleteRotationSheet } from './DeleteRotationSheet';
import { FinishRotationSheet } from './FinishRotationSheet';

function endText({ endDate, endReason }: ResolvedRotation): string {
  if (endDate === null) return 'Sin fecha de fin';
  if (endReason === 'nextRotation') return `Hasta el ${formatShortDate(endDate)}, porque después empieza otra`;
  if (endReason === 'vacation') return `Hasta el ${formatShortDate(endDate)}, antes de tus vacaciones`;
  return `Hasta el ${formatShortDate(endDate)}`;
}

function positionText(
  { rotation }: ResolvedRotation,
  typesById: ReadonlyMap<string, ShiftType>,
  today: CivilDate,
): string {
  const position = positionAt(rotation.steps, cycleIndexOn(rotation, today));
  const name = typesById.get(position.typeId)?.name ?? '';
  return position.stepDays > 1 ? `${name}, ${position.dayInStep} de ${position.stepDays}` : name;
}

export function RotationCard({ resolved }: { resolved: ResolvedRotation }) {
  const { typesById } = useSchedule();
  const today = useToday();
  const openSheet = useUiStore((state) => state.openSheet);
  const [deleting, setDeleting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const { rotation } = resolved;
  const isCurrent = rotationStatus(resolved, today) === 'current';

  const actionClass = 'press min-h-11 rounded-control px-3 font-semibold';

  return (
    <article className='rounded-panel bg-surface p-4'>
      <AutoHeight>
        {isCurrent ? (
          <p className='mb-1 font-display text-xl leading-tight font-bold'>Hoy: {positionText(resolved, typesById, today)}</p>
        ) : null}
        <h3 className={isCurrent ? 'font-medium' : 'text-lg font-bold'}>Desde el {formatShortDate(rotation.startDate)}</h3>
        <p className='mb-3 text-sm text-muted'>
          {endText(resolved)}. Se repite cada {formatDays(cycleLength(rotation.steps))}.
        </p>
        <SequenceStrip
          steps={rotation.steps}
          typesById={typesById}
          currentIndex={isCurrent ? cycleIndexOn(rotation, today) : undefined}
        />
        <div className='mt-2 -mb-2 -ml-3 flex flex-wrap'>
          <button
            type='button'
            className={`${actionClass} text-accent`}
            onClick={() => openSheet({ type: 'rotation', id: rotation.id, startDate: rotation.startDate })}
          >
            Editar
          </button>
          {isCurrent && resolved.endDate !== today ? (
            <button type='button' className={`${actionClass} text-accent`} onClick={() => setFinishing(true)}>
              Terminar hoy
            </button>
          ) : null}
          <button type='button' className={`${actionClass} ml-auto text-danger`} onClick={() => setDeleting(true)}>
            Eliminar
          </button>
        </div>
      </AutoHeight>
      {deleting ? <DeleteRotationSheet resolved={resolved} onClose={() => setDeleting(false)} /> : null}
      {finishing ? <FinishRotationSheet rotation={rotation} endDate={today} onClose={() => setFinishing(false)} /> : null}
    </article>
  );
}
