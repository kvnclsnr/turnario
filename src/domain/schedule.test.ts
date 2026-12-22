import { describe, expect, it } from 'vitest';

import { addDays } from './civilDate';
import { resolveRotations } from './rotation';
import { createSchedule } from './schedule';
import { DAY_NIGHT_REST, rotation, scheduleData, shiftType } from './testData';
import type { ScheduleData } from './types';

/** Names of consecutive days, as the calendar would show them. */
function names(data: ScheduleData, start: string, count: number): string[] {
  const schedule = createSchedule(data);
  return Array.from({ length: count }, (_, index) => {
    const { primary } = schedule.dayAt(addDays(start, index));
    if (primary.kind === 'none') return '-';
    return primary.kind === 'vacation' ? 'Vacaciones' : primary.type.name;
  });
}

describe('rotations', () => {
  it.each([
    [[['Día', 1], ['Noche', 1], ['Libre', 1]], 'Día Noche Libre Día Noche Libre Día'],
    [[['Día', 2], ['Noche', 2], ['Libre', 2]], 'Día Día Noche Noche Libre Libre Día'],
    [[['Día', 3], ['Noche', 2], ['Libre', 1]], 'Día Día Día Noche Noche Libre Día'],
    [[['Mañana', 2], ['Tarde', 2], ['Libre', 3]], 'Mañana Mañana Tarde Tarde Libre Libre Libre Mañana'],
    [[['Libre', 1], ['Noche', 2], ['Libre', 1], ['Día', 1]], 'Libre Noche Noche Libre Día Libre'],
  ] as [[string, number][], string][])('follows the pattern %j', (pattern, expected) => {
    const result = expected.split(' ');
    const data = scheduleData({ rotations: [rotation('a', '2026-12-01', pattern)] });
    expect(names(data, '2026-12-01', result.length)).toEqual(result);
  });

  it('accepts custom types', () => {
    const data = scheduleData({
      shiftTypes: [shiftType('g', { name: 'Guardia' }), shiftType('d', { name: 'Descanso largo', kind: 'rest' })],
      rotations: [rotation('a', '2026-12-01', [['g', 1], ['d', 2]])],
    });
    expect(names(data, '2026-12-01', 4)).toEqual(['Guardia', 'Descanso largo', 'Descanso largo', 'Guardia']);
  });

  it('has nothing before it starts and includes its last day', () => {
    const data = scheduleData({
      rotations: [rotation('a', '2026-12-10', DAY_NIGHT_REST, { manualEnd: '2026-12-20' })],
    });
    expect(names(data, '2026-12-08', 4)).toEqual(['-', '-', 'Día', 'Noche']);
    expect(names(data, '2026-12-19', 4)).toEqual(['Día', 'Noche', '-', '-']);
    const schedule = createSchedule(data);
    expect(schedule.dayAt('2026-12-10').rotationStarts).toBe(true);
    expect(schedule.dayAt('2026-12-20').rotationEnds).toBe(true);
  });

  it('can start in the middle of the sequence', () => {
    const data = scheduleData({
      rotations: [rotation('a', '2026-12-01', [['Día', 2], ['Noche', 2], ['Libre', 2]], { startOffset: 3 })],
    });
    expect(names(data, '2026-12-01', 5)).toEqual(['Noche', 'Libre', 'Libre', 'Día', 'Día']);
    expect(createSchedule(data).dayAt('2026-12-01').rotationShift?.position).toMatchObject({ dayInStep: 2, stepDays: 2 });
  });

  it('works across leap days and far in the future', () => {
    const data = scheduleData({ rotations: [rotation('a', '2028-02-28', DAY_NIGHT_REST)] });
    expect(names(data, '2028-02-28', 3)).toEqual(['Día', 'Noche', 'Libre']);
    // 2028-02-28 to 2128-02-28 are 36 524 days: 36 524 mod 3 = 2.
    expect(names(data, '2128-02-28', 1)).toEqual(['Libre']);
    // Same answer as walking day by day for 40 years.
    const schedule = createSchedule(data);
    const pattern = ['Día', 'Noche', 'Libre'];
    let date = '2028-02-28';
    for (let index = 0; index < 366 * 40; index += 1) {
      const { primary } = schedule.dayAt(date);
      if (primary.kind !== 'rotation' || primary.type.name !== pattern[index % 3]) throw new Error(`Wrong shift on ${date}`);
      date = addDays(date, 1);
    }
  });
});

describe('changing rotation', () => {
  const a = rotation('a', '2026-12-01', DAY_NIGHT_REST);
  const b = rotation('b', '2026-12-15', [['Tarde', 1]]);

  it('ends the previous one the day before and keeps its days', () => {
    const before = names(scheduleData({ rotations: [a] }), '2026-12-01', 14);
    const data = scheduleData({ rotations: [b, a] });
    expect(resolveRotations(data.rotations, [])[0]).toMatchObject({ endDate: '2026-12-14', endReason: 'nextRotation' });
    expect(names(data, '2026-12-01', 14)).toEqual(before);
    expect(names(data, '2026-12-15', 2)).toEqual(['Tarde', 'Tarde']);
  });

  it('does not extend one that had already finished', () => {
    const data = scheduleData({ rotations: [{ ...a, manualEnd: '2026-12-05' }, b] });
    expect(names(data, '2026-12-05', 2)).toEqual(['Noche', '-']);
    expect(resolveRotations(data.rotations, [])[0]).toMatchObject({ endDate: '2026-12-05', endReason: 'manual' });
  });

  it('never overlaps, even with future rotations and later manual ends', () => {
    const rotations = [
      { ...a, manualEnd: '2027-06-01' },
      { ...b, manualEnd: '2027-06-01' },
      rotation('c', '2027-01-10', [['Día', 1]]),
    ];
    const resolved = resolveRotations(rotations, []);
    expect(resolved.map((item) => item.endDate)).toEqual(['2026-12-14', '2027-01-09', null]);
  });
});

describe('vacations', () => {
  const daily = rotation('a', '2026-12-07', DAY_NIGHT_REST);

  it('hides shifts while the sequence keeps moving', () => {
    const data = scheduleData({
      rotations: [daily],
      vacations: [{ id: 'v', startDate: '2026-12-08', endDate: '2026-12-10' }],
    });
    expect(names(data, '2026-12-07', 7)).toEqual(['Día', 'Vacaciones', 'Vacaciones', 'Vacaciones', 'Noche', 'Libre', 'Día']);
    expect(createSchedule(data).dayAt('2026-12-08').rotationShift?.type.name).toBe('Noche');
  });

  it('can last one day or cross months and years', () => {
    const single = scheduleData({ vacations: [{ id: 'v', startDate: '2026-12-08', endDate: '2026-12-08' }] });
    expect(names(single, '2026-12-07', 3)).toEqual(['-', 'Vacaciones', '-']);
    const long = scheduleData({ vacations: [{ id: 'v', startDate: '2026-11-29', endDate: '2027-01-02' }] });
    expect(names(long, '2026-11-28', 37).filter((name) => name === 'Vacaciones')).toHaveLength(35);
  });

  it('ends the previous rotation before them when a new one starts right after', () => {
    const vacation = { id: 'v', startDate: '2026-12-10', endDate: '2026-12-20' };
    const a = rotation('a', '2026-12-01', DAY_NIGHT_REST);
    const b = rotation('b', '2026-12-21', [['Tarde', 1]]);
    const endOfA = (vacations: ScheduleData['vacations']) => resolveRotations([a, b], vacations)[0];

    expect(endOfA([vacation])).toMatchObject({ endDate: '2026-12-09', endReason: 'vacation' });
    expect(names(scheduleData({ rotations: [a, b], vacations: [vacation] }), '2026-12-20', 2)).toEqual(['Vacaciones', 'Tarde']);
    // Removing or shortening the vacation gives the days back, up to the new rotation.
    expect(endOfA([])).toMatchObject({ endDate: '2026-12-20', endReason: 'nextRotation' });
    expect(endOfA([{ ...vacation, endDate: '2026-12-15' }])).toMatchObject({ endDate: '2026-12-20' });
    // Two periods in a row count as one absence.
    const split = [{ ...vacation, endDate: '2026-12-14' }, { id: 'w', startDate: '2026-12-15', endDate: '2026-12-20' }];
    expect(endOfA(split)).toMatchObject({ endDate: '2026-12-09' });
    // A manual end that came earlier is respected.
    expect(resolveRotations([{ ...a, manualEnd: '2026-12-05' }, b], [vacation])[0]).toMatchObject({
      endDate: '2026-12-05', endReason: 'manual',
    });
  });

  it('lets the rotation continue when no new one is created', () => {
    const a = rotation('a', '2026-12-01', DAY_NIGHT_REST);
    const vacations = [{ id: 'v', startDate: '2026-12-10', endDate: '2026-12-20' }];
    const plain = names(scheduleData({ rotations: [a] }), '2026-12-21', 5);
    expect(names(scheduleData({ rotations: [a], vacations }), '2026-12-21', 5)).toEqual(plain);
  });
});

describe('priority of a day', () => {
  const base = { rotations: [rotation('a', '2026-12-01', DAY_NIGHT_REST)] };

  it('puts the manual shift above the rotation only on its date', () => {
    const data = scheduleData({ ...base, manualShifts: [{ date: '2026-12-02', typeId: 'Tarde' }] });
    expect(names(data, '2026-12-01', 4)).toEqual(['Día', 'Tarde', 'Libre', 'Día']);
    expect(names(scheduleData(base), '2026-12-02', 1)).toEqual(['Noche']);
  });

  it('allows manual shifts without any rotation', () => {
    expect(names(scheduleData({ manualShifts: [{ date: '2026-12-02', typeId: 'Libre' }] }), '2026-12-02', 1)).toEqual(['Libre']);
  });

  it('puts vacations first without losing what is underneath', () => {
    const data = scheduleData({
      ...base,
      manualShifts: [{ date: '2026-12-02', typeId: 'Tarde' }],
      vacations: [{ id: 'v', startDate: '2026-12-02', endDate: '2026-12-02' }],
    });
    const day = createSchedule(data).dayAt('2026-12-02');
    expect(day.primary.kind).toBe('vacation');
    expect(day.manualType?.name).toBe('Tarde');
    expect(day.rotationShift?.type.name).toBe('Noche');
  });

  it('shows extras next to any state, in order', () => {
    const extra = (id: string, date: string, typeId: string, order: number) => ({ id, date, typeId, order });
    const data = scheduleData({
      ...base,
      vacations: [{ id: 'v', startDate: '2026-12-02', endDate: '2026-12-02' }],
      extraShifts: [
        extra('3', '2026-12-01', 'Tarde', 1), extra('1', '2026-12-01', 'Noche', 0), extra('2', '2026-12-02', 'Día', 0),
        extra('4', '2026-12-03', 'Día', 0), extra('5', '2026-11-01', 'Día', 0),
      ],
    });
    const schedule = createSchedule(data);
    expect(schedule.dayAt('2026-12-01').extras.map(({ type }) => type.name)).toEqual(['Noche', 'Tarde']);
    expect(schedule.dayAt('2026-12-02')).toMatchObject({ primary: { kind: 'vacation' }, extras: [{ type: { name: 'Día' } }] });
    expect(schedule.dayAt('2026-12-03').extras).toHaveLength(1);
    expect(schedule.dayAt('2026-11-01')).toMatchObject({ primary: { kind: 'none' }, extras: [{ type: { name: 'Día' } }] });
    expect(names(data, '2026-12-03', 2)).toEqual(['Libre', 'Día']);
  });
});
