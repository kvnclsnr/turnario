import { restoreData } from '@/data/backup';
import { db, isDemo } from '@/data/db';
import { DEFAULT_SHIFT_TYPES } from '@/data/defaults';
import { DEFAULT_PREFERENCES } from '@/data/appData';
import { addDays, parseCivilDate, toCivilDate, todayFrom } from '@/domain/civilDate';
import type { ShiftType } from '@/domain/types';

const custom = (id: string, changes: Partial<ShiftType>): ShiftType => ({
  id, name: id, shortName: null, color: 'coral', icon: 'clock', kind: 'work', startTime: null, endTime: null, order: 9,
  retired: false, replacedById: null, ...changes,
});

/** A busy month around today: every state, extras and names of several lengths. */
export async function seedDemo(): Promise<void> {
  if (!isDemo || (await db.rotations.count()) > 0) return;
  const today = todayFrom(new Date());
  const { year, month } = parseCivilDate(today);
  const day = (value: number) => toCivilDate({ year, month, day: value });
  const [dayType, nightType, restType] = DEFAULT_SHIFT_TYPES as [ShiftType, ShiftType, ShiftType];
  await restoreData({
    shiftTypes: [
      { ...dayType, startTime: '06:00', endTime: '18:00' },
      { ...nightType, startTime: '18:00', endTime: '06:00' },
      restType,
      custom('demo-guard', { name: 'Guardia', color: 'coral', icon: 'shield', startTime: '10:00', endTime: '00:00', order: 3 }),
      custom('demo-long', { name: 'Capacitación en planta', shortName: 'Capac.', color: 'plum', icon: 'briefcase', order: 4 }),
      custom('demo-late', { name: 'Administrativo', color: 'olive', icon: 'factory', order: 5 }),
    ],
    rotations: [
      { id: 'demo-a', startDate: addDays(day(3), -60), steps: [{ typeId: 'default-day', days: 3 }, { typeId: 'default-rest', days: 1 }], startOffset: 0, manualEnd: day(2) },
      { id: 'demo-b', startDate: day(5), steps: [{ typeId: 'default-day', days: 2 }, { typeId: 'default-night', days: 2 }, { typeId: 'default-rest', days: 2 }], startOffset: 0, manualEnd: null },
      { id: 'demo-c', startDate: addDays(day(1), 75), steps: [{ typeId: 'demo-guard', days: 4 }, { typeId: 'default-rest', days: 2 }], startOffset: 0, manualEnd: null },
    ],
    vacations: [{ id: 'demo-v', startDate: day(26), endDate: addDays(day(26), 6) }],
    manualShifts: [{ date: day(11), typeId: 'demo-guard' }, { date: day(17), typeId: 'demo-long' }, { date: day(19), typeId: 'demo-late' }],
    extraShifts: [
      { id: 'demo-1', date: day(9), typeId: 'default-night', order: 0 },
      { id: 'demo-2', date: day(15), typeId: 'default-day', order: 0 },
      { id: 'demo-3', date: day(15), typeId: 'demo-guard', order: 1 },
      { id: 'demo-4', date: day(4), typeId: 'default-day', order: 0 },
      { id: 'demo-5', date: day(27), typeId: 'default-night', order: 0 },
      { id: 'demo-6', date: today, typeId: 'demo-guard', order: 0 },
    ],
    preferences: { ...DEFAULT_PREFERENCES, welcomeDone: true, vacationColor: 'orange', vacationIcon: 'beach' },
  });
}
