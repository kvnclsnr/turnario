import { IconPlus } from '@tabler/icons-react';
import { AnimatePresence } from 'motion/react';

import { navigate, ROUTES } from '@/app/router';
import { AutoHeight } from '@/components/AutoHeight';
import { Button } from '@/components/Button';
import { ListItem } from '@/components/ListItem';
import { EmptyState, Page } from '@/components/Page';
import { ShiftIconView } from '@/components/ShiftTag';
import { daysBetween, type CivilDate } from '@/domain/civilDate';
import type { Vacation } from '@/domain/types';
import { formatDays, formatRange } from '@/lib/format';
import { useSchedule, useVacationLook } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';
import { useToday } from '@/state/useToday';

function timingText(vacation: Vacation, today: CivilDate): string {
  if (vacation.endDate < today) return 'Ya pasaron';
  if (vacation.startDate > today) {
    const days = daysBetween(today, vacation.startDate);
    return days === 1 ? 'Empiezan mañana' : `Faltan ${formatDays(days)}`;
  }
  const left = daysBetween(today, vacation.endDate);
  return left === 0 ? 'Terminan hoy' : `${left === 1 ? 'Queda' : 'Quedan'} ${formatDays(left)} después de hoy`;
}

export function VacationsScreen() {
  const { data } = useSchedule();
  const look = useVacationLook();
  const today = useToday();
  const pickVacation = useUiStore((state) => state.pickVacation);

  const add = () => {
    navigate(ROUTES.calendar);
    pickVacation(null);
  };
  const sorted = data.vacations.toSorted((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const [next, ...later] = sorted.filter((vacation) => vacation.endDate >= today);
  const past = sorted.filter((vacation) => vacation.endDate < today).toReversed();

  return (
    <Page
      title='Vacaciones'
      action={
        sorted.length > 0 ? (
          <Button variant='primary' icon={IconPlus} onClick={add}>
            Agregar
          </Button>
        ) : null
      }
    >
      <div className='relative grid grid-cols-1 gap-6'>
        <AnimatePresence initial={false} mode='popLayout'>
          {sorted.length === 0 ? (
            <ListItem key='empty'>
              <EmptyState
                title='Aún no tienes vacaciones'
                example={
                  <span data-shift={look.color} className='grid size-18 place-items-center rounded-panel bg-shift text-on-shift'>
                    <ShiftIconView type={look} className='size-10' />
                  </span>
                }
                action={
                  <Button variant='primary' icon={IconPlus} onClick={add}>
                    Agregar vacaciones
                  </Button>
                }
              >
                Toca el primer día y el último en el calendario. Tu rotación sigue contando y al volver tendrás el turno que te
                corresponde.
              </EmptyState>
            </ListItem>
          ) : null}
          {next ? (
            <ListItem key={next.id}>
              <NextVacation vacation={next} today={today} />
            </ListItem>
          ) : null}
          {later.length > 0 ? (
            <ListItem key='later'>
              <VacationGroup title='Después' vacations={later} today={today} />
            </ListItem>
          ) : null}
          {past.length > 0 ? (
            <ListItem key='past'>
              <VacationGroup title='Anteriores' vacations={past} today={today} />
            </ListItem>
          ) : null}
        </AnimatePresence>
      </div>
    </Page>
  );
}

/** The one people look forward to, or the one they are enjoying now. */
function NextVacation({ vacation, today }: { vacation: Vacation; today: CivilDate }) {
  const look = useVacationLook();
  const openSheet = useUiStore((state) => state.openSheet);
  const range = formatRange(vacation.startDate, vacation.endDate);
  return (
    <section data-shift={look.color} className='rounded-sheet bg-shift p-5 text-on-shift'>
      <div className='flex items-start gap-3'>
        <div className='min-w-0 flex-1'>
          <h2 className='text-[length:min(1.875rem,8vw)] leading-tight font-bold tracking-tight'>{timingText(vacation, today)}</h2>
          <p className='mt-1 font-medium'>{range}</p>
          <p className='text-sm'>{formatDays(daysBetween(vacation.startDate, vacation.endDate) + 1)} en total</p>
        </div>
        <ShiftIconView type={look} className='size-10' />
      </div>
      <button
        type='button'
        aria-label={`Editar vacaciones, ${range}`}
        onClick={() => openSheet({ type: 'vacation', ...vacation })}
        className='press mt-4 min-h-11 rounded-control border border-current px-5 font-semibold focus-visible:outline-current'
      >
        Editar
      </button>
    </section>
  );
}

function VacationGroup({ title, vacations, today }: { title: string; vacations: Vacation[]; today: CivilDate }) {
  const look = useVacationLook();
  const openSheet = useUiStore((state) => state.openSheet);
  return (
    <section>
      <h2 className='mb-2 pl-1 text-lg font-bold'>{title}</h2>
      <div className='rounded-panel bg-surface px-4'>
        <AutoHeight>
          <ul className='relative divide-y divide-line'>
            <AnimatePresence initial={false} mode='popLayout'>
              {vacations.map((vacation) => (
                <ListItem as='li' key={vacation.id} className='flex items-center gap-3 py-3'>
                  <span data-shift={look.color} className='grid size-12 shrink-0 place-items-center rounded-control bg-shift text-lg leading-none font-bold text-on-shift tabular-nums' aria-hidden>
                    {daysBetween(vacation.startDate, vacation.endDate) + 1}
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block font-semibold'>{formatRange(vacation.startDate, vacation.endDate)}</span>
                    <span className='block text-sm text-muted'>
                      {formatDays(daysBetween(vacation.startDate, vacation.endDate) + 1)}. {timingText(vacation, today)}
                    </span>
                  </span>
                  <button
                    type='button'
                    aria-label={`Editar vacaciones, ${formatRange(vacation.startDate, vacation.endDate)}`}
                    onClick={() => openSheet({ type: 'vacation', ...vacation })}
                    className='press -mr-2 min-h-11 rounded-control px-3 font-semibold text-accent'
                  >
                    Editar
                  </button>
                </ListItem>
              ))}
            </AnimatePresence>
          </ul>
        </AutoHeight>
      </div>
    </section>
  );
}
