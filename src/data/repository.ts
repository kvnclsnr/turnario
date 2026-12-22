import type { Table } from 'dexie';

import type { CivilDate } from '@/domain/civilDate';
import {
  applyRotationFrom, replaceShiftTypeFrom, shiftTypeUsage,
} from '@/domain/changes';
import { findNewRepeats, repeatsExtra, repeatsPrimary, repeatsRotation } from '@/domain/repeats';
import { createSchedule } from '@/domain/schedule';
import type { RotationDraft, ScheduleData, ShiftType, ShiftTypeDraft, Vacation } from '@/domain/types';
import { assertRotation, assertShiftType, assertVacation, RepeatedExtrasError, RuleError } from '@/domain/validation';

import { createId } from '@/lib/id';

import { db, type PreferencesRow } from './db';
import { DEFAULT_PREFERENCES, type AppData, type Preferences } from './appData';

export type Undo = () => Promise<void>;

export interface ChangeOptions {
  /** The person already agreed to remove the extras that this change would repeat. */
  removeRepeatedExtras?: boolean;
}

const scheduleTables = () => [db.shiftTypes, db.rotations, db.vacations, db.manualShifts, db.extraShifts];

export async function readSchedule(): Promise<ScheduleData> {
  const [shiftTypes, rotations, vacations, manualShifts, extraShifts] = await Promise.all([
    db.shiftTypes.toArray(),
    db.rotations.toArray(),
    db.vacations.toArray(),
    db.manualShifts.toArray(),
    db.extraShifts.toArray(),
  ]);
  return { shiftTypes: shiftTypes.toSorted((a, b) => a.order - b.order), rotations, vacations, manualShifts, extraShifts };
}

export async function readPreferences(): Promise<Preferences> {
  const row = await db.preferences.get('preferences');
  if (!row) return DEFAULT_PREFERENCES;
  const { id: _id, ...preferences } = row;
  return { ...DEFAULT_PREFERENCES, ...preferences };
}

export async function readAll(): Promise<AppData> {
  return db.transaction('r', [...scheduleTables(), db.preferences], async () => ({
    ...(await readSchedule()),
    preferences: await readPreferences(),
  }));
}

type Row = Record<string, unknown>;
type RowsByKey = Map<string, Row>;

async function rowsOf(table: Table): Promise<RowsByKey> {
  const keyPath = table.schema.primKey.keyPath as string;
  const rows = (await table.toArray()) as Row[];
  return new Map(rows.map((row) => [String(row[keyPath]), row]));
}

/** Writes `target` over `current`, touching only the records that differ. */
async function writeDifferences(table: Table, current: RowsByKey, target: RowsByKey): Promise<void> {
  const removed = [...current.keys()].filter((key) => !target.has(key));
  const changed = [...target].filter(([key, row]) => JSON.stringify(current.get(key)) !== JSON.stringify(row));
  // Deleting first keeps unique indexes free for the records that come back.
  await table.bulkDelete(removed);
  await table.bulkPut(changed.map(([, row]) => row));
}

/**
 * Runs a change in one transaction: it is saved completely or not at all. The rules are
 * checked against what is stored at that moment. Returns how to undo exactly this change.
 *
 * Any change can alter the main shift of a day, so this is also where extras that would end
 * up repeating it are caught. They are never removed without `removeRepeatedExtras`. Two equal
 * extras on one day are refused here too, whatever the change is.
 */
async function change(action: (data: ScheduleData) => Promise<void>, options: ChangeOptions = {}): Promise<Undo> {
  const tables: Table[] = scheduleTables() as unknown as Table[];
  const { snapshots, previous } = await db.transaction('rw', tables, async () => {
    const before = await Promise.all(tables.map(rowsOf));
    const data = await readSchedule();
    await action(data);
    const { primary: repeats, extras } = findNewRepeats(createSchedule(data), createSchedule(await readSchedule()));
    if (extras[0]) throw new RuleError('extraRepeatsExtra', extras[0].date);
    if (repeats.length > 0) {
      if (!options.removeRepeatedExtras) throw new RepeatedExtrasError(repeats);
      await db.extraShifts.bulkDelete(repeats.map((item) => item.extraId));
    }
    const after = await Promise.all(tables.map(rowsOf));
    return {
      previous: data,
      snapshots: tables.map((table, index) => ({
        table,
        before: before[index] ?? new Map<string, Row>(),
        after: after[index] ?? new Map<string, Row>(),
      })),
    };
  });
  return async () => {
    await db.transaction('rw', tables, async () => {
      for (const { table, before, after } of snapshots) await writeDifferences(table, after, before);
      // What was there comes back as it was, even if it broke a rule. It cannot repeat what came later.
      const { extras } = findNewRepeats(createSchedule(previous), createSchedule(await readSchedule()));
      if (extras[0]) throw new RuleError('extraRepeatsExtra', extras[0].date);
    });
  };
}

function nextOrder(items: readonly { order: number }[]): number {
  return items.reduce((highest, item) => Math.max(highest, item.order), -1) + 1;
}

function cleanTypeDraft(draft: ShiftTypeDraft): ShiftTypeDraft {
  return { ...draft, name: draft.name.trim(), shortName: draft.shortName?.trim() || null };
}

// Shift types

export function addShiftType(draft: ShiftTypeDraft): Promise<Undo> {
  return change(async (data) => {
    assertShiftType(draft, data, null);
    await db.shiftTypes.add({
      ...cleanTypeDraft(draft),
      id: createId(),
      order: nextOrder(data.shiftTypes),
      retired: false,
      replacedById: null,
    });
  });
}

/** With `from`, earlier days keep the previous definition. Without it, every day changes. */
export function updateShiftType(id: string, draft: ShiftTypeDraft, from: CivilDate | null): Promise<Undo> {
  return change(async (data) => {
    const current = data.shiftTypes.find((type) => type.id === id);
    if (!current) throw new RuleError('notFound');
    assertShiftType(draft, data, id);
    if (
      draft.kind === 'rest' &&
      data.extraShifts.some((extra) => extra.typeId === id && (from === null || extra.date >= from))
    ) {
      throw new RuleError('restUsedAsExtra');
    }
    const clean = cleanTypeDraft(draft);
    if (from === null) {
      await db.shiftTypes.put({ ...current, ...clean });
      return;
    }
    const replacement: ShiftType = { ...current, ...clean, id: createId() };
    const next = replaceShiftTypeFrom(data, id, replacement, from, createId);
    await db.shiftTypes.bulkPut(next.shiftTypes);
    await db.rotations.bulkPut(next.rotations);
    await db.manualShifts.bulkPut(next.manualShifts);
    await db.extraShifts.bulkPut(next.extraShifts);
  });
}

/** Unused types are deleted. Used ones are kept aside so nothing on the calendar changes. */
export function removeShiftType(id: string): Promise<Undo> {
  return change(async (data) => {
    if (data.shiftTypes.filter((type) => !type.retired && type.id !== id).length === 0) {
      throw new RuleError('lastType');
    }
    const referenced =
      shiftTypeUsage(data, id, '0000-01-01').total > 0 || data.shiftTypes.some((type) => type.replacedById === id);
    if (referenced) await db.shiftTypes.update(id, { retired: true });
    else await db.shiftTypes.delete(id);
  });
}

export function restoreShiftType(id: string): Promise<Undo> {
  return change(async (data) => {
    const type = data.shiftTypes.find((item) => item.id === id);
    if (!type) throw new RuleError('notFound');
    assertShiftType(type, data, id);
    await db.shiftTypes.update(id, { retired: false });
  });
}

// Rotations

export function addRotation(draft: RotationDraft, options?: ChangeOptions): Promise<Undo> {
  return change(async (data) => {
    assertRotation(draft, data.rotations, null);
    await db.rotations.add({ ...draft, id: createId() });
  }, options);
}

/** With `from`, the original rotation keeps the days before that date. */
export function updateRotation(id: string, draft: RotationDraft, from: CivilDate | null, options?: ChangeOptions): Promise<Undo> {
  return change(async (data) => {
    const original = data.rotations.find((rotation) => rotation.id === id);
    if (!original) throw new RuleError('notFound');
    assertRotation(draft, data.rotations, id);
    const next = from === null ? [{ ...draft, id }] : applyRotationFrom(original, draft, from, createId());
    for (const rotation of next) {
      const others = [...data.rotations.filter((item) => item.id !== id), ...next];
      assertRotation(rotation, others, rotation.id);
    }
    await db.rotations.bulkPut(next);
  }, options);
}

export function setRotationEnd(id: string, endDate: CivilDate | null, options?: ChangeOptions): Promise<Undo> {
  return change(async (data) => {
    const rotation = data.rotations.find((item) => item.id === id);
    if (!rotation) throw new RuleError('notFound');
    const next = { ...rotation, manualEnd: endDate };
    assertRotation(next, data.rotations, id);
    await db.rotations.put(next);
  }, options);
}

export function removeRotation(id: string, options?: ChangeOptions): Promise<Undo> {
  return change(async () => db.rotations.delete(id), options);
}

// Vacations

export function saveVacation(draft: Omit<Vacation, 'id'>, id: string | null, options?: ChangeOptions): Promise<Undo> {
  return change(async (data) => {
    assertVacation(draft, data.vacations, id);
    await db.vacations.put({ ...draft, id: id ?? createId() });
  }, options);
}

export function removeVacation(id: string, options?: ChangeOptions): Promise<Undo> {
  return change(async () => db.vacations.delete(id), options);
}

// Single days

export function setManualShift(date: CivilDate, typeId: string, options?: ChangeOptions): Promise<Undo> {
  return change(async (data) => {
    const type = data.shiftTypes.find((item) => item.id === typeId);
    if (!type) throw new RuleError('notFound');
    const { dayAt, typesById } = createSchedule(data);
    if (repeatsRotation(dayAt(date), type, typesById)) throw new RuleError('manualRepeatsRotation', date);
    await db.manualShifts.put({ date, typeId });
  }, options);
}

export function removeManualShift(date: CivilDate, options?: ChangeOptions): Promise<Undo> {
  return change(async () => db.manualShifts.delete(date), options);
}

export function saveExtraShift(date: CivilDate, typeId: string, id: string | null): Promise<Undo> {
  return change(async (data) => {
    const type = data.shiftTypes.find((item) => item.id === typeId);
    if (!type) throw new RuleError('notFound');
    if (type.kind !== 'work') throw new RuleError('extraMustBeWork');
    const { dayAt, typesById } = createSchedule(data);
    const current = data.extraShifts.find((item) => item.id === id);
    if (id !== null && !current) throw new RuleError('notFound');
    const day = dayAt(date);
    if (repeatsPrimary(day, type, typesById)) throw new RuleError('extraRepeatsPrimary', date);
    if (repeatsExtra(day, type, typesById, id)) throw new RuleError('extraRepeatsExtra', date);
    await db.extraShifts.put({
      id: id ?? createId(),
      date,
      typeId,
      order: current?.order ?? nextOrder(data.extraShifts.filter((item) => item.date === date)),
    });
  });
}

export function removeExtraShift(id: string): Promise<Undo> {
  return change(async () => db.extraShifts.delete(id));
}

// Preferences

export async function updatePreferences(changes: Partial<Preferences>): Promise<void> {
  await db.transaction('rw', db.preferences, async () => {
    const row: PreferencesRow = { id: 'preferences', ...(await readPreferences()), ...changes };
    await db.preferences.put(row);
  });
}
