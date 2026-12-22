import { IconPencil, IconTrash, type Icon } from '@tabler/icons-react';
import { AnimatePresence } from 'motion/react';

import { ListItem } from '@/components/ListItem';
import { Reveal } from '@/components/Reveal';
import { ShiftIconView } from '@/components/ShiftTag';
import { repeatsEarlierExtra, repeatsPrimary } from '@/domain/repeats';
import type { DayState, ExtraEntry } from '@/domain/schedule';
import type { ShiftType } from '@/domain/types';
import { formatHours } from '@/lib/format';
import { usePreferences, useSchedule } from '@/state/dataStore';

interface DayExtrasProps {
  day: DayState;
  busy: boolean;
  onEdit: (extraId: string) => void;
  onRemove: (extraId: string) => void;
}

/** Only in data saved before the rules existed. */
function repeatOf(day: DayState, entry: ExtraEntry, typesById: ReadonlyMap<string, ShiftType>): string | null {
  if (repeatsPrimary(day, entry.type, typesById)) return 'Repite el turno principal.';
  return repeatsEarlierExtra(day, entry, typesById) ? 'Repite otro adicional.' : null;
}

/** The same drawing as in the calendar: pieces that continue the card of the day, one per extra. */
export function DayExtras({ day, ...rest }: DayExtrasProps) {
  const { typesById } = useSchedule();
  return (
    <Reveal>
      {day.extras.length > 0 ? (
        <ul aria-label='Turnos adicionales' className='relative grid grid-cols-1 gap-0.5 pt-0.5'>
          <AnimatePresence initial={false} mode='popLayout'>
            {day.extras.map((entry) => (
              <ListItem as='li' key={entry.extra.id} className='group'>
                <ExtraPiece entry={entry} repeated={repeatOf(day, entry, typesById)} {...rest} />
              </ListItem>
            ))}
          </AnimatePresence>
        </ul>
      ) : null}
    </Reveal>
  );
}

interface ExtraPieceProps extends Omit<DayExtrasProps, 'day'> {
  entry: ExtraEntry;
  repeated: string | null;
}

function ExtraPiece({ entry: { extra, type }, repeated, busy, onEdit, onRemove }: ExtraPieceProps) {
  const { hourFormat } = usePreferences();
  return (
    <div
      data-shift={type.color}
      className='shift-fade flex items-center gap-1 rounded-seam bg-shift py-1.5 pr-1.5 pl-4 text-on-shift group-last:rounded-b-panel'
    >
      <ShiftIconView type={type} className='mr-2 size-6' />
      <span className='min-w-0 flex-1 leading-tight'>
        <span className='block font-semibold break-words'>+ {type.name}</span>
        <span className='block text-sm'>{formatHours(type, hourFormat) ?? 'Sin horario'}</span>
        {repeated ? <span className='mt-0.5 block text-sm font-semibold'>{repeated} Cámbialo o quítalo.</span> : null}
      </span>
      <PieceButton icon={IconPencil} label={`Editar adicional ${type.name}`} onClick={() => onEdit(extra.id)} />
      <PieceButton icon={IconTrash} label={`Eliminar adicional ${type.name}`} disabled={busy} onClick={() => onRemove(extra.id)} />
    </div>
  );
}

interface PieceButtonProps {
  icon: Icon;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

function PieceButton({ icon: ButtonIcon, label, disabled, onClick }: PieceButtonProps) {
  return (
    <button
      type='button'
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className='press grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-current hover:bg-current/12 active:bg-current/12 disabled:opacity-50'
    >
      <ButtonIcon className='size-5.5' stroke={1.75} aria-hidden />
    </button>
  );
}
