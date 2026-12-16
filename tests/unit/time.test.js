import { describe, expect, it } from 'vitest';
import { addDays, dayKey, daysBetween, isoWeekId, parseDayKey, weekdayIndex, weekKeys } from '../../src/lib/time.js';

describe('day keys', () => {
  it('use the local calendar date, from midnight to 23:59', () => {
    expect(dayKey(new Date(2026, 11, 14, 0, 0, 0))).toBe('2026-12-14');
    expect(dayKey(new Date(2026, 11, 14, 23, 59, 59))).toBe('2026-12-14');
    expect(dayKey(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
  });
  it('parse back to local midnight', () => {
    const d = parseDayKey('2026-12-14');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 14, 0]);
  });
  it('add days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(daysBetween('2026-12-01', '2026-12-14')).toBe(13);
    expect(daysBetween('2026-12-14', '2026-12-01')).toBe(-13);
  });
  it('number weekdays from Monday', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-20')).toBe(6); // Sunday
  });
});

describe('ISO week ids', () => {
  it('match the brief example', () => {
    expect(isoWeekId(new Date(2026, 11, 14))).toBe('2026-W51');
    expect(isoWeekId('2026-12-20')).toBe('2026-W51');
    expect(isoWeekId('2026-12-21')).toBe('2026-W52');
  });
  it('follow the Thursday rule at year boundaries', () => {
    expect(isoWeekId('2025-12-29')).toBe('2026-W01'); // Monday before 1 Jan 2026 (a Thursday)
    expect(isoWeekId('2026-01-01')).toBe('2026-W01');
    expect(isoWeekId('2026-12-31')).toBe('2026-W53'); // 2026 has 53 weeks
    expect(isoWeekId('2027-01-03')).toBe('2026-W53');
    expect(isoWeekId('2027-01-04')).toBe('2027-W01');
    expect(isoWeekId('2024-12-30')).toBe('2025-W01');
    expect(isoWeekId('2021-01-03')).toBe('2020-W53');
  });
  it('list Monday to Sunday of a week', () => {
    expect(weekKeys('2026-12-17')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    expect(weekKeys(new Date(2026, 11, 20, 23, 30))[0]).toBe('2026-12-14');
    expect(weekKeys('2027-01-01')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  });
});
