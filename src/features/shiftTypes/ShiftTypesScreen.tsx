import { IconChevronLeft } from '@tabler/icons-react';
import { AnimatePresence } from 'motion/react';

import { navigate, ROUTES } from '@/app/router';
import { AutoHeight } from '@/components/AutoHeight';
import { Button, IconButton } from '@/components/Button';
import { ListItem } from '@/components/ListItem';
import { Page } from '@/components/Page';
import { Reveal } from '@/components/Reveal';
import { ShiftBadge } from '@/components/ShiftTag';
import { restoreShiftType } from '@/data/repository';
import { useSchedule } from '@/state/dataStore';
import { performWithToast } from '@/state/perform';

import { VacationLookRow } from './VacationLookRow';
import { EditableTypeList } from './EditableTypeList';

export function ShiftTypesScreen() {
  const { data } = useSchedule();
  // Types replaced by a newer definition only live in past days, so they are not offered.
  const retired = data.shiftTypes.filter((type) => type.retired && type.replacedById === null);
  return (
    <Page
      title='Turnos y vacaciones'
      leading={
        <IconButton icon={IconChevronLeft} label='Volver a Ajustes' className='-ml-3' onClick={() => navigate(ROUTES.settings)} />
      }
    >
      <EditableTypeList />
      <VacationLookRow />
      <Reveal>
        {retired.length > 0 ? (
          <section className='pt-8'>
            <h2 className='text-lg font-semibold'>Quitados</h2>
            <p className='mb-2 text-sm text-muted'>Siguen en los días donde ya estaban, pero no aparecen al elegir un turno.</p>
            <div className='rounded-panel bg-surface px-3'>
              <AutoHeight>
                <ul className='relative divide-y divide-line'>
                  <AnimatePresence initial={false} mode='popLayout'>
                    {retired.map((type) => (
                      <ListItem as='li' key={type.id} className='flex items-center gap-3 py-2.5'>
                        <ShiftBadge type={type} />
                        <span className='min-w-0 flex-1 font-semibold break-words'>{type.name}</span>
                        <Button
                          variant='quiet'
                          aria-label={`Recuperar ${type.name}`}
                          onClick={() => void performWithToast(() => restoreShiftType(type.id), `${type.name} está de vuelta`)}
                        >
                          Recuperar
                        </Button>
                      </ListItem>
                    ))}
                  </AnimatePresence>
                </ul>
              </AutoHeight>
            </div>
          </section>
        ) : null}
      </Reveal>
    </Page>
  );
}
