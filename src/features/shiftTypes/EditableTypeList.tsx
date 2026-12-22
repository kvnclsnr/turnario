import { IconPlus } from '@tabler/icons-react';
import { AnimatePresence } from 'motion/react';

import { AutoHeight } from '@/components/AutoHeight';
import { Button } from '@/components/Button';
import { ListItem } from '@/components/ListItem';
import { ShiftBadge } from '@/components/ShiftTag';
import type { ShiftType } from '@/domain/types';
import { formatHours } from '@/lib/format';
import { useAvailableTypes, usePreferences } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

function describe(type: ShiftType, hours: string | null): string {
  return [type.kind === 'rest' ? 'Descanso' : 'Trabajo', hours].filter(Boolean).join(', ');
}

/** Used in the welcome and in settings, so both behave the same. */
export function EditableTypeList() {
  const types = useAvailableTypes();
  const { hourFormat } = usePreferences();
  const openSheet = useUiStore((state) => state.openSheet);
  return (
    <div className='grid grid-cols-1 gap-3'>
      <div className='rounded-panel bg-surface px-3'>
        <AutoHeight>
          <ul className='relative divide-y divide-line'>
            <AnimatePresence initial={false} mode='popLayout'>
              {types.map((type) => (
                <ListItem as='li' key={type.id} className='flex items-center gap-3 py-2.5'>
                  <ShiftBadge type={type} />
                  <span className='min-w-0 flex-1'>
                    <span className='block font-semibold break-words'>{type.name}</span>
                    <span className='block text-sm text-muted'>{describe(type, formatHours(type, hourFormat))}</span>
                  </span>
                  <button
                    type='button'
                    aria-label={`Editar ${type.name}`}
                    onClick={() => openSheet({ type: 'shiftType', id: type.id })}
                    className='press min-h-11 rounded-control px-3 font-semibold text-accent'
                  >
                    Editar
                  </button>
                </ListItem>
              ))}
            </AnimatePresence>
          </ul>
        </AutoHeight>
      </div>
      <Button variant='surface' icon={IconPlus} className='justify-self-start pr-5!' onClick={() => openSheet({ type: 'shiftType', id: null })}>
        Agregar otro turno
      </Button>
    </div>
  );
}
