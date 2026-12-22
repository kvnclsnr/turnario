import { motion, useIsPresent } from 'motion/react';
import type { ReactNode } from 'react';

import { ENTER, LEAVE } from '@/lib/motion';

/** One of the contents that take turns inside the bottom bar. Use it within AnimatePresence. */
export function BarContent({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <motion.div
      inert={!present}
      className='absolute inset-0'
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: ENTER }}
      exit={{ opacity: 0, y: -6, transition: LEAVE }}
    >
      {children}
    </motion.div>
  );
}
