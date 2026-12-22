import type { ScheduleData, ShiftColor, ShiftIcon } from '@/domain/types';

export interface Preferences {
  theme: 'system' | 'light' | 'dark';
  /** 0 is Sunday, 1 is Monday. */
  weekStart: 0 | 1;
  hourFormat: '12' | '24';
  welcomeDone: boolean;
  lastBackupAt: string | null;
  vacationColor: ShiftColor;
  vacationIcon: ShiftIcon;
}

export interface AppData extends ScheduleData {
  preferences: Preferences;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  weekStart: 1,
  hourFormat: '12',
  welcomeDone: false,
  lastBackupAt: null,
  vacationColor: 'teal',
  vacationIcon: 'umbrella',
};
