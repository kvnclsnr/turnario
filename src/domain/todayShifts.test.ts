import { describe, expect, it } from 'vitest';

import { createSchedule } from './schedule';
import { rotation, scheduleData, shiftType } from './testData';
import { allFinished, pickShift, shiftsOfToday } from './todayShifts';
import type { ScheduleData } from './types';

const TODAY = '2026-12-10';
const YESTERDAY = '2026-12-09';
const at = (hours: number, minutes = 0) => hours * 60 + minutes;

const shiftTypes = [
  shiftType('day', { startTime: '06:00', endTime: '14:00' }),
  shiftType('late', { startTime: '12:00', endTime: '20:00' }),
  shiftType('night', { startTime: '22:00', endTime: '06:00' }),
  shiftType('open'),
  shiftType('same', { startTime: '06:00', endTime: '06:00' }),
  shiftType('rest', { kind: 'rest' }),
];

/** The main shift and the extras of yesterday and today. */
function setup(today: string[], yesterday: string[] = ['rest'], more: Partial<ScheduleData> = {}) {
  const days = [[YESTERDAY, yesterday], [TODAY, today]] as const;
  const schedule = createSchedule(
    scheduleData({
      shiftTypes,
      manualShifts: days.flatMap(([date, [main]]) => (main ? [{ date, typeId: main }] : [])),
      extraShifts: days.flatMap(([date, [, ...extras]]) => extras.map((typeId, order) => ({ id: `${date}-${typeId}`, date, typeId, order }))),
      ...more,
    }),
  );
  const look = (now: number) => shiftsOfToday(schedule, TODAY, now);
  return { look, shown: (now: number) => pickShift(look(now)) };
}

describe('shift on show today', () => {
  it('says nothing without work', () => {
    expect(setup(['rest']).shown(at(10))).toBeNull();
    expect(setup([]).shown(at(10))).toBeNull();
  });

  it('puts the extra of a free day before the rest', () => {
    const { look, shown } = setup(['rest', 'late']);
    expect(look(at(10))).toHaveLength(1);
    expect(shown(at(10))).toMatchObject({ type: { id: 'late' }, status: { kind: 'before', minutes: 120 } });
  });

  it('goes from the one in progress to the next, and ends on the last one', () => {
    const { look, shown } = setup(['rest', 'night', 'day']);
    expect(look(at(5)).map(({ type }) => type.id)).toEqual(['day', 'night']);
    expect(shown(at(5))).toMatchObject({ type: { id: 'day' }, status: { kind: 'before', minutes: 60 } });
    expect(shown(at(6))).toMatchObject({ type: { id: 'day' }, status: { kind: 'during', minutes: 480 } });
    expect(shown(at(14))).toMatchObject({ type: { id: 'night' }, status: { kind: 'before' } });
    expect(shown(at(23))).toMatchObject({ type: { id: 'night' }, status: { kind: 'during', minutes: 420 } });
    expect(allFinished(look(at(23)))).toBe(false);
  });

  it('with two in progress keeps the one that started first', () => {
    const { look, shown } = setup(['late', 'day']);
    expect(look(at(13)).map(({ status }) => status.kind)).toEqual(['during', 'during']);
    expect(shown(at(11, 59))?.type.id).toBe('day');
    expect(shown(at(13))?.type.id).toBe('day');
    expect(shown(at(14))?.type.id).toBe('late');
  });

  it('when all have ended shows the one that ended last', () => {
    const { look, shown } = setup(['late', 'day']);
    expect(shown(at(20))).toMatchObject({ type: { id: 'late' }, status: { kind: 'after' } });
    expect(allFinished(look(at(20)))).toBe(true);
    expect(allFinished([])).toBe(false);
  });

  it('keeps the shifts of last night until they end, extras included', () => {
    for (const yesterday of [['night'], ['rest', 'night']]) {
      const { look, shown } = setup(['rest', 'day'], yesterday);
      expect(shown(at(0))).toMatchObject({ type: { id: 'night' }, fromYesterday: true, status: { kind: 'during', minutes: 360 } });
      expect(look(at(5, 59)).map(({ type }) => type.id)).toEqual(['night', 'day']);
      expect(look(at(6)).map(({ type }) => type.id)).toEqual(['day']);
    }
    // The same type on both days is two different shifts.
    const both = setup(['night'], ['night']).look(at(2));
    expect(new Set(both.map(({ key }) => key)).size).toBe(2);
    expect(both.map(({ status }) => status.kind)).toEqual(['during', 'before']);
  });

  it('never guesses when something without hours starts or ends', () => {
    for (const id of ['open', 'same']) {
      const { shown } = setup(['rest', id]);
      for (const now of [0, at(12), at(23, 59)]) expect(shown(now)).toMatchObject({ span: null, status: { kind: 'unknown' } });
    }
    const { look, shown } = setup(['open', 'day']);
    expect(shown(at(5))?.type.id).toBe('day');
    // It could still be ahead, so not everything has ended.
    expect(shown(at(15))?.type.id).toBe('open');
    expect(allFinished(look(at(15)))).toBe(false);
  });

  it('counts extras during vacations, but not the shift they hide', () => {
    const vacations = [{ id: 'v', startDate: YESTERDAY, endDate: TODAY }];
    expect(setup(['day', 'late'], ['night'], { vacations }).look(at(3)).map(({ type }) => type.id)).toEqual(['late']);
  });

  it('works the same with a rotation', () => {
    const { shown } = setup([], [], { rotations: [rotation('r', YESTERDAY, [['night', 1], ['rest', 1]])] });
    expect(shown(at(1))).toMatchObject({ type: { id: 'night' }, fromYesterday: true });
    expect(shown(at(7))).toBeNull();
  });
});
