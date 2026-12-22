import { IconCheck } from '@tabler/icons-react';
import { useId, useState, type CSSProperties } from 'react';

import { AutoHeight } from '@/components/AutoHeight';
import { Segmented } from '@/components/Segmented';
import { Slides } from '@/components/Slides';
import { Swap } from '@/components/Swap';
import { SHIFT_COLORS, type ShiftColor, type ShiftIcon } from '@/domain/types';
import { COLOR_NAMES, colorsLookAlike, ICON_GROUPS, iconGroupOf, ICONS, type IconGroup } from '@/lib/shiftVisuals';

interface ColorPickerProps {
  value: ShiftColor;
  /** What already has a color, to mention the similar ones. */
  others: readonly { name: string; color: ShiftColor }[];
  onChange: (color: ShiftColor) => void;
}

const COLUMNS = 5;

const FOCUS = 'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent';

export function ColorPicker({ value, others, onChange }: ColorPickerProps) {
  const name = useId();
  const similar = others.filter((type) => colorsLookAlike(type.color, value)).map((type) => type.name);
  const alike =
    similar.length > 0 ? `Se parece al color de ${similar.join(' y ')}. Puedes usarlo, el nombre los distingue.` : '';
  const chosen = SHIFT_COLORS.indexOf(value);
  const place = { '--column': chosen % COLUMNS, '--row': Math.floor(chosen / COLUMNS) } as CSSProperties;
  return (
    <fieldset>
      <legend className='mb-2 font-semibold'>
        Color: <span className='font-normal text-muted'>{COLOR_NAMES[value]}</span>
      </legend>
      <div className='relative grid grid-cols-5 gap-2' style={place}>
        {SHIFT_COLORS.map((color) => (
          <label
            key={color}
            data-shift={color}
            className={`press relative grid h-12 cursor-pointer place-items-center rounded-control bg-shift text-on-shift ${FOCUS}`}
          >
            <input
              type='radio'
              name={name}
              checked={color === value}
              onChange={() => onChange(color)}
              aria-label={COLOR_NAMES[color]}
              className='absolute inset-0 cursor-pointer opacity-0'
            />
            {/* Both are always there, one over the other, so changing quickly only turns them around. */}
            <span aria-hidden data-on={color !== value || undefined} className='swatch-mark'>Aa</span>
            <IconCheck aria-hidden data-on={color === value || undefined} className='swatch-mark size-6' stroke={2.5} />
          </label>
        ))}
        <span aria-hidden data-color-ring className='swatch-ring rounded-control' />
      </div>
      <div className='mt-2 text-sm text-muted' role='status'>
        <AutoHeight>
          <Swap id={alike} className='min-h-5'>
            {alike}
          </Swap>
        </AutoHeight>
      </div>
    </fieldset>
  );
}

const GROUP_OPTIONS = [
  { value: 'time', label: 'Horario' },
  { value: 'work', label: 'Trabajo' },
  { value: 'rest', label: 'Descanso' },
] as const;

export function IconPicker({ value, onChange }: { value: ShiftIcon; onChange: (icon: ShiftIcon) => void }) {
  const name = useId();
  const [group, setGroup] = useState<IconGroup>(() => iconGroupOf(value));
  return (
    <fieldset>
      <legend className='mb-2 font-semibold'>
        Icono: <span className='font-normal text-muted'>{ICONS[value].label}</span>
      </legend>
      <Segmented label='Grupo de iconos' hideLabel value={group} options={GROUP_OPTIONS} onChange={setGroup} />
      <div className='pt-2'>
        <Slides
          axis='x'
          selected={group}
          slides={GROUP_OPTIONS.map((option) => ({
            id: option.value,
            content: (
              <div className='grid grid-cols-6 gap-2 sm:grid-cols-8'>
                {ICON_GROUPS[option.value].map((icon) => {
                  const { component: OptionIcon, label } = ICONS[icon];
                  return (
                    <label
                      key={icon}
                      className={`press relative grid h-12 cursor-pointer place-items-center rounded-control bg-muted/12 text-muted has-checked:bg-accent has-checked:text-surface ${FOCUS}`}
                    >
                      <input
                        type='radio'
                        name={`${name}-${option.value}`}
                        checked={icon === value}
                        onChange={() => onChange(icon)}
                        aria-label={label}
                        className='absolute inset-0 cursor-pointer opacity-0'
                      />
                      <OptionIcon className='size-6' stroke={2} aria-hidden />
                    </label>
                  );
                })}
              </div>
            ),
          }))}
        />
      </div>
    </fieldset>
  );
}
