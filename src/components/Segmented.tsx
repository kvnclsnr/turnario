import type { Icon } from '@tabler/icons-react';
import { useId, type CSSProperties } from 'react';

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: Icon;
}

interface SegmentedProps<T extends string> {
  label: string;
  /** Keeps the label for screen readers only when a heading already says it. */
  hideLabel?: boolean;
  hint?: string;
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
}

/** The width of one option over its longest word: the largest text that still fits in one line. */
function largestText(labels: string[]): string {
  const longest = Math.max(...labels.flatMap((label) => label.split(' ')).map((word) => word.length));
  const spacing = `0.5rem - ${labels.length - 1} * 0.25rem`;
  // A letter takes about 0.6 of the size of the text. The 2cqi are the sides of the option.
  return `calc(((100cqi - ${spacing}) / ${labels.length} - 2cqi) / ${(longest * 0.6).toFixed(1)})`;
}

export function Segmented<T extends string>({ label, hideLabel, hint, value, options, onChange }: SegmentedProps<T>) {
  const name = useId();
  const selected = options.findIndex((option) => option.value === value);
  const style = {
    '--segments': options.length,
    '--selected': selected,
    '--largest-text': largestText(options.map((option) => option.label)),
  } as CSSProperties;
  return (
    <fieldset className='min-w-0' aria-describedby={hint ? `${name}-hint` : undefined}>
      <legend className={hideLabel ? 'sr-only' : 'mb-1.5 font-semibold'}>{label}</legend>
      <div className='@container'>
        {/* The page color holds the options and the chosen one has the color of the card around it. */}
        <div className='relative grid auto-cols-fr grid-flow-col gap-1 rounded-control bg-background p-1' style={style}>
          {selected < 0 ? null : <span aria-hidden data-segment-thumb className='segment-thumb rounded-control-inner bg-surface' />}
          {options.map((option) => (
            <label
              key={option.value}
              className='segment-option relative grid min-h-11 min-w-0 cursor-pointer place-items-center rounded-control-inner px-[min(0.25rem,1cqi)] py-1 text-center text-[length:min(1rem,var(--largest-text))] leading-tight font-medium has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-accent'
            >
              <input
                type='radio'
                name={name}
                value={option.value}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
                className='pointer-events-none absolute inset-0 opacity-0'
              />
              {/* The icon goes above when there is no room beside, in every option at once. */}
              <span className='flex flex-col items-center justify-center gap-x-1.5 gap-y-0.5 @min-[18.25rem]:flex-row'>
                {option.icon ? <option.icon className='size-5 shrink-0' stroke={1.75} aria-hidden /> : null}
                <span>{option.label}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
      {hint ? (
        <p id={`${name}-hint`} className='mt-1.5 text-sm text-muted'>
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
