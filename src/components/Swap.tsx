import { AnimatePresence, motion, useIsPresent, type Variants } from 'motion/react';
import { useState, type ReactNode, type Ref } from 'react';

import { ENTER, LEAVE, SLIDE } from '@/lib/motion';

interface SwapProps {
  /** The content is replaced when it changes. With the same one it is updated in place. */
  id: string;
  /** Inside a button only `span` is valid. */
  as?: 'div' | 'span';
  /** For icons: they also grow a little. */
  pop?: boolean;
  /** Place among its siblings, from left to right. With it, the content comes from that side, like the sections. */
  order?: number;
  className?: string;
  children: ReactNode;
}

const variants: Variants = {
  before: ({ pop, side }: Entrance) => ({ opacity: 0, scale: pop ? 0.85 : 1, x: side === 0 ? 0 : `calc(${side} * ${SLIDE})` }),
  shown: { opacity: 1, scale: 1, x: 0, transition: ENTER },
  after: { opacity: 0, transition: LEAVE },
};

interface Entrance {
  pop: boolean;
  side: -1 | 0 | 1;
}

/**
 * Something that takes the place of what was there. The old one fades where it was, without
 * taking up room, while the new one is already in its place. Nothing waits, so it can change
 * again at any moment.
 */
export function Swap({ id, as: Box = 'div', pop = false, order = 0, className = '', children }: SwapProps) {
  const [last, setLast] = useState<{ order: number; side: -1 | 0 | 1 }>({ order, side: 0 });
  if (last.order !== order) setLast({ order, side: order > last.order ? 1 : -1 });
  return (
    <Box className={`relative block ${className}`}>
      <AnimatePresence initial={false} mode='popLayout'>
        <SwapItem key={id} as={Box} entrance={{ pop, side: last.side }}>
          {children}
        </SwapItem>
      </AnimatePresence>
    </Box>
  );
}

interface SwapItemProps {
  as: 'div' | 'span';
  entrance: Entrance;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}

function SwapItem({ as, entrance, children, ref }: SwapItemProps) {
  const present = useIsPresent();
  const Item = motion[as];
  return (
    <Item
      ref={ref as Ref<never>}
      className='block'
      aria-hidden={present ? undefined : true}
      inert={!present}
      custom={entrance}
      variants={variants}
      initial='before'
      animate='shown'
      exit='after'
    >
      {children}
    </Item>
  );
}
