import type { Icon } from '@tabler/icons-react';
import { useId, useState, type ReactNode } from 'react';

import { Sheet } from './Sheet';

interface PickerFieldProps {
  label: string;
  /** Quieter label, for fields that complete a sentence. */
  soft?: boolean;
  value: string;
  icon: Icon;
  /** The panel that opens. It closes itself with useSheetClose. */
  children: ReactNode;
}

/** Looks like the text fields, and opens a panel of the app instead of a browser picker. */
export function PickerField({ label, soft = false, value, icon: FieldIcon, children }: PickerFieldProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className='grid min-w-0 grid-cols-1 gap-1.5'>
      <span id={`${id}-label`} className={soft ? 'text-sm text-muted' : 'font-semibold'}>
        {label}
      </span>
      <button
        type='button'
        aria-haspopup='dialog'
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen(true)}
        className='field press flex items-center gap-2 text-left'
      >
        <span id={`${id}-value`} className='min-w-0 flex-1 break-words'>
          {value}
        </span>
        <FieldIcon className='size-5 shrink-0 text-accent' stroke={1.75} aria-hidden />
      </button>
      {open ? (
        <Sheet title={label} onClose={() => setOpen(false)}>
          {children}
        </Sheet>
      ) : null}
    </div>
  );
}
