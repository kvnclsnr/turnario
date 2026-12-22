import Dexie, { type EntityTable, type Table } from 'dexie';

import type { ExtraShift, ManualShift, Rotation, ShiftType, Vacation } from '@/domain/types';

import { DEFAULT_SHIFT_TYPES } from './defaults';
import { applyMigrations } from './migrations';
import { DEFAULT_PREFERENCES, type AppData, type Preferences } from './appData';

export interface PreferencesRow extends Preferences {
  id: 'preferences';
}

/** Copy of the data kept before a restore, so it can be undone. */
export interface SafetyCopy {
  id: string;
  createdAt: string;
  data: AppData;
}

export class TurnarioDatabase extends Dexie {
  shiftTypes!: EntityTable<ShiftType, 'id'>;
  rotations!: EntityTable<Rotation, 'id'>;
  vacations!: EntityTable<Vacation, 'id'>;
  manualShifts!: EntityTable<ManualShift, 'date'>;
  extraShifts!: EntityTable<ExtraShift, 'id'>;
  preferences!: Table<PreferencesRow, 'preferences'>;
  safetyCopies!: EntityTable<SafetyCopy, 'id'>;

  constructor(name = 'turnario') {
    super(name);
    applyMigrations(this);
    // Runs once, when the database is created on this device.
    this.on('populate', (transaction) => {
      void transaction.table('shiftTypes').bulkAdd(DEFAULT_SHIFT_TYPES);
      void transaction.table('preferences').add({ id: 'preferences', ...DEFAULT_PREFERENCES });
    });
  }
}

const DEMO_KEY = 'turnario-demo';

/** Opening `/?demo=1` turns the sample data on in this tab, and `/?demo=0` goes back to the real one. */
function demoRequested(): boolean {
  try {
    const asked = new URLSearchParams(window.location.search).get('demo');
    if (asked === '1') sessionStorage.setItem(DEMO_KEY, '1');
    if (asked === '0') sessionStorage.removeItem(DEMO_KEY);
    return sessionStorage.getItem(DEMO_KEY) === '1';
  } catch {
    return false;
  }
}

/** Development only. Sample data lives in its own database and never touches the real one. */
export const isDemo = import.meta.env.DEV && demoRequested();

export const db = new TurnarioDatabase(isDemo ? 'turnario-demo' : 'turnario');
