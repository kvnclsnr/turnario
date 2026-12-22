import { describe, expect, it } from 'vitest';

import { createSchedule } from './schedule';
import { findNextDay, isRestDay, isWorkDay, shiftSpan } from './shiftClock';
import { rotation, scheduleData, shiftType } from './testData';

const schedule = createSchedule(
  scheduleData({
    shiftTypes: [
      shiftType('D', { startTime: '06:00', endTime: '18:00' }),
      shiftType('N', { startTime: '18:00', endTime: '06:00' }),
      shiftType('L', { kind: 'rest' }),
    ],
    rotations: [rotation('a', '2026-12-01', [['D', 1], ['N', 1], ['L', 1]])],
  }),
);

describe('shift clock', () => {
  it('extends shifts that end the next day', () => {
    expect(shiftSpan({ startTime: '18:00', endTime: '06:00' })).toEqual({ start: 1080, end: 1800 });
    expect(shiftSpan({ startTime: null, endTime: null })).toBeNull();
  });

  it('finds the next rest and the next work day', () => {
    expect(findNextDay(schedule, '2026-12-01', isRestDay)?.date).toBe('2026-12-03');
    expect(findNextDay(schedule, '2026-12-03', isWorkDay)?.date).toBe('2026-12-04');
    expect(findNextDay(createSchedule(scheduleData()), '2026-12-03', isWorkDay)).toBeNull();
  });
});
