import { afterEach, describe, expect, it, vi } from 'vitest';

import { addDays, daysBetween, isCivilDate, todayFrom, toLocalDate, weekdayOf } from './civilDate';
import { buildMonthGrid, firstDayOfMonth, monthIndexOf } from './monthGrid';

afterEach(() => vi.unstubAllEnvs());

describe('civil dates', () => {
  it('crosses months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2100-02-28', 1)).toBe('2100-03-01');
    expect(daysBetween('2028-01-01', '2029-01-01')).toBe(366);
    expect(addDays('1969-12-31', 1)).toBe('1970-01-01');
  });

  it('knows the weekday, also before 1970', () => {
    expect(weekdayOf('2026-12-22')).toBe(2);
    expect(weekdayOf('1960-01-01')).toBe(5);
  });

  it.each(['America/Bogota', 'Europe/Madrid', 'America/New_York', 'Pacific/Auckland', 'Asia/Beirut'])(
    'does not depend on the zone or daylight saving: %s',
    (zone) => {
      vi.stubEnv('TZ', zone);
      for (let offset = 0; offset < 800; offset += 1) {
        const date = addDays('2026-01-01', offset);
        expect(daysBetween('2026-01-01', date)).toBe(offset);
        expect(todayFrom(toLocalDate(date))).toBe(date);
      }
    },
  );

  it('uses the local day, not the UTC one', () => {
    vi.stubEnv('TZ', 'America/Bogota');
    expect(todayFrom(new Date('2026-12-23T03:00:00Z'))).toBe('2026-12-22');
  });

  it('rejects dates that do not exist', () => {
    expect(isCivilDate('2028-02-29')).toBe(true);
    for (const value of ['2027-02-29', '2026-13-01', '2026-04-31', '2026-1-1', '', '0001-01-01']) {
      expect(isCivilDate(value)).toBe(false);
    }
  });
});

describe('month grid', () => {
  it('always has six rows, 42 consecutive days and day 1 in the first row', () => {
    for (const weekStart of [0, 1] as const) {
      for (let month = 2020 * 12; month < 2045 * 12; month += 1) {
        const weeks = buildMonthGrid(month, weekStart);
        const days = weeks.flat();
        expect(weeks).toHaveLength(6);
        expect(weeks.every((week) => week.length === 7)).toBe(true);
        expect(days).toHaveLength(42);
        expect(weeks[0]).toContain(firstDayOfMonth(month));
        expect(weekdayOf(days[0]!)).toBe(weekStart);
        expect(daysBetween(days[0]!, days[41]!)).toBe(41);
        expect(days).toContain(addDays(firstDayOfMonth(month + 1), -1));
      }
    }
  });

  it('converts between dates and months', () => {
    expect(firstDayOfMonth(monthIndexOf('2026-12-22'))).toBe('2026-12-01');
    expect(firstDayOfMonth(monthIndexOf('2026-12-22') + 1)).toBe('2027-01-01');
  });
});
