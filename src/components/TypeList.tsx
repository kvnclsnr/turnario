import type { ShiftType } from '@/domain/types';
import { formatHours } from '@/lib/format';
import { usePreferences } from '@/state/dataStore';

import { ShiftBadge } from './ShiftTag';

interface TypeListProps {
  label: string;
  types: readonly ShiftType[];
  selectedId?: string | null;
  disabled?: boolean;
  /** Why a type cannot be chosen, or null when it can. */
  blockedReason?: (type: ShiftType) => string | null;
  onChoose: (type: ShiftType) => void;
}

/** Choice of one shift. Touching it is enough, there is no extra step to confirm. */
export function TypeList({ label, types, selectedId = null, disabled, blockedReason, onChoose }: TypeListProps) {
  const { hourFormat } = usePreferences();
  return (
    <ul aria-label={label} className='grid grid-cols-1 gap-1'>
      {types.map((type) => {
        const selected = type.id === selectedId;
        const blocked = blockedReason?.(type) ?? null;
        return (
          <li key={type.id}>
            <button
              type='button'
              disabled={disabled}
              // Still reachable, so a screen reader can find out why it is not available.
              aria-disabled={blocked !== null || undefined}
              aria-pressed={selected}
              onClick={() => (blocked === null ? onChoose(type) : undefined)}
              className={`press flex min-h-15 w-full items-center gap-3 rounded-control p-2 text-left ${blocked === null ? 'hover:bg-muted/12 active:bg-muted/12' : 'cursor-default! active:transform-none!'} ${selected ? 'bg-accent/12' : ''}`}
            >
              <span className={blocked === null ? '' : 'opacity-45'}>
                <ShiftBadge type={type} />
              </span>
              <span className='min-w-0 flex-1'>
                <span className={`block font-semibold break-words ${blocked === null ? '' : 'text-muted'}`}>{type.name}</span>
                <span className='block text-sm text-muted'>
                  {blocked ?? formatHours(type, hourFormat) ?? (type.kind === 'rest' ? 'Descanso' : 'Sin horario')}
                </span>
              </span>
              {selected ? <span className='pr-2 text-sm font-semibold text-accent'>Actual</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
