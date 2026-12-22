import { useState } from 'react';

import { ConfirmSheet, type ConfirmAction } from '@/components/ConfirmSheet';
import { DateField } from '@/components/DateField';
import { addDays, maxDate, minDate, type CivilDate } from '@/domain/civilDate';
import type { ResolvedRotation } from '@/domain/rotation';
import type { RotationDraft } from '@/domain/types';
import { formatDays, formatShortDate } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { useToday } from '@/state/useToday';

interface PastChangeSheetProps {
  changedDays: number;
  draft: RotationDraft;
  /** Null when the rotation is new. */
  editing: ResolvedRotation | null;
  onSave: (from: CivilDate | null) => Promise<string | null>;
  onClose: () => void;
  onDone: () => void;
}

/** Shown only when saving would alter days that already passed. */
export function PastChangeSheet({ changedDays, draft, editing, onSave, onClose, onDone }: PastChangeSheetProps) {
  const today = useToday();
  const { rotations } = useSchedule();
  const next = editing ? rotations[rotations.indexOf(editing) + 1] : undefined;

  const min = editing ? maxDate(addDays(editing.rotation.startDate, 1), draft.startDate) : draft.startDate;
  const limits = [next ? addDays(next.rotation.startDate, -1) : null, draft.manualEnd].filter((date) => date !== null);
  const max = limits.reduce<CivilDate | undefined>((lowest, date) => (lowest ? minDate(lowest, date) : date), undefined);
  const canSplit = editing !== null && (max === undefined || min <= max);
  const [from, setFrom] = useState(() => maxDate(min, max ? minDate(today, max) : today));

  const actions: ConfirmAction[] = [
    {
      label: canSplit ? 'Cambiar también los días pasados' : 'Guardar de todos modos',
      variant: canSplit ? 'secondary' : 'primary',
      run: () => onSave(null),
    },
  ];
  if (canSplit) {
    actions.unshift({
      label: `Cambiar desde el ${formatShortDate(from)}`,
      variant: 'primary',
      run: () => onSave(from),
    });
  }

  return (
    <ConfirmSheet title='Esto cambia días que ya pasaron' onClose={onClose} onDone={onDone} actions={actions}>
      <p>
        Con este cambio, {formatDays(changedDays)} de tu historial {changedDays === 1 ? 'mostraría' : 'mostrarían'} otro
        turno.
      </p>
      {canSplit ? (
        <>
          <p>Puedes conservarlos y aplicar el cambio solo desde una fecha.</p>
          <DateField label='Aplicar desde' value={from} min={min} max={max} onChange={setFrom} />
        </>
      ) : null}
    </ConfirmSheet>
  );
}
