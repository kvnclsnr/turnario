import { ConfirmSheet, type ConfirmAction } from '@/components/ConfirmSheet';
import { removeRotation, setRotationEnd } from '@/data/repository';
import { addDays } from '@/domain/civilDate';
import { countChangedPastDays, withoutRotation } from '@/domain/changes';
import { rotationStatus, type ResolvedRotation } from '@/domain/rotation';
import { formatDays } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { perform } from '@/state/perform';
import { useToday } from '@/state/useToday';

interface DeleteRotationSheetProps {
  resolved: ResolvedRotation;
  onClose: () => void;
}

export function DeleteRotationSheet({ resolved, onClose }: DeleteRotationSheetProps) {
  const { data, rotations } = useSchedule();
  const today = useToday();
  const { rotation } = resolved;
  const previous = rotations[rotations.indexOf(resolved) - 1];
  const previousReturns = previous !== undefined && previous.endReason !== null && previous.endReason !== 'manual';
  const changedDays = countChangedPastDays(data, withoutRotation(data, rotation.id), today);
  const canStopNow = rotationStatus(resolved, today) === 'current' && rotation.startDate < today;

  const actions: ConfirmAction[] = [
    {
      label: changedDays > 0 ? 'Eliminar todo, también lo pasado' : 'Eliminar rotación',
      variant: 'danger',
      run: () => perform((options) => removeRotation(rotation.id, options), 'Rotación eliminada'),
    },
  ];
  if (canStopNow) {
    actions.unshift({
      label: 'Terminarla ayer y conservar lo pasado',
      variant: 'primary',
      run: () => perform((options) => setRotationEnd(rotation.id, addDays(today, -1), options), 'Rotación terminada'),
    });
  }

  return (
    <ConfirmSheet title='¿Eliminar esta rotación?' onClose={onClose} actions={actions}>
      {changedDays > 0 ? (
        <p>
          Si la eliminas por completo, cambiarán {formatDays(changedDays)} que ya pasaron. Los turnos que pusiste a mano,
          los adicionales y las vacaciones se quedan.
        </p>
      ) : (
        <p>Sus turnos se quitarán del calendario. Los que pusiste a mano, los adicionales y las vacaciones se quedan.</p>
      )}
      {previousReturns ? <p>La rotación anterior continuará en su lugar, porque esta era la que la terminaba.</p> : null}
    </ConfirmSheet>
  );
}
