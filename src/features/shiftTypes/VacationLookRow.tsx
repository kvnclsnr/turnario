import { ShiftBadge } from '@/components/ShiftTag';
import { COLOR_NAMES, ICONS } from '@/lib/shiftVisuals';
import { useVacationLook } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

/** Vacations are not a shift, so they sit apart, but the row works like the ones of the shifts. */
export function VacationLookRow() {
  const look = useVacationLook();
  const openSheet = useUiStore((state) => state.openSheet);
  return (
    <section className='mt-7'>
      <h2 className='mb-2 pl-1 text-lg font-bold'>Apariencia de vacaciones</h2>
      <div className='flex items-center gap-3 rounded-panel bg-surface px-3 py-2.5'>
        <ShiftBadge type={look} />
        <span className='min-w-0 flex-1'>
          <span className='block font-semibold'>Color e icono</span>
          <span className='block text-sm text-muted'>
            {COLOR_NAMES[look.color]}, {ICONS[look.icon].label.toLowerCase()}
          </span>
        </span>
        <button
          type='button'
          aria-label='Editar el color y el icono de las vacaciones'
          onClick={() => openSheet({ type: 'vacationLook' })}
          className='press min-h-11 rounded-control px-3 font-semibold text-accent'
        >
          Editar
        </button>
      </div>
    </section>
  );
}
