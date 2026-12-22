import { expect, it } from 'vitest';

import { shiftSpan } from '@/domain/shiftClock';

import { arcOf, dialAngle, nearestTurn } from './ShiftDial';

const arc = (startTime: string, endTime: string) => arcOf(shiftSpan({ startTime, endTime })!);

it('puts midnight at the top and moves clockwise', () => {
  expect([0, 360, 720, 1080].map(dialAngle)).toEqual([0, 90, 180, 270]);
});

it('draws shifts through midnight, and long ones the long way round', () => {
  // From the left, over the top, to the right.
  expect(arc('18:00', '06:00')).toEqual({ turn: 270, length: 720 });
  expect(arc('06:00', '18:00')).toEqual({ turn: 90, length: 720 });
  expect(arc('06:00', '00:00')).toEqual({ turn: 90, length: 1080 });
  expect(shiftSpan({ startTime: '06:00', endTime: '06:00' })).toBeNull();
});

it('goes the short way round, also past midnight', () => {
  expect(nearestTurn(359.75, 0)).toBe(360);
  expect(nearestTurn(720, 0.25)).toBe(720.25);
  expect(nearestTurn(90, 120)).toBe(120);
  expect(nearestTurn(10, 350)).toBe(-10);
});
