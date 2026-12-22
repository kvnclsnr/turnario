import { IconPlus } from '@tabler/icons-react';
import { AnimatePresence } from 'motion/react';

import { Button } from '@/components/Button';
import { ListItem } from '@/components/ListItem';
import { EmptyState, Page } from '@/components/Page';
import { SequenceStrip } from '@/components/SequenceStrip';
import { rotationStatus, type RotationStatus } from '@/domain/rotation';
import { useAvailableTypes, useSchedule } from '@/state/dataStore';
import { useUiStore } from '@/state/uiStore';
import { useToday } from '@/state/useToday';

import { RotationCard } from './RotationCard';

const SECTIONS: { status: RotationStatus; title: string }[] = [
  { status: 'current', title: 'Actual' },
  { status: 'upcoming', title: 'Próximas' },
  { status: 'past', title: 'Anteriores' },
];

export function RotationsScreen() {
  const { rotations, typesById } = useSchedule();
  const types = useAvailableTypes();
  const today = useToday();
  const openSheet = useUiStore((state) => state.openSheet);
  const create = () => openSheet({ type: 'rotation', id: null, startDate: today });

  return (
    <Page
      title='Rotaciones'
      action={
        rotations.length > 0 ? (
          <Button variant='primary' icon={IconPlus} onClick={create}>
            Nueva
          </Button>
        ) : null
      }
    >
      <div className='relative grid grid-cols-1 gap-6'>
        <AnimatePresence initial={false} mode='popLayout'>
          {rotations.length === 0 ? (
            <ListItem key='empty'>
              <EmptyState
                title='Aún no tienes una rotación'
                example={
                  <div aria-hidden>
                    <SequenceStrip steps={types.slice(0, 3).map((type) => ({ typeId: type.id, days: 2 }))} typesById={typesById} />
                  </div>
                }
                action={
                  <Button variant='primary' icon={IconPlus} onClick={create}>
                    Crear rotación
                  </Button>
                }
              >
                Si tus turnos se repiten, por ejemplo dos de día, dos de noche y dos libres, di el orden una sola vez y el
                calendario se llena solo.
              </EmptyState>
            </ListItem>
          ) : null}
          {SECTIONS.map(({ status, title }) => {
            const items = rotations.filter((item) => rotationStatus(item, today) === status);
            if (status === 'past') items.reverse();
            if (items.length === 0) return null;
            return (
              <ListItem key={status}>
                <section>
                  <h2 className='mb-2 pl-1 text-lg font-bold'>{title}</h2>
                  <div className='relative grid grid-cols-1 gap-3'>
                    <AnimatePresence initial={false} mode='popLayout'>
                      {items.map((item) => (
                        <ListItem key={item.rotation.id}>
                          <RotationCard resolved={item} />
                        </ListItem>
                      ))}
                    </AnimatePresence>
                  </div>
                </section>
              </ListItem>
            );
          })}
        </AnimatePresence>
      </div>
    </Page>
  );
}
