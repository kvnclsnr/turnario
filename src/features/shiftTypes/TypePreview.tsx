import { AutoHeight } from '@/components/AutoHeight';
import { ShiftIconView } from '@/components/ShiftTag';
import { Swap } from '@/components/Swap';
import type { ShiftColor, ShiftIcon, ShiftTypeDraft } from '@/domain/types';
import { compactName, formatHours } from '@/lib/format';
import { usePreferences } from '@/state/dataStore';

interface LookPreviewProps {
  color: ShiftColor;
  icon: ShiftIcon;
  name: string;
  cellName: string;
  detail: string;
}

/** A color and an icon as they will look: large, and in a calendar cell of this and the next month. */
export function LookPreview({ color, icon, name, cellName, detail }: LookPreviewProps) {
  return (
    <div data-shift={color} className='flex items-stretch gap-2' aria-hidden>
      <div className='shift-fade flex min-w-0 flex-1 items-center gap-3 rounded-panel bg-shift p-4 text-on-shift'>
        <Swap id={icon} as='span' pop>
          <ShiftIconView type={{ icon }} className='size-8' />
        </Swap>
        <div className='min-w-0 flex-1'>
          <span className='block truncate font-display text-lg font-bold'>{name}</span>
          <AutoHeight>
            <Swap id={detail} className='text-sm leading-tight'>
              {detail}
            </Swap>
          </AutoHeight>
        </div>
      </div>
      {[false, true].map((soft) => (
        <span key={String(soft)} data-soft={soft ? '' : undefined} className='relative w-12 shrink-0'>
          <span className='shift-fade shift-surface flex h-full flex-col items-center justify-center rounded-tile py-2'>
            <span className='font-display font-semibold'>{soft ? 1 : 15}</span>
            <span className='block w-full truncate text-center text-[length:min(0.75rem,3.25vw)] leading-5 font-semibold'>
              {cellName}
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}

export function TypePreview({ draft }: { draft: ShiftTypeDraft }) {
  const { hourFormat } = usePreferences();
  const name = draft.name.trim() || 'Tu turno';
  return (
    <LookPreview
      color={draft.color}
      icon={draft.icon}
      name={name}
      cellName={compactName({ name, shortName: draft.shortName?.trim() || null })}
      detail={formatHours(draft, hourFormat) ?? (draft.kind === 'rest' ? 'Descanso' : 'Sin horario')}
    />
  );
}
