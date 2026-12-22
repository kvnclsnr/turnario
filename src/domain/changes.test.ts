import { describe, expect, it } from 'vitest';

import { addDays } from './civilDate';
import {
  applyRotationFrom, changesMeaning, countChangedPastDays, replaceShiftTypeFrom, shiftTypeUsage, withoutRotation, withRotation,
} from './changes';
import { createSchedule } from './schedule';
import { DAY_NIGHT_REST, rotation, scheduleData, shiftType } from './testData';
import type { ScheduleData } from './types';

const TODAY = '2026-12-22';
const typeIds = (data: ScheduleData, start: string, count: number) => {
  const schedule = createSchedule(data);
  return Array.from({ length: count }, (_, index) => schedule.dayAt(addDays(start, index)).rotationShift?.type.id ?? '-');
};

describe('protecting history', () => {
  const a = rotation('a', '2026-12-01', DAY_NIGHT_REST);
  const data = scheduleData({ rotations: [a] });

  it('counts only past days that change', () => {
    expect(countChangedPastDays(data, withRotation(data, rotation('b', TODAY, [['Tarde', 1]])), TODAY)).toBe(0);
    expect(countChangedPastDays(data, withRotation(data, rotation('b', '2026-12-20', [['Tarde', 1]])), TODAY)).toBe(2);
    expect(countChangedPastDays(data, withoutRotation(data, 'a'), TODAY)).toBe(21);
    expect(countChangedPastDays(scheduleData(), data, TODAY)).toBe(0);
  });

  it('ignores changes hidden under vacations', () => {
    const withVacation = { ...data, vacations: [{ id: 'v', startDate: '2026-12-10', endDate: '2026-12-21' }] };
    const next = withRotation(withVacation, rotation('b', TODAY, [['Tarde', 1]]));
    expect(countChangedPastDays(withVacation, next, TODAY)).toBe(0);
  });

  it('ignores changes hidden under a shift set by hand', () => {
    const withManual = { ...data, manualShifts: [{ date: '2026-12-20', typeId: 'Tarde' }, { date: '2026-12-21', typeId: 'Tarde' }] };
    expect(countChangedPastDays(withManual, withoutRotation(withManual, 'a'), TODAY)).toBe(19);
  });

  it('applies an edit from a date and keeps the days before it', () => {
    const { id: _id, ...draft } = { ...a, steps: [{ typeId: 'Tarde', days: 2 }, { typeId: 'Libre', days: 1 }] };
    const next = scheduleData({ rotations: applyRotationFrom(a, draft, TODAY, 'new') });
    expect(typeIds(next, '2026-12-01', 21)).toEqual(typeIds(data, '2026-12-01', 21));
    expect(countChangedPastDays(data, next, TODAY)).toBe(0);
    // The new part is in the same place it would have if it had started on December 1.
    const whole = scheduleData({ rotations: [{ ...draft, id: 'a' }] });
    expect(typeIds(next, TODAY, 10)).toEqual(typeIds(whole, TODAY, 10));
  });
});

describe('editing a type that is in use', () => {
  const data = scheduleData({
    rotations: [rotation('a', '2026-12-01', DAY_NIGHT_REST), rotation('later', '2027-02-01', [['Noche', 1]])],
    manualShifts: [{ date: '2026-12-02', typeId: 'Noche' }, { date: '2026-12-30', typeId: 'Noche' }],
    extraShifts: [{ id: 'x', date: '2026-12-29', typeId: 'Noche', order: 0 }],
  });

  it('gives the new definition only from the date on', () => {
    const replacement = shiftType('Noche 2', { name: 'Velada' });
    let count = 0;
    const next = replaceShiftTypeFrom(data, 'Noche', replacement, TODAY, () => `split-${(count += 1)}`);
    expect(typeIds(next, '2026-12-01', 21)).toEqual(typeIds(data, '2026-12-01', 21));
    const renamed = typeIds(data, TODAY, 60).map((id) => (id === 'Noche' ? 'Noche 2' : id));
    expect(typeIds(next, TODAY, 60)).toEqual(renamed);
    expect(next.manualShifts.map((item) => item.typeId)).toEqual(['Noche', 'Noche 2']);
    expect(next.extraShifts[0]?.typeId).toBe('Noche 2');
    expect(next.shiftTypes.find((type) => type.id === 'Noche')).toMatchObject({ retired: true, replacedById: 'Noche 2' });
  });

  it('reports where a type is used', () => {
    expect(shiftTypeUsage(data, 'Noche', TODAY)).toMatchObject({ rotations: 2, manualShifts: 2, extraShifts: 1, inPast: true });
    expect(shiftTypeUsage(data, 'Tarde', TODAY)).toMatchObject({ total: 0, inPast: false });
  });

  it('treats color and icon as presentation only', () => {
    const type = shiftType('Noche');
    expect(changesMeaning(type, { ...type, color: 'rose', icon: 'star' })).toBe(false);
    expect(changesMeaning(type, { ...type, startTime: '18:00', endTime: '06:00' })).toBe(true);
  });
});
