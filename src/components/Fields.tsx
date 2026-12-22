import { IconMinus, IconPlus } from '@tabler/icons-react';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export function TextField({ label, hint, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <div className='grid grid-cols-1 gap-1.5'>
      <label htmlFor={id} className='font-semibold'>
        {label}
      </label>
      <input id={id} className='field' aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      {hint ? (
        <p id={`${id}-hint`} className='text-sm text-muted'>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

export function Stepper({ label, value, min, max, format, onChange }: StepperProps) {
  const buttonClass = 'press grid size-11 place-items-center rounded-control bg-muted/12 text-ink disabled:opacity-35';
  return (
    <div role='group' aria-label={label} className='flex items-center gap-1'>
      <button
        type='button'
        className={buttonClass}
        aria-label='Un día menos'
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <IconMinus className='size-5' aria-hidden />
      </button>
      <output className='min-w-16 text-center font-semibold tabular-nums'>{format(value)}</output>
      <button
        type='button'
        className={buttonClass}
        aria-label='Un día más'
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <IconPlus className='size-5' aria-hidden />
      </button>
    </div>
  );
}

export function FieldGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className='grid grid-cols-1 gap-2'>
      <h2 className='font-semibold'>{title}</h2>
      {hint ? <p className='-mt-1 text-sm text-muted'>{hint}</p> : null}
      {children}
    </section>
  );
}
