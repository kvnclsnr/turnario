import { IconPencil, IconX } from '@tabler/icons-react';
import { AnimatePresence } from 'motion/react';

import { BarContent } from '@/components/BarContent';
import { ShiftIconView } from '@/components/ShiftTag';
import { Swap } from '@/components/Swap';
import { daysBetween, type CivilDate } from '@/domain/civilDate';
import { monthIndexOf } from '@/domain/monthGrid';
import { newPick, type PickEdge, type VacationPick } from '@/domain/vacationPick';
import { formatDayAndMonth, formatDayMonth, formatDays, formatFullDate, formatShortDate } from '@/lib/format';
import { useVacationLook } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';

import { focusCalendar } from './focusCalendar';

const EDGES: readonly PickEdge[] = ['start', 'end'];
const EDGE_NAMES: Record<PickEdge, string> = { start: 'inicio', end: 'fin' };

interface Message {
  title: string;
  detail: string;
}

function messageFor({ startDate, endDate, editing, rejected }: VacationPick): Message {
  if (startDate === null) return { title: 'Toca el primer día', detail: 'de tus vacaciones' };
  if (endDate === null) return { title: 'Toca el último día', detail: `Desde el ${formatDayAndMonth(startDate)}. Puede ser el mismo` };
  if (editing === 'start') {
    return rejected
      ? { title: 'Va después del fin', detail: `Toca el ${formatDayMonth(endDate)} o antes` }
      : { title: 'Toca el nuevo inicio', detail: `Ahora es el ${formatDayAndMonth(startDate)}` };
  }
  return rejected
    ? { title: 'Va antes del inicio', detail: `Toca el ${formatDayMonth(startDate)} o después` }
    : { title: 'Toca el nuevo fin', detail: `Ahora es el ${formatDayAndMonth(endDate)}` };
}

/** The same step in words, for screen readers. */
function announcement(pick: VacationPick): string {
  const { startDate, endDate, editing } = pick;
  if (startDate !== null && endDate !== null) {
    if (editing === 'choose') return 'Elige si quieres editar el inicio o el fin.';
    if (editing === null) {
      return startDate === endDate
        ? `Un solo día, el ${formatFullDate(startDate)}. Es el inicio y el fin. Puedes continuar o editarlos.`
        : `Del ${formatFullDate(startDate)} al ${formatFullDate(endDate)}, ${formatDays(daysBetween(startDate, endDate) + 1)}. Puedes continuar o editar el inicio y el fin.`;
    }
  }
  const { title, detail } = messageFor(pick);
  return `${title}. ${detail}.`;
}

/** Takes the place of the navigation while the dates are touched on the calendar. */
export function VacationPickBar() {
  const stored = useUiStore((state) => state.vacationPick);
  // Null only while the bar leaves, when it is already inert.
  const pick = stored ?? newPick(null);
  const { startDate, endDate, editing } = pick;
  const both = startDate !== null && endDate !== null;
  return (
    <div role='group' aria-label='Elegir vacaciones' className='@container relative h-full'>
      <AnimatePresence initial={false}>
        {both && editing === null ? (
          <BarContent key='review'>
            <Review startDate={startDate} endDate={endDate} />
          </BarContent>
        ) : both && editing === 'choose' ? (
          <BarContent key='choose'>
            <ChooseEdge startDate={startDate} endDate={endDate} />
          </BarContent>
        ) : (
          <BarContent key='message'>
            <Instruction pick={pick} />
          </BarContent>
        )}
      </AnimatePresence>
      <p role='status' className='sr-only'>
        {announcement(pick)}
      </p>
    </div>
  );
}

const ROW = 'flex h-full items-center gap-1.5 p-1';
const QUIET_BUTTON = 'press h-full shrink-0 rounded-full bg-accent/12 px-[min(1rem,4vw)] text-[length:min(1rem,4.4vw)] font-semibold text-accent';

function Instruction({ pick }: { pick: VacationPick }) {
  const look = useVacationLook();
  const cancelVacationPick = useUiStore((state) => state.cancelVacationPick);
  const editVacationEdge = useUiStore((state) => state.editVacationEdge);
  const { title, detail } = messageFor(pick);
  const editing = pick.endDate !== null;
  return (
    <div className={ROW}>
      <span data-shift={look.color} className='grid aspect-square h-full shrink-0 place-items-center rounded-full bg-shift text-on-shift'>
        <ShiftIconView type={look} className='size-6' />
      </span>
      <Swap id={title} className='min-w-0 flex-1 pl-1 leading-tight'>
        <p data-pick-message>
        <strong className={`block text-[length:min(1rem,4.4vw)] leading-5 font-semibold ${pick.rejected ? 'text-danger' : ''}`}>{title}</strong>
        <span className='line-clamp-2 text-balance text-[length:min(0.8125rem,3.6vw)] leading-4'>{detail}</span>
        </p>
      </Swap>
      <button
        type='button'
        onClick={() => {
          if (editing) editVacationEdge(null);
          else cancelVacationPick();
          focusCalendar(pick.editing === 'end' ? pick.endDate : pick.startDate);
        }}
        className={QUIET_BUTTON}
      >
        {editing ? 'Volver' : 'Cancelar'}
      </button>
    </div>
  );
}

interface RangeProps {
  startDate: CivilDate;
  endDate: CivilDate;
}

function Review({ startDate, endDate }: RangeProps) {
  const cancelVacationPick = useUiStore((state) => state.cancelVacationPick);
  const openSheet = useUiStore((state) => state.openSheet);
  return (
    <div className={ROW}>
      <button
        type='button'
        aria-label='Cancelar'
        onClick={() => {
          cancelVacationPick();
          focusCalendar(startDate);
        }}
        className='press grid h-full min-w-12 shrink-0 place-items-center rounded-full px-2 text-[length:min(0.875rem,3.8vw)] font-semibold text-accent'
      >
        <span className='@max-[20rem]:hidden'>Cancelar</span>
        <IconX className='size-5 @min-[20rem]:hidden' stroke={2.25} aria-hidden />
      </button>
      <EdgeButtons startDate={startDate} endDate={endDate} />
      <button
        type='button'
        onClick={() => openSheet({ type: 'vacation', id: null, startDate, endDate })}
        className='press h-full shrink-0 rounded-full bg-accent px-[min(1rem,3.6vw)] leading-tight text-surface'
      >
        <span className='block text-[length:min(1rem,4.2vw)] leading-5 font-semibold'>Continuar</span>
        <span className='block text-[length:min(0.8125rem,3.4vw)] leading-4 tabular-nums'>
          {formatDays(daysBetween(startDate, endDate) + 1)}
        </span>
      </button>
    </div>
  );
}

/** After a touch that does not say which end to change. */
function ChooseEdge({ startDate, endDate }: RangeProps) {
  const editVacationEdge = useUiStore((state) => state.editVacationEdge);
  return (
    <div className={ROW}>
      <EdgeButtons startDate={startDate} endDate={endDate} explicit />
      <button
        type='button'
        onClick={() => {
          editVacationEdge(null);
          focusCalendar(startDate);
        }}
        className={QUIET_BUTTON}
      >
        Volver
      </button>
    </div>
  );
}

/** The range as two pieces joined by a seam, in the color it has on the calendar. */
function EdgeButtons({ startDate, endDate, explicit = false }: RangeProps & { explicit?: boolean }) {
  const look = useVacationLook();
  const editVacationEdge = useUiStore((state) => state.editVacationEdge);
  const setMonth = useUiStore((state) => state.setMonth);
  return (
    <div data-shift={look.color} className='flex h-full min-w-0 flex-1 gap-0.5'>
      {EDGES.map((edge) => {
        const date = edge === 'start' ? startDate : endDate;
        const name = EDGE_NAMES[edge];
        return (
          <button
            key={edge}
            type='button'
            aria-label={`Editar ${name} ${formatShortDate(date)}`}
            onClick={() => {
              editVacationEdge(edge);
              setMonth(monthIndexOf(date));
              // After the month of that date is on screen.
              requestAnimationFrame(() => focusCalendar(date));
            }}
            className={`press min-w-0 flex-1 bg-shift leading-tight text-on-shift focus-visible:-outline-offset-4 focus-visible:outline-current ${
              edge === 'start' ? 'rounded-l-full rounded-r-seam pl-1.5' : 'rounded-l-seam rounded-r-full pr-1.5'
            }`}
          >
            <span className='flex items-center justify-center gap-0.5 text-[length:min(0.8125rem,3.4vw)] leading-4 whitespace-nowrap'>
              {explicit ? `Editar ${name}` : <span className='capitalize'>{name}</span>}
              {explicit ? null : <IconPencil className='size-3 shrink-0' stroke={2.25} aria-hidden />}
            </span>
            <span key={date} className='pop block text-[length:min(1rem,4vw)] leading-5 font-semibold whitespace-nowrap tabular-nums'>
              {formatDayMonth(date)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
