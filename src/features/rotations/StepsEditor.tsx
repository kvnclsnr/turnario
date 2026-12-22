import { IconChevronDown, IconChevronUp, IconGripVertical, IconPlus, IconX } from '@tabler/icons-react';
import { AnimatePresence, Reorder, useDragControls, useIsPresent } from 'motion/react';
import { useRef, type Ref } from 'react';

import { AutoHeight } from '@/components/AutoHeight';
import { IconButton } from '@/components/Button';
import { Stepper } from '@/components/Fields';
import { Reveal } from '@/components/Reveal';
import { ShiftIconView } from '@/components/ShiftTag';
import { Swap } from '@/components/Swap';
import type { ShiftType } from '@/domain/types';
import { MAX_STEP_DAYS, MAX_STEPS } from '@/domain/validation';
import { formatDays } from '@/lib/format';
import { ENTER, LEAVE, REORDER } from '@/lib/motion';

import { createRow, type StepRow } from './useRotationForm';

interface StepsEditorProps {
  rows: StepRow[];
  types: readonly ShiftType[];
  typesById: ReadonlyMap<string, ShiftType>;
  onChange: (rows: StepRow[]) => void;
}

const COMMON_DAYS = [1, 2, 3, 4, 5, 6, 7];

export function StepsEditor({ rows, types, typesById, onChange }: StepsEditorProps) {
  const editor = useRef<HTMLDivElement>(null);
  const replaceRow = (key: string, days: number) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, days } : row)));

  const move = (index: number, direction: -1 | 1) => {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    if (row) next.splice(index + direction, 0, row);
    onChange(next);
  };

  /** The button that was used leaves with its row, so the focus moves to the closest one that stays. */
  const remove = (index: number) => {
    const next = rows[index + 1] ?? rows[index - 1];
    if (editor.current?.contains(document.activeElement)) {
      const selector = next ? `[data-row='${next.key}'] [data-remove]` : '[data-add]';
      editor.current.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
    }
    onChange(rows.filter((_, position) => position !== index));
  };

  const commonDays = rows.every((row) => row.days === rows[0]?.days) ? rows[0]?.days : undefined;

  return (
    <div ref={editor}>
      <AutoHeight>
        <Reorder.Group
          axis='y'
          values={rows}
          onReorder={onChange}
          className={`relative grid grid-cols-1 gap-2 ${rows.length > 0 ? 'pb-3' : ''}`}
          aria-label='Orden de los turnos'
          aria-hidden={rows.length === 0 || undefined}
        >
          <AnimatePresence initial={false} mode='popLayout'>
            {rows.map((row, index) => (
              <StepRowView
                key={row.key}
                row={row}
                type={typesById.get(row.typeId)}
                isFirst={index === 0}
                isLast={index === rows.length - 1}
                onDays={(days) => replaceRow(row.key, days)}
                onMove={(direction) => move(index, direction)}
                onRemove={() => remove(index)}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>
      </AutoHeight>

      <div>
        <AutoHeight>
          <Swap id={rows.length === 0 ? 'first' : 'more'}>
            <p className='pb-2 text-sm text-muted'>
              {rows.length === 0 ? 'Toca los turnos en el orden en que te tocan.' : 'Agregar otro turno al final'}
            </p>
          </Swap>
        </AutoHeight>
        <div className='flex flex-wrap gap-2'>
          {types.map((type) => (
            <button
              key={type.id}
              type='button'
              data-add
              data-shift={type.color}
              disabled={rows.length >= MAX_STEPS}
              aria-label={`Agregar ${type.name}`}
              onClick={() => onChange([...rows, createRow(type.id, commonDays ?? 1)])}
              className='press inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-control bg-shift px-3 font-semibold text-on-shift disabled:opacity-50'
            >
              <IconPlus className='size-4 shrink-0' stroke={2.5} aria-hidden />
              <span className='truncate'>{type.name}</span>
            </button>
          ))}
        </div>
      </div>

      <Reveal>
        {rows.length > 1 ? (
          <div className='pt-3'>
            <fieldset>
              <legend className='mb-2 text-sm text-muted'>Mismos días para todos</legend>
              <div className='grid grid-cols-7 gap-1'>
                {COMMON_DAYS.map((days) => (
                  <button
                    key={days}
                    type='button'
                    aria-label={`${formatDays(days)} para todos`}
                    aria-pressed={commonDays === days}
                    onClick={() => onChange(rows.map((row) => ({ ...row, days })))}
                    className={`press min-h-11 rounded-control font-semibold tabular-nums ${commonDays === days ? 'bg-accent text-surface' : 'bg-muted/12 text-ink'}`}
                  >
                    {days}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        ) : null}
      </Reveal>
    </div>
  );
}

interface StepRowViewProps {
  row: StepRow;
  type: ShiftType | undefined;
  isFirst: boolean;
  isLast: boolean;
  onDays: (days: number) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  ref?: Ref<HTMLLIElement>;
}

function StepRowView({ row, type, isFirst, isLast, onDays, onMove, onRemove, ref }: StepRowViewProps) {
  const controls = useDragControls();
  const present = useIsPresent();
  if (!type) return null;
  return (
    <Reorder.Item
      ref={ref}
      aria-hidden={present ? undefined : true}
      inert={!present}
      data-row={row.key}
      value={row}
      dragListener={false}
      dragControls={controls}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: LEAVE }}
      transition={{ ...REORDER, opacity: ENTER }}
      className='relative rounded-control border border-line bg-surface p-1.5'
    >
      <div className='flex items-center gap-1'>
        <span
          className='grid size-11 shrink-0 cursor-grab touch-none place-items-center text-muted'
          onPointerDown={(event) => controls.start(event)}
          aria-hidden
        >
          <IconGripVertical className='size-5' />
        </span>
        <span
          data-shift={type.color}
          className='inline-flex min-w-0 items-center gap-1.5 rounded-tag bg-shift px-2 py-1 font-semibold text-on-shift'
        >
          <ShiftIconView type={type} className='size-4.5' />
          <span className='truncate'>{type.name}</span>
        </span>
        <span className='ml-auto flex'>
          <IconButton data-remove icon={IconX} label={`Quitar ${type.name}`} onClick={onRemove} />
        </span>
      </div>
      <div className='flex flex-wrap items-center justify-between pl-1'>
        <Stepper
          label={`Días seguidos de ${type.name}`}
          value={row.days}
          min={1}
          max={MAX_STEP_DAYS}
          format={formatDays}
          onChange={onDays}
        />
        <span className='ml-auto flex'>
          <IconButton icon={IconChevronUp} label={`Subir ${type.name}`} disabled={isFirst} onClick={() => onMove(-1)} />
          <IconButton icon={IconChevronDown} label={`Bajar ${type.name}`} disabled={isLast} onClick={() => onMove(1)} />
        </span>
      </div>
    </Reorder.Item>
  );
}
