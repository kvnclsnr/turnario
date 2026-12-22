import { ConfirmSheet } from '@/components/ConfirmSheet';
import { InfoNote } from '@/components/Notes';
import { setRotationEnd } from '@/data/repository';
import { addDays, type CivilDate } from '@/domain/civilDate';
import { countChangedPastDays, withRotation } from '@/domain/changes';
import type { Rotation } from '@/domain/types';
import { formatDays, formatLongDate } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { perform } from '@/state/perform';
import { useToday } from '@/state/useToday';

interface FinishRotationSheetProps {
  rotation: Rotation;
  endDate: CivilDate;
  onClose: () => void;
  onDone?: () => void;
}

export function FinishRotationSheet({ rotation, endDate, onClose, onDone }: FinishRotationSheetProps) {
  const { data } = useSchedule();
  const today = useToday();
  const changedDays = countChangedPastDays(data, withRotation(data, { ...rotation, manualEnd: endDate }), today);

  return (
    <ConfirmSheet
      title='¿Terminar la rotación?'
      onClose={onClose}
      onDone={onDone}
      actions={[
        {
          label: 'Terminar rotación',
          variant: 'primary',
          run: () => perform((options) => setRotationEnd(rotation.id, endDate, options), 'Rotación terminada'),
        },
      ]}
    >
      <p>
        El {formatLongDate(endDate)} será el último día. Desde el {formatLongDate(addDays(endDate, 1))} no habrá
        turnos de esta rotación.
      </p>
      {changedDays > 0 ? (
        <InfoNote>Esto también quita el turno de {formatDays(changedDays)} que ya pasaron.</InfoNote>
      ) : null}
    </ConfirmSheet>
  );
}
