import { useId, type ReactNode } from 'react';

export interface Choice<T extends string | number> {
  value: T;
  /** Full name for screen readers. */
  name: string;
  content: ReactNode;
}

interface ChoiceGridProps<T extends string | number> {
  label: string;
  value: T | null;
  choices: readonly Choice<T>[];
  columns: string;
  onChange: (value: T) => void;
}

/** One option out of a few, all in view. Real radio buttons, so arrow keys work. */
export function ChoiceGrid<T extends string | number>({ label, value, choices, columns, onChange }: ChoiceGridProps<T>) {
  const group = useId();
  return (
    <fieldset className='min-w-0'>
      <legend className='mb-1.5 text-sm font-semibold text-muted'>{label}</legend>
      <div className={`grid gap-1.5 ${columns}`}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            className='press relative grid min-h-11 cursor-pointer place-items-center rounded-control bg-muted/12 font-semibold text-ink tabular-nums has-checked:bg-accent has-checked:text-surface has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent'
          >
            <input
              type='radio'
              name={group}
              checked={choice.value === value}
              onChange={() => onChange(choice.value)}
              aria-label={choice.name}
              className='absolute inset-0 cursor-pointer opacity-0'
            />
            <span aria-hidden>{choice.content}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
