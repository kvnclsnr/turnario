import { IconClock, IconMinus, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';

import { formatTime } from '@/lib/format';
import { usePreferences } from '@/state/dataStore';

import { Button, IconButton } from './Button';
import { ChoiceGrid } from './ChoiceGrid';
import { PickerField } from './PickerField';
import { Segmented } from './Segmented';
import { useSheetClose } from './Sheet';

interface TimeFieldProps {
  label: string;
  /** 'HH:mm' */
  value: string;
  onChange: (time: string) => void;
}

const MINUTES_PER_DAY = 1440;
const pad = (value: number) => String(value).padStart(2, '0');
const HALVES = [
  { value: 'am', label: 'a. m.' },
  { value: 'pm', label: 'p. m.' },
] as const;
const MINUTES = Array.from({ length: 12 }, (_, index) => {
  const minute = index * 5;
  return { value: minute, name: `Minuto ${minute}`, content: pad(minute) };
});
const hourChoice = (value: number, shown: number | string = value) => ({ value, name: `Hora ${shown}`, content: shown });
const HOURS_24 = Array.from({ length: 24 }, (_, hour) => hourChoice(hour));
/** 12 goes first because it is the zero of each half. */
const HOURS_12 = Array.from({ length: 12 }, (_, hour) => hourChoice(hour, hour === 0 ? 12 : hour));

export function TimeField({ label, value, onChange }: TimeFieldProps) {
  const { hourFormat } = usePreferences();
  return (
    <PickerField label={label} value={formatTime(value, hourFormat)} icon={IconClock}>
      <ChooseTime value={value} onChange={onChange} />
    </PickerField>
  );
}

function ChooseTime({ value, onChange }: Omit<TimeFieldProps, 'label'>) {
  const close = useSheetClose();
  const { hourFormat } = usePreferences();
  const [hours = 0, minutes = 0] = value.split(':').map(Number);
  const [total, setTotal] = useState(hours * 60 + minutes);
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  const half = hour < 12 ? 'am' : 'pm';
  const time = `${pad(hour)}:${pad(minute)}`;
  const nudge = (amount: number) => setTotal((total + amount + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  const is24 = hourFormat === '24';

  return (
    <div className='grid grid-cols-1 gap-4'>
      <div className='flex items-center justify-between rounded-panel bg-muted/12 p-2'>
        <IconButton icon={IconMinus} label='Un minuto menos' onClick={() => nudge(-1)} />
        <output className='text-center font-display text-3xl font-bold tabular-nums' aria-live='polite'>
          {formatTime(time, hourFormat)}
        </output>
        <IconButton icon={IconPlus} label='Un minuto más' onClick={() => nudge(1)} />
      </div>
      {is24 ? null : (
        <Segmented
          label='Mitad del día'
          hideLabel
          value={half}
          options={HALVES}
          onChange={(next) => setTotal((total % 720) + (next === 'pm' ? 720 : 0))}
        />
      )}
      <ChoiceGrid
        label='Hora'
        columns='grid-cols-6'
        value={is24 ? hour : hour % 12}
        choices={is24 ? HOURS_24 : HOURS_12}
        onChange={(next) => setTotal((is24 || half === 'am' ? next : next + 12) * 60 + minute)}
      />
      <ChoiceGrid label='Minutos' columns='grid-cols-6' value={minute} choices={MINUTES} onChange={(next) => setTotal(hour * 60 + next)} />
      <Button
        variant='primary'
        wide
        onClick={() => {
          onChange(time);
          close();
        }}
      >
        Usar esta hora
      </Button>
    </div>
  );
}
