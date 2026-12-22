import type { Icon } from '@tabler/icons-react';
import type { ButtonHTMLAttributes } from 'react';

const VARIANTS = {
  primary: 'bg-accent text-surface',
  secondary: 'bg-muted/12 text-ink',
  /** Over the page background, where the cards are. */
  surface: 'bg-surface text-accent hover:bg-accent/12 active:bg-accent/12',
  quiet: 'text-accent',
  danger: 'bg-danger/12 text-danger',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  icon?: Icon;
  wide?: boolean;
}

export function Button({
  variant = 'secondary', icon: LeadingIcon, wide = false, className = '', children, ...rest
}: ButtonProps) {
  return (
    <button
      type='button'
      className={`press inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-4 py-2 text-base font-semibold disabled:opacity-60 ${VARIANTS[variant]} ${wide ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {LeadingIcon ? <LeadingIcon className='size-5 shrink-0' stroke={2} aria-hidden /> : null}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: Icon;
  label: string;
}

export function IconButton({ icon: ButtonIcon, label, className = '', ...rest }: IconButtonProps) {
  return (
    <button
      type='button'
      aria-label={label}
      className={`press grid size-11 shrink-0 place-items-center rounded-full text-muted disabled:opacity-35 hover:bg-muted/12 ${className}`}
      {...rest}
    >
      <ButtonIcon className='size-6' stroke={2} aria-hidden />
    </button>
  );
}
