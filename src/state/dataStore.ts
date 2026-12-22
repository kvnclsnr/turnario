import { liveQuery, type Subscription } from 'dexie';
import { useMemo } from 'react';
import { create } from 'zustand';

import { db } from '@/data/db';
import { readPreferences, readSchedule } from '@/data/repository';
import { DEFAULT_PREFERENCES, type Preferences } from '@/data/appData';
import { createSchedule, type Schedule } from '@/domain/schedule';
import type { ScheduleData, ShiftType, VacationLook } from '@/domain/types';

const EMPTY_DATA: ScheduleData = {
  shiftTypes: [], rotations: [], vacations: [], manualShifts: [], extraShifts: [],
};

interface DataState {
  status: 'loading' | 'ready' | 'error';
  /** Rebuilt only when stored shifts change, never per calendar cell. */
  schedule: Schedule;
  preferences: Preferences;
  start: () => void;
}

let subscriptions: Subscription[] = [];

/** Read-only mirror of the database. Every write goes through the repository. */
export const useDataStore = create<DataState>((set, get) => ({
  status: 'loading',
  schedule: createSchedule(EMPTY_DATA),
  preferences: DEFAULT_PREFERENCES,
  start: () => {
    for (const subscription of subscriptions) subscription.unsubscribe();
    set({ status: 'loading' });
    let scheduleReady = false;
    let preferencesReady = false;
    const settle = () => {
      if (scheduleReady && preferencesReady && get().status !== 'ready') set({ status: 'ready' });
    };
    const fail = (error: unknown) => {
      console.error('Could not read the local database', error);
      set({ status: 'error' });
    };
    subscriptions = [
      liveQuery(readSchedule).subscribe({
        next: (data) => {
          set({ schedule: createSchedule(data) });
          scheduleReady = true;
          settle();
        },
        error: fail,
      }),
      liveQuery(readPreferences).subscribe({
        next: (preferences) => {
          set({ preferences });
          preferencesReady = true;
          settle();
        },
        error: fail,
      }),
    ];
  },
}));

/** After a failed start the connection may be half open, so it is closed first. */
export function retryDatabase(): void {
  db.close({ disableAutoOpen: false });
  useDataStore.getState().start();
}

export const useSchedule = () => useDataStore((state) => state.schedule);
export const usePreferences = () => useDataStore((state) => state.preferences);

export function useVacationLook(): VacationLook {
  const { vacationColor: color, vacationIcon: icon } = usePreferences();
  return useMemo(() => ({ color, icon }), [color, icon]);
}

/** Types that can be chosen for new shifts. */
export function useAvailableTypes(): ShiftType[] {
  const { shiftTypes } = useSchedule().data;
  return useMemo(() => shiftTypes.filter((type) => !type.retired), [shiftTypes]);
}
