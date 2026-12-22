import type { ShiftType } from '@/domain/types';

const base = { shortName: null, startTime: null, endTime: null, retired: false, replacedById: null };

/** Only the kinds of shift. Nothing is ever placed on the calendar by default. */
export const DEFAULT_SHIFT_TYPES: ShiftType[] = [
  { ...base, id: 'default-day', name: 'Día', color: 'amber', icon: 'sun', kind: 'work', order: 0 },
  { ...base, id: 'default-night', name: 'Noche', color: 'indigo', icon: 'moon', kind: 'work', order: 1 },
  { ...base, id: 'default-rest', name: 'Libre', color: 'green', icon: 'home', kind: 'rest', order: 2 },
];
