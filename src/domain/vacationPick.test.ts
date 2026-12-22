import { describe, expect, it } from 'vitest';

import { newPick, pickMark, stepBackPick, touchDay } from './vacationPick';

const range = newPick('2026-12-28', '2027-02-10');

describe('choosing vacations on the calendar', () => {
  it('takes the first day and then the last one, across years', () => {
    expect(touchDay(newPick(null), '2026-12-28')).toEqual(newPick('2026-12-28'));
    expect(touchDay(newPick('2026-12-28'), '2027-02-10')).toEqual(range);
  });

  it('makes a single day by touching it twice', () => {
    expect(touchDay(newPick('2026-12-28'), '2026-12-28')).toEqual(newPick('2026-12-28', '2026-12-28'));
  });

  it('starts again from an earlier day while there is no end', () => {
    expect(touchDay(newPick('2026-12-28'), '2026-12-20')).toEqual(newPick('2026-12-20'));
  });

  it('changes one end after touching it', () => {
    const start = touchDay(range, '2026-12-28');
    expect(start.editing).toBe('start');
    expect(touchDay(start, '2027-01-04')).toEqual(newPick('2027-01-04', '2027-02-10'));
    const end = touchDay(range, '2027-02-10');
    expect(end.editing).toBe('end');
    expect(touchDay(end, '2026-12-28')).toEqual(newPick('2026-12-28', '2026-12-28'));
  });

  it('asks which end when the touch does not say it', () => {
    const single = newPick('2026-12-28', '2026-12-28');
    expect(touchDay(single, '2026-12-28')).toEqual({ ...single, editing: 'choose' });
    expect(touchDay(range, '2027-01-04')).toEqual({ ...range, editing: 'choose' });
  });

  it('keeps the range when an end would cross the other, and lets the person go on', () => {
    const crossed = touchDay({ ...range, editing: 'start' }, '2027-02-11');
    expect(crossed).toEqual({ ...range, editing: 'start', rejected: true });
    expect(touchDay(crossed, '2027-02-01')).toEqual(newPick('2027-02-01', '2027-02-10'));
    expect(touchDay({ ...range, editing: 'end' }, '2026-12-27')).toEqual({ ...range, editing: 'end', rejected: true });
  });

  it('goes back one step at a time', () => {
    expect(stepBackPick({ ...range, editing: 'end', rejected: true })).toEqual(range);
    expect(stepBackPick(range)).toEqual(newPick('2026-12-28'));
    expect(stepBackPick(newPick('2026-12-28'))).toEqual(newPick(null));
    expect(stepBackPick(newPick(null))).toBeNull();
  });

  it('marks both ends and what is between them', () => {
    expect(['2026-12-27', '2026-12-28', '2027-01-15', '2027-02-10', '2027-02-11'].map((date) => pickMark(range, date)))
      .toEqual([null, 'start', 'middle', 'end', null]);
    expect(pickMark(newPick('2026-12-28', '2026-12-28'), '2026-12-28')).toBe('single');
    expect(pickMark(newPick('2026-12-28'), '2026-12-29')).toBeNull();
  });
});
