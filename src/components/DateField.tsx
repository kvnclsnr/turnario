import { IconCalendar } from '@tabler/icons-react';

import type { CivilDate } from '@/domain/civilDate';
import { capitalize, formatWeekdayDate } from '@/lib/format';

import { DatePicker } from './DatePicker';
import { PickerField } from './PickerField';
import { useSheetClose } from './Sheet';

interface DateFieldProps {
  label: string;
  value: CivilDate;
  min?: CivilDate;
  max?: CivilDate;
  onChange: (date: CivilDate) => void;
}

export function DateField({ label, value, min, max, onChange }: DateFieldProps) {
  return (
    <PickerField label={label} value={capitalize(formatWeekdayDate(value))} icon={IconCalendar}>
      <ChooseDate value={value} min={min} max={max} onChange={onChange} />
    </PickerField>
  );
}

function ChooseDate({ value, min, max, onChange }: Omit<DateFieldProps, 'label'>) {
  const close = useSheetClose();
  return (
    <DatePicker
      value={value}
      min={min}
      max={max}
      focusOnOpen
      onChange={(date) => {
        onChange(date);
        close();
      }}
    />
  );
}
