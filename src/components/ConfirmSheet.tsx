import { useState, type ReactNode } from 'react';

import { Button } from './Button';
import { ErrorNote } from './Notes';
import { Sheet, useSheetClose } from './Sheet';

export interface ConfirmAction {
  label: string;
  variant: 'primary' | 'secondary' | 'danger';
  /** Returns an error message, or null when it worked and the panel can close. */
  run: () => Promise<string | null>;
}

interface ConfirmSheetProps {
  title: string;
  children: ReactNode;
  actions: ConfirmAction[];
  cancelLabel?: string;
  onClose: () => void;
  onDone?: () => void;
}

/** Explains what will happen and offers the ways to go on. */
export function ConfirmSheet({ title, children, onClose, ...rest }: ConfirmSheetProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className='grid grid-cols-1 gap-3 text-muted'>{children}</div>
      <ConfirmActions {...rest} />
    </Sheet>
  );
}

function ConfirmActions({
  actions, cancelLabel = 'Cancelar', onDone,
}: Pick<ConfirmSheetProps, 'actions' | 'cancelLabel' | 'onDone'>) {
  const close = useSheetClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: ConfirmAction) => {
    setBusy(true);
    const message = await action.run();
    setBusy(false);
    setError(message);
    if (message === null) close(onDone);
  };

  return (
    <div className='mt-5 grid grid-cols-1 gap-2'>
      <ErrorNote message={error} />
      {actions.map((action) => (
        <Button key={action.label} variant={action.variant} disabled={busy} onClick={() => void run(action)}>
          {action.label}
        </Button>
      ))}
      <Button variant='quiet' onClick={() => close()}>
        {cancelLabel}
      </Button>
    </div>
  );
}
