import { AnimatePresence } from 'motion/react';

import { BarContent } from '@/components/BarContent';
import { VacationPickBar } from '@/features/calendar/VacationPickBar';

import { Navigation } from './Navigation';

/**
 * The floating bar at the bottom. While vacation dates are being chosen its content is
 * replaced, but the bar itself stays where it is.
 */
export function BottomBar({ picking }: { picking: boolean }) {
  return (
    <div className='page-enter pointer-events-none fixed inset-x-0 bottom-0 z-10 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+var(--nav-gap))]'>
      <div data-bottom-bar className='nav-surface pointer-events-auto relative mx-auto h-(--nav-height) max-w-md rounded-full'>
        <AnimatePresence initial={false}>
          {picking ? (
            <BarContent key='pick'>
              <VacationPickBar />
            </BarContent>
          ) : (
            <BarContent key='navigation'>
              <Navigation />
            </BarContent>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
