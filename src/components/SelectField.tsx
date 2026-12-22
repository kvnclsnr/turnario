import { IconCheck, IconSelector } from '@tabler/icons-react';

import { PickerField } from './PickerField';
import { useSheetClose } from './Sheet';

interface SelectFieldProps {
  label: string;
  options: readonly string[];
  /** Position of the chosen option. */
  value: number;
  onChange: (index: number) => void;
}

/** A list of options in a panel, for when there are too many to show them all in the form. */
export function SelectField({ label, options, value, onChange }: SelectFieldProps) {
  return (
    <PickerField soft label={label} value={options[value] ?? ''} icon={IconSelector}>
      <Options options={options} value={value} onChange={onChange} />
    </PickerField>
  );
}

function Options({ options, value, onChange }: Omit<SelectFieldProps, 'label'>) {
  const close = useSheetClose();
  return (
    <ul className='-mx-2 grid grid-cols-1 gap-1'>
      {options.map((option, index) => {
        const chosen = index === value;
        return (
          <li key={`${index}-${option}`}>
            <button
              type='button'
              aria-pressed={chosen}
              onClick={() => {
                onChange(index);
                close();
              }}
              className={`press flex min-h-12 w-full items-center gap-2 rounded-control px-3 text-left font-medium hover:bg-muted/12 ${chosen ? 'bg-accent/12 font-semibold text-accent' : ''}`}
            >
              <span className='min-w-0 flex-1'>{option}</span>
              {chosen ? <IconCheck className='size-5 shrink-0' stroke={2.25} aria-hidden /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
