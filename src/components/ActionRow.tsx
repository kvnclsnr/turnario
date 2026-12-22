import type { Icon } from '@tabler/icons-react';

interface ActionRowProps {
  icon: Icon;
  label: string;
  detail?: string;
  disabled?: boolean;
  onClick: () => void;
}

/** One action in a list. The whole row is the target. */
export function ActionRow({ icon: RowIcon, label, detail, disabled, onClick }: ActionRowProps) {
  return (
    <button
      type='button'
      disabled={disabled}
      onClick={onClick}
      className='press flex min-h-13 w-full items-center gap-3 rounded-control px-2 py-2 text-left disabled:opacity-50 hover:bg-muted/12 active:bg-muted/12 text-ink'
    >
      <RowIcon className='size-6 shrink-0 text-accent' stroke={1.75} aria-hidden />
      <span className='min-w-0'>
        <span className='block font-semibold'>{label}</span>
        {detail ? <span className='block text-sm text-pretty text-muted'>{detail}</span> : null}
      </span>
    </button>
  );
}
