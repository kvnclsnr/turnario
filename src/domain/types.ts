import type { CivilDate } from './civilDate';

export const SHIFT_COLORS = [
  'amber', 'orange', 'coral', 'red', 'rose',
  'plum', 'violet', 'indigo', 'blue', 'sky',
  'teal', 'green', 'olive', 'brown', 'stone',
] as const;
export type ShiftColor = (typeof SHIFT_COLORS)[number];

export const SHIFT_ICONS = [
  'sun', 'moon', 'home', 'sunrise', 'sunset', 'bed', 'coffee', 'shield',
  'clock', 'briefcase', 'factory', 'medical', 'truck', 'tool', 'headset', 'star',
  'nightSky', 'alarm', 'stethoscope', 'fire', 'helmet', 'forklift', 'kitchen', 'store', 'plane', 'bus', 'school',
  'computer', 'cashier', 'field', 'umbrella', 'beach', 'luggage', 'mountain', 'family', 'heart', 'book', 'gym',
] as const;
export type ShiftIcon = (typeof SHIFT_ICONS)[number];

export type ShiftKind = 'work' | 'rest';

export interface ShiftType {
  id: string;
  name: string;
  /** Used in calendar cells when the full name does not fit. */
  shortName: string | null;
  color: ShiftColor;
  icon: ShiftIcon;
  kind: ShiftKind;
  /** 'HH:mm'. When the end is not after the start, the shift ends the next day. */
  startTime: string | null;
  endTime: string | null;
  order: number;
  /** Retired types stay stored so past days keep their information. */
  retired: boolean;
  /** Set when an edit was applied only from a date on: the type that took over. */
  replacedById: string | null;
}

export type ShiftTypeDraft = Pick<
  ShiftType,
  'name' | 'shortName' | 'color' | 'icon' | 'kind' | 'startTime' | 'endTime'
>;

export interface RotationStep {
  typeId: string;
  days: number;
}

export interface Rotation {
  id: string;
  startDate: CivilDate;
  steps: RotationStep[];
  /** Position of the sequence that falls on startDate. */
  startOffset: number;
  /** Only an end chosen by the person. Derived ends are computed, never stored. */
  manualEnd: CivilDate | null;
}

export type RotationDraft = Omit<Rotation, 'id'>;

export interface Vacation {
  id: string;
  startDate: CivilDate;
  endDate: CivilDate;
}

export interface ManualShift {
  /** One manual shift per day at most. */
  date: CivilDate;
  typeId: string;
}

export interface ExtraShift {
  id: string;
  date: CivilDate;
  typeId: string;
  order: number;
}

/** How vacations look. It has no effect on how they work. */
export interface VacationLook {
  color: ShiftColor;
  icon: ShiftIcon;
}

/** Everything the engine needs to know about someone's shifts. */
export interface ScheduleData {
  shiftTypes: ShiftType[];
  rotations: Rotation[];
  vacations: Vacation[];
  manualShifts: ManualShift[];
  extraShifts: ExtraShift[];
}
