import type { ShiftType } from '@/domain/types';
import { ICONS } from '@/lib/shiftVisuals';

export function ShiftIconView({ type, className = 'size-5' }: { type: Pick<ShiftType, 'icon'>; className?: string }) {
  const { component: TypeIcon } = ICONS[type.icon];
  return <TypeIcon className={`shrink-0 ${className}`} stroke={2} aria-hidden />;
}

/** Colored square with the icon of a type. Always shown next to its name. */
export function ShiftBadge({ type }: { type: Pick<ShiftType, 'icon' | 'color'> }) {
  return (
    <span data-shift={type.color} className='shift-fade grid size-11 shrink-0 place-items-center rounded-control-inner bg-shift text-on-shift'>
      <ShiftIconView type={type} className='size-6' />
    </span>
  );
}
