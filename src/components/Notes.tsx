import { IconAlertTriangle, IconInfoCircle } from '@tabler/icons-react';
import type { ReactNode } from 'react';

import { Reveal } from './Reveal';

export function ErrorNote({ message }: { message: string | null }) {
  return (
    <div role='alert'>
      <Reveal id={message ?? undefined}>
        {message ? (
          <p className='flex gap-2 rounded-control bg-danger/12 p-3 text-danger'>
            <IconAlertTriangle className='mt-0.5 size-5 shrink-0' aria-hidden />
            <span>{message}</span>
          </p>
        ) : null}
      </Reveal>
    </div>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p className='flex gap-2 rounded-control bg-accent/12 p-3 text-ink'>
      <IconInfoCircle className='mt-0.5 size-5 shrink-0 text-accent' aria-hidden />
      <span>{children}</span>
    </p>
  );
}
