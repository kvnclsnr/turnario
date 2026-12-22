import { ConfirmSheet } from '@/components/ConfirmSheet';
import { removeShiftType } from '@/data/repository';
import { shiftTypeUsage } from '@/domain/changes';
import type { ShiftType } from '@/domain/types';
import { plural } from '@/lib/format';
import { useSchedule } from '@/state/dataStore';
import { perform } from '@/state/perform';
import { useToday } from '@/state/useToday';

interface RemoveTypeSheetProps {
  type: ShiftType;
  onClose: () => void;
  onDone: () => void;
}

export function RemoveTypeSheet({ type, onClose, onDone }: RemoveTypeSheetProps) {
  const { data } = useSchedule();
  const usage = shiftTypeUsage(data, type.id, useToday());
  const places = [
    usage.rotations > 0 ? plural(usage.rotations, 'rotación', 'rotaciones') : null,
    usage.manualShifts > 0 ? plural(usage.manualShifts, 'día puesto a mano', 'días puestos a mano') : null,
    usage.extraShifts > 0 ? plural(usage.extraShifts, 'adicional', 'adicionales') : null,
  ].filter((text) => text !== null);

  return (
    <ConfirmSheet
      title={`¿Quitar ${type.name}?`}
      onClose={onClose}
      onDone={onDone}
      actions={[
        {
          label: 'Quitar turno',
          variant: 'danger',
          run: () => perform(() => removeShiftType(type.id), `${type.name} se quitó de tu lista`),
        },
      ]}
    >
      {usage.total === 0 ? (
        <p>No lo estás usando en ningún día, así que se eliminará por completo.</p>
      ) : (
        <>
          <p>Lo usas en {places.join(', ')}. Esos días no van a cambiar y seguirán mostrando {type.name}.</p>
          <p>Ya no aparecerá al elegir un turno. Puedes recuperarlo cuando quieras en Tipos de turno.</p>
          {usage.activeRotations > 0 ? <p>Tu rotación seguirá usándolo hasta que la edites.</p> : null}
        </>
      )}
    </ConfirmSheet>
  );
}
