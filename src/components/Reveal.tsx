import { memo, useState, type ReactNode } from 'react';

import { AutoHeight } from './AutoHeight';
import { Swap } from './Swap';

interface RevealProps {
  /** Only when one content can take the place of another. */
  id?: string;
  /** Nothing closes the space. The gap with what is above goes inside, so it opens and closes too. */
  children: ReactNode;
}

/**
 * Content that is not always there. Its space opens and closes in place, taking along what is
 * below, and that edge uncovers or covers it: nothing fades. It stays mounted when empty,
 * because it needs to be there to open.
 */
export function Reveal({ id = 'shown', children }: RevealProps) {
  const open = Boolean(children);
  const [wasOpen, setWasOpen] = useState(open);
  const [leaving, setLeaving] = useState(false);
  if (wasOpen !== open) {
    setWasOpen(open);
    setLeaving(!open);
  }
  return (
    // Only when there is something to remove: React keeps a change to the same value for the next
    // render, where it would remove the content before its space has closed.
    <AutoHeight onRest={leaving ? () => setLeaving(false) : undefined}>
      <div className='relative'>
        {open || leaving ? (
          <div
            className={open ? undefined : 'absolute inset-x-0 top-0'}
            data-leaving={open ? undefined : ''}
            inert={!open}
            aria-hidden={open ? undefined : true}
          >
            <Kept still={!open}>
              <Swap id={id}>{children}</Swap>
            </Kept>
          </div>
        ) : null}
      </div>
    </AutoHeight>
  );
}

/** While still, it goes on showing what it had. */
const Kept = memo(
  ({ children }: { still: boolean; children: ReactNode }) => children,
  (_previous, next) => next.still,
);
