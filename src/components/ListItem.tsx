import { motion, useIsPresent } from 'motion/react';
import type { ReactNode, Ref } from 'react';

import { ENTER, LEAVE, REORDER } from '@/lib/motion';

interface ListItemProps {
  as?: 'div' | 'li';
  className?: string;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}

/**
 * A piece of a list that can appear, leave or change place. Use it within AnimatePresence
 * with `popLayout`, so the others close the gap while it fades.
 */
export function ListItem({ as = 'div', className, children, ref }: ListItemProps) {
  const Item = motion[as];
  const present = useIsPresent();
  return (
    <Item
      ref={ref as Ref<never>}
      className={className}
      aria-hidden={present ? undefined : true}
      inert={!present}
      layout='position'
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: LEAVE }}
      transition={{ ...ENTER, layout: REORDER }}
    >
      {children}
    </Item>
  );
}
