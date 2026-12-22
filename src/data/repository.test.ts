import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findRepeatedExtras } from '@/domain/repeats';
import { createSchedule } from '@/domain/schedule';

import { parseBackup, createBackup, latestSafetyCopy, restoreData } from './backup';
import { db } from './db';
import { describeError } from './errors';
import {
  addRotation, addShiftType, readAll, readSchedule, removeExtraShift, removeManualShift, removeShiftType, removeVacation, restoreShiftType,
  saveExtraShift, saveVacation, setManualShift, setRotationEnd, updatePreferences, updateRotation, updateShiftType,
} from './repository';

const rotationDraft = {
  startDate: '2026-12-01',
  steps: [{ typeId: 'default-day', days: 2 }, { typeId: 'default-night', days: 2 }, { typeId: 'default-rest', days: 2 }],
  startOffset: 0,
  manualEnd: null,
};
const typeDraft = {
  name: 'Guardia', shortName: null, color: 'coral', icon: 'shield', kind: 'work', startTime: '18:00', endTime: '06:00',
} as const;

const code = (value: string) => expect.objectContaining({ code: value });

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('first start', () => {
  it('has the three basic types and an empty calendar', async () => {
    const data = await readAll();
    expect(data.shiftTypes.map((type) => type.name)).toEqual(['Día', 'Noche', 'Libre']);
    expect([data.rotations, data.vacations, data.manualShifts, data.extraShifts]).toEqual([[], [], [], []]);
    expect(data.preferences.welcomeDone).toBe(false);
  });
});

describe('rules checked when saving', () => {
  it('rejects invalid rotations', async () => {
    await addRotation(rotationDraft);
    await expect(addRotation(rotationDraft)).rejects.toEqual(code('rotationSameStart'));
    await expect(addRotation({ ...rotationDraft, startDate: '2027-01-01', steps: [] })).rejects.toEqual(code('stepsRequired'));
    await expect(addRotation({ ...rotationDraft, startDate: '2027-01-01', manualEnd: '2026-12-31' })).rejects.toEqual(code('endBeforeStart'));
    expect((await readSchedule()).rotations).toHaveLength(1);
  });

  it('rejects vacations that cross and accepts adjacent ones', async () => {
    await saveVacation({ startDate: '2026-12-10', endDate: '2026-12-20' }, null);
    await expect(saveVacation({ startDate: '2026-12-20', endDate: '2026-12-25' }, null)).rejects.toEqual(code('vacationOverlap'));
    await expect(saveVacation({ startDate: '2026-12-01', endDate: '2027-01-25' }, null)).rejects.toEqual(code('vacationOverlap'));
    await saveVacation({ startDate: '2026-12-21', endDate: '2026-12-25' }, null);
    const first = await db.vacations.get({ startDate: '2026-12-10' });
    await saveVacation({ startDate: '2026-12-08', endDate: '2026-12-12' }, first!.id);
    expect(await db.vacations.get(first!.id)).toMatchObject({ startDate: '2026-12-08', endDate: '2026-12-12' });
  });

  describe('extras equal to the main shift', () => {
    const extras = async () => (await readSchedule()).extraShifts.map((extra) => `${extra.date} ${extra.typeId}`).toSorted();
    // 1 and 2 day, 3 and 4 night, 5 and 6 rest.
    beforeEach(async () => {
      await addRotation(rotationDraft);
    });

    it('refuses them when adding and when editing', async () => {
      await expect(saveExtraShift('2026-12-01', 'default-day', null)).rejects.toEqual(code('extraRepeatsPrimary'));
      await saveExtraShift('2026-12-01', 'default-night', null);
      const [extra] = (await readSchedule()).extraShifts;
      await expect(saveExtraShift('2026-12-01', 'default-day', extra!.id)).rejects.toEqual(code('extraRepeatsPrimary'));
      expect(await extras()).toEqual(['2026-12-01 default-night']);
    });

    it('allows any work shift on rest days, vacations and empty days', async () => {
      await saveExtraShift('2026-12-05', 'default-day', null);
      await saveVacation({ startDate: '2026-12-07', endDate: '2026-12-08' }, null);
      await saveExtraShift('2026-12-07', 'default-day', null);
      await saveExtraShift('2026-11-20', 'default-day', null);
      expect(await extras()).toHaveLength(3);
    });

    it('compares the type itself, not its name or color, and follows its later versions', async () => {
      await addShiftType({ ...typeDraft, name: 'Día largo', color: 'amber', icon: 'sun' });
      const twin = (await readSchedule()).shiftTypes.find((type) => type.name === 'Día largo')!;
      await saveExtraShift('2026-12-01', twin.id, null);
      await updateShiftType('default-day', { ...typeDraft, name: 'Día' }, '2026-12-02');
      const newer = (await readSchedule()).shiftTypes.find((type) => type.name === 'Día' && !type.retired)!;
      expect(newer.id).not.toBe('default-day');
      await expect(saveExtraShift('2026-12-01', newer.id, null)).rejects.toEqual(code('extraRepeatsPrimary'));
    });

    it('asks before any change that would repeat one, and removes it only when told to', async () => {
      await saveExtraShift('2026-12-01', 'default-night', null);
      await saveVacation({ startDate: '2026-12-07', endDate: '2026-12-08' }, null);
      await saveExtraShift('2026-12-07', 'default-day', null);
      const before = await readSchedule();
      const vacation = before.vacations[0]!;

      const changes = [
        () => setManualShift('2026-12-01', 'default-night'),
        () => removeVacation(vacation.id),
        () => saveVacation({ startDate: '2026-12-08', endDate: '2026-12-08' }, vacation.id),
        () => updateRotation(before.rotations[0]!.id, { ...rotationDraft, startOffset: 2 }, null),
      ];
      for (const attempt of changes) {
        await expect(attempt()).rejects.toMatchObject({ code: 'extraRepeatsPrimary', extras: [expect.any(Object)] });
        expect(await readSchedule()).toEqual(before);
      }

      const undo = await setManualShift('2026-12-01', 'default-night', { removeRepeatedExtras: true });
      expect(await extras()).toEqual(['2026-12-07 default-day']);
      await undo();
      expect(await readSchedule()).toEqual(before);
    });

    it('keeps older data that breaks the rule and still lets the rest change', async () => {
      await db.extraShifts.add({ id: 'old', date: '2026-12-01', typeId: 'default-day', order: 0 });
      expect(findRepeatedExtras(createSchedule(await readSchedule()))).toEqual([{ extraId: 'old', date: '2026-12-01', typeName: 'Día' }]);
      await setManualShift('2026-12-21', 'default-day');
      await saveExtraShift('2026-12-01', 'default-night', null);
      const backup = parseBackup(JSON.stringify(await createBackup()));
      await restoreData(backup.data);
      expect(await db.extraShifts.get('old')).toBeDefined();
      await expect(saveExtraShift('2026-12-01', 'default-night', 'old')).rejects.toEqual(code('extraRepeatsExtra'));
      await removeExtraShift('old');
      expect(findRepeatedExtras(createSchedule(await readSchedule()))).toEqual([]);
    });
  });

  describe('two equal extras on one day', () => {
    const extras = async () => (await readSchedule()).extraShifts.map((extra) => `${extra.date} ${extra.typeId}`).toSorted();

    it('refuses the second one, and accepts other types and other days', async () => {
      await saveExtraShift('2026-12-10', 'default-day', null);
      await expect(saveExtraShift('2026-12-10', 'default-day', null)).rejects.toEqual(code('extraRepeatsExtra'));
      await saveExtraShift('2026-12-10', 'default-night', null);
      await saveExtraShift('2026-12-11', 'default-day', null);
      expect(await extras()).toEqual(['2026-12-10 default-day', '2026-12-10 default-night', '2026-12-11 default-day']);
    });

    it('lets only one through when both arrive at the same time', async () => {
      const results = await Promise.allSettled([1, 2, 3].map(() => saveExtraShift('2026-12-10', 'default-day', null)));
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(await extras()).toEqual(['2026-12-10 default-day']);
    });

    it('does not take the one being edited for a copy, and protects the others', async () => {
      await saveExtraShift('2026-12-10', 'default-day', null);
      await saveExtraShift('2026-12-10', 'default-night', null);
      const day = (await readSchedule()).extraShifts.find((extra) => extra.typeId === 'default-day')!;
      await saveExtraShift('2026-12-10', 'default-day', day.id);
      await expect(saveExtraShift('2026-12-10', 'default-night', day.id)).rejects.toEqual(code('extraRepeatsExtra'));
      expect(await db.extraShifts.get(day.id)).toEqual(day);
      await removeExtraShift(day.id);
      await expect(saveExtraShift('2026-12-10', 'default-day', day.id)).rejects.toEqual(code('notFound'));
    });

    it('is not fooled by a new name or by a later version of the type', async () => {
      await saveExtraShift('2026-12-10', 'default-day', null);
      const { id: _id, ...day } = (await db.shiftTypes.get('default-day'))!;
      await updateShiftType('default-day', { ...day, name: 'Mañana', color: 'red' }, null);
      await expect(saveExtraShift('2026-12-10', 'default-day', null)).rejects.toEqual(code('extraRepeatsExtra'));
      await updateShiftType('default-day', { ...day, name: 'Temprano' }, '2026-12-20');
      const newer = (await readSchedule()).shiftTypes.find((type) => type.name === 'Temprano')!;
      expect(newer.id).not.toBe('default-day');
      await expect(saveExtraShift('2026-12-10', newer.id, null)).rejects.toEqual(code('extraRepeatsExtra'));
    });

    it('keeps older copies, lets the rest change and brings them back with undo', async () => {
      await db.extraShifts.bulkAdd([
        { id: 'a', date: '2026-12-10', typeId: 'default-day', order: 0 },
        { id: 'b', date: '2026-12-10', typeId: 'default-day', order: 1 },
      ]);
      expect(findRepeatedExtras(createSchedule(await readSchedule())).map((item) => item.extraId)).toEqual(['b']);
      await saveExtraShift('2026-12-10', 'default-night', null);
      await saveVacation({ startDate: '2026-12-09', endDate: '2026-12-11' }, null);
      await restoreData(parseBackup(JSON.stringify(await createBackup())).data);
      expect(await db.extraShifts.count()).toBe(3);
      const before = await readSchedule();
      const undo = await removeExtraShift('a');
      expect(findRepeatedExtras(createSchedule(await readSchedule()))).toEqual([]);
      await undo();
      expect(await readSchedule()).toEqual(before);
    });

    it('does not repeat one by undoing after it was added again', async () => {
      await saveExtraShift('2026-12-10', 'default-day', null);
      const [first] = (await readSchedule()).extraShifts;
      const undo = await removeExtraShift(first!.id);
      await saveExtraShift('2026-12-10', 'default-day', null);
      const before = await readSchedule();
      await expect(undo()).rejects.toEqual(code('extraRepeatsExtra'));
      expect(await readSchedule()).toEqual(before);
    });
  });

  describe('a shift set by hand equal to the rotation', () => {
    const manual = async () => (await readSchedule()).manualShifts;
    // 1 and 2 day, 3 and 4 night, 5 and 6 rest.
    beforeEach(async () => {
      await addRotation(rotationDraft);
    });

    it('is refused, and any other shift is accepted', async () => {
      await expect(setManualShift('2026-12-01', 'default-day')).rejects.toEqual(code('manualRepeatsRotation'));
      await expect(setManualShift('2026-12-05', 'default-rest')).rejects.toEqual(code('manualRepeatsRotation'));
      expect(await manual()).toEqual([]);
      await setManualShift('2026-12-01', 'default-rest');
      await setManualShift('2026-12-01', 'default-night');
      await setManualShift('2026-11-20', 'default-day');
      expect(await manual()).toHaveLength(2);
    });

    it('does not replace an exception either. Removing it brings the rotation back', async () => {
      await setManualShift('2026-12-01', 'default-night');
      await expect(setManualShift('2026-12-01', 'default-day')).rejects.toEqual(code('manualRepeatsRotation'));
      await setManualShift('2026-12-01', 'default-night');
      await removeManualShift('2026-12-01');
      expect(createSchedule(await readSchedule()).dayAt('2026-12-01').primary).toMatchObject({ kind: 'rotation', type: { id: 'default-day' } });
    });

    it('counts under vacations too, and leaves what they hide as it was', async () => {
      await setManualShift('2026-12-07', 'default-night');
      await saveVacation({ startDate: '2026-12-07', endDate: '2026-12-08' }, null);
      const after = createSchedule(await readSchedule());
      const hidden = after.dayAt('2026-12-07').rotationShift;
      expect(await manual()).toEqual([{ date: '2026-12-07', typeId: 'default-night' }]);
      expect(hidden?.type.id).toBe('default-day');
      await expect(setManualShift('2026-12-07', 'default-day')).rejects.toEqual(code('manualRepeatsRotation'));
      expect(await manual()).toEqual([{ date: '2026-12-07', typeId: 'default-night' }]);
    });

    it('compares the type itself and follows its later versions', async () => {
      const { id: _id, ...day } = (await db.shiftTypes.get('default-day'))!;
      await updateShiftType('default-day', { ...day, name: 'Temprano' }, '2026-12-10');
      const newer = (await readSchedule()).shiftTypes.find((type) => type.name === 'Temprano')!;
      await expect(setManualShift('2026-12-01', newer.id)).rejects.toEqual(code('manualRepeatsRotation'));
      await addShiftType({ ...typeDraft, name: 'Gemelo', color: day.color, icon: day.icon });
      const twin = (await readSchedule()).shiftTypes.find((type) => type.name === 'Gemelo')!;
      await setManualShift('2026-12-01', twin.id);
      expect(await manual()).toHaveLength(1);
    });

    it('keeps the ones that already existed, or that match later because the rotation changed', async () => {
      await db.manualShifts.add({ date: '2026-12-01', typeId: 'default-day' });
      await setManualShift('2026-12-01', 'default-day');
      await setManualShift('2026-12-03', 'default-day');
      const [stored] = (await readSchedule()).rotations;
      await updateRotation(stored!.id, { ...rotationDraft, steps: [{ typeId: 'default-day', days: 1 }] }, null);
      await restoreData(parseBackup(JSON.stringify(await createBackup())).data);
      expect(await manual()).toEqual([
        { date: '2026-12-01', typeId: 'default-day' },
        { date: '2026-12-03', typeId: 'default-day' },
      ]);
    });
  });

  it('keeps extras for work shifts only', async () => {
    await expect(saveExtraShift('2026-12-10', 'default-rest', null)).rejects.toEqual(code('extraMustBeWork'));
    await saveExtraShift('2026-12-10', 'default-day', null);
    await saveExtraShift('2026-12-10', 'default-night', null);
    expect((await readSchedule()).extraShifts.map((extra) => extra.order).toSorted()).toEqual([0, 1]);
    const { id: _id, ...day } = (await db.shiftTypes.get('default-day'))!;
    await expect(updateShiftType('default-day', { ...day, kind: 'rest' }, null)).rejects.toEqual(code('restUsedAsExtra'));
  });

  it('rejects repeated names', async () => {
    await expect(addShiftType({ ...typeDraft, name: ' noche ' })).rejects.toEqual(code('nameTaken'));
  });
});

describe('changes and undo', () => {
  it('undoes only its own change', async () => {
    const undo = await setManualShift('2026-12-24', 'default-rest');
    await setManualShift('2026-12-25', 'default-rest');
    await undo();
    expect((await readSchedule()).manualShifts.map((item) => item.date)).toEqual(['2026-12-25']);
    const undoRemoval = await removeManualShift('2026-12-25');
    await undoRemoval();
    expect(await db.manualShifts.count()).toBe(1);
  });

  it('splits a rotation when the edit applies from a date, and can go back', async () => {
    await addRotation(rotationDraft);
    const { id } = (await readSchedule()).rotations[0]!;
    const undo = await updateRotation(id, { ...rotationDraft, steps: [{ typeId: 'default-night', days: 1 }] }, '2026-12-22');
    const starts = (await readSchedule()).rotations.map((item) => item.startDate).toSorted();
    expect(starts).toEqual(['2026-12-01', '2026-12-22']);
    await undo();
    expect((await readSchedule()).rotations).toEqual([{ ...rotationDraft, id }]);
    await setRotationEnd(id, '2026-12-20');
    await setRotationEnd(id, null);
    expect((await db.rotations.get(id))?.manualEnd).toBeNull();
  });

  it('deletes unused types and keeps used ones aside', async () => {
    await setManualShift('2026-12-24', 'default-night');
    await removeShiftType('default-night');
    await removeShiftType('default-day');
    expect(await db.shiftTypes.get('default-night')).toMatchObject({ retired: true });
    expect(await db.shiftTypes.get('default-day')).toBeUndefined();
    await expect(removeShiftType('default-rest')).rejects.toEqual(code('lastType'));
    await restoreShiftType('default-night');
    expect(await db.shiftTypes.get('default-night')).toMatchObject({ retired: false });
  });

  it('saves nothing when a write fails halfway', async () => {
    await addRotation(rotationDraft);
    await setManualShift('2026-12-30', 'default-night');
    const before = await readAll();
    const { id: _id, ...night } = (await db.shiftTypes.get('default-night'))!;
    vi.spyOn(db.manualShifts, 'bulkPut').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    const failure = await updateShiftType('default-night', { ...night, name: 'Velada' }, '2026-12-22').catch((error: unknown) => error);
    expect(describeError(failure)).toContain('No queda espacio');
    expect(await readAll()).toEqual(before);
  });
});

describe('backups', () => {
  async function fill() {
    await addShiftType(typeDraft);
    await addRotation(rotationDraft);
    await saveVacation({ startDate: '2026-12-28', endDate: '2027-01-04' }, null);
    await setManualShift('2026-12-24', 'default-night');
    await saveExtraShift('2026-12-24', 'default-day', null);
    await updatePreferences({ theme: 'dark', welcomeDone: true });
  }

  it('restores exactly what was exported and keeps the previous data', async () => {
    await fill();
    const exported = await readAll();
    const text = JSON.stringify(await createBackup());
    await db.delete();
    await db.open();
    await updatePreferences({ welcomeDone: true });
    await setManualShift('2030-01-01', 'default-day');
    const replaced = await readAll();

    await restoreData(parseBackup(text).data);
    expect(await readAll()).toEqual(exported);
    const copy = await latestSafetyCopy();
    expect(copy?.data).toEqual(replaced);
    await restoreData(copy!.data);
    expect(await readAll()).toEqual(replaced);
  });

  it('accepts copies from before vacations had a look, and keeps a chosen one', async () => {
    await fill();
    await updatePreferences({ vacationColor: 'orange', vacationIcon: 'beach' });
    const backup = await createBackup();
    expect(parseBackup(JSON.stringify(backup)).data.preferences).toMatchObject({ vacationColor: 'orange', vacationIcon: 'beach' });
    const { vacationColor: _color, vacationIcon: _icon, ...old } = backup.data.preferences;
    const text = JSON.stringify({ ...backup, version: 1, data: { ...backup.data, preferences: old } });
    expect(parseBackup(text).data.preferences).toMatchObject({ vacationColor: 'teal', vacationIcon: 'umbrella' });
    // The same for a database created by the previous version.
    await db.preferences.put({ id: 'preferences', ...old } as never);
    expect((await readAll()).preferences).toMatchObject({ theme: 'dark', vacationColor: 'teal' });
  });

  it('refuses damaged or inconsistent files', async () => {
    await fill();
    const backup = await createBackup();
    const broken = (change: (copy: typeof backup) => void) => {
      const copy = structuredClone(backup);
      change(copy);
      return () => parseBackup(JSON.stringify(copy));
    };
    expect(() => parseBackup('hola')).toThrow('no es una copia');
    expect(() => parseBackup('{"app":"otra"}')).toThrow('no es una copia');
    expect(broken((copy) => { copy.version = 99; })).toThrow('versión más nueva');
    expect(broken((copy) => { copy.data.manualShifts[0]!.typeId = 'x'; })).toThrow('incompletos o dañados');
    expect(broken((copy) => { copy.data.manualShifts[0]!.date = '2026-02-30'; })).toThrow('dañados');
    expect(broken((copy) => { copy.data.rotations[0]!.steps[0]!.days = 0; })).toThrow('dañados');
    expect(broken((copy) => { copy.data.rotations.push({ ...copy.data.rotations[0]!, id: 'b' }); })).toThrow('dañados');
    expect(broken((copy) => { copy.data.vacations.push({ id: 'b', startDate: '2027-01-04', endDate: '2027-01-09' }); })).toThrow('dañados');
    expect(broken((copy) => { copy.data.extraShifts[0]!.typeId = 'default-rest'; })).toThrow('dañados');
  });

  it('leaves everything untouched if the restore fails', async () => {
    await fill();
    const before = await readAll();
    const backup = await createBackup();
    vi.spyOn(db.extraShifts, 'bulkAdd').mockImplementation(() => {
      throw new Error('Disk failure');
    });
    await expect(restoreData(backup.data)).rejects.toThrow('Disk failure');
    expect(await readAll()).toEqual(before);
    expect(await latestSafetyCopy()).toBeNull();
  });
});
