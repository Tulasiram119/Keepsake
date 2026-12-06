import {
  atDayOffset,
  daysSince,
  daysUntilBirthday,
  formatBirthday,
  formatDay,
  isValidBirthday,
  relativeDays,
  setHour,
  shiftDays,
  nextOccurrence,
  toBirthdayString,
  yearsLabel,
} from '@/utils/dates';

const now = new Date(2026, 9, 7, 10, 0, 0); // 7 Oct 2026, 10:00 local

describe('daysSince', () => {
  it('counts calendar days, not 24h blocks', () => {
    expect(daysSince(new Date(2026, 9, 6, 23, 0).toISOString(), now)).toBe(1);
    expect(daysSince(new Date(2026, 9, 7, 1, 0).toISOString(), now)).toBe(0);
    expect(daysSince(new Date(2026, 8, 25, 12, 0).toISOString(), now)).toBe(12);
  });
});

describe('relativeDays', () => {
  it.each([
    [0, 'today'],
    [1, 'yesterday'],
    [12, '12 days ago'],
    [-1, 'tomorrow'],
    [-3, 'in 3 days'],
  ])('%i → %s', (days, text) => {
    expect(relativeDays(days)).toBe(text);
  });
});

describe('formatDay', () => {
  it('omits the year for the current year', () => {
    expect(formatDay(new Date(2026, 2, 3).toISOString(), now)).toBe('Tue, 3 Mar');
  });
  it('includes the year otherwise', () => {
    expect(formatDay(new Date(2025, 11, 25).toISOString(), now)).toBe('25 Dec 2025');
  });
});

describe('date arithmetic', () => {
  it('atDayOffset keeps time unless an hour is given', () => {
    const y = new Date(atDayOffset(now, -1));
    expect([y.getDate(), y.getHours()]).toEqual([6, 10]);
    const t = new Date(atDayOffset(now, 1, 18));
    expect([t.getDate(), t.getHours(), t.getMinutes()]).toEqual([8, 18, 0]);
  });
  it('shiftDays and setHour', () => {
    const base = now.toISOString();
    expect(new Date(shiftDays(base, 3)).getDate()).toBe(10);
    expect(new Date(setHour(base, 7)).getHours()).toBe(7);
  });
});

describe('birthdays', () => {
  it('validates MM-DD and YYYY-MM-DD', () => {
    expect(isValidBirthday('03-12')).toBe(true);
    expect(isValidBirthday('1994-03-12')).toBe(true);
    expect(isValidBirthday('13-01')).toBe(false);
    expect(isValidBirthday('3-12')).toBe(false);
    expect(isValidBirthday('')).toBe(false);
  });
  it('formats', () => {
    expect(formatBirthday('03-12')).toBe('12 Mar');
    expect(formatBirthday('1994-03-12')).toBe('12 Mar 1994');
  });
  it('counts days until the next birthday', () => {
    expect(daysUntilBirthday('10-07', now)).toBe(0);
    expect(daysUntilBirthday('10-19', now)).toBe(12);
    expect(daysUntilBirthday('1990-10-06', now)).toBe(364);
  });
});

describe('birthday edge cases', () => {
  it('rejects days that do not exist in the month', () => {
    expect(isValidBirthday('02-31')).toBe(false);
    expect(isValidBirthday('04-31')).toBe(false);
    expect(isValidBirthday('2023-02-29')).toBe(false);
    expect(isValidBirthday('02-29')).toBe(true);
    expect(isValidBirthday('2024-02-29')).toBe(true);
  });

  it('counts a Feb 29 birthday down to Feb 28 in non-leap years', () => {
    const now = new Date(2027, 1, 20, 12);
    expect(daysUntilBirthday('02-29', now)).toBe(8);
  });
});

describe('toBirthdayString', () => {
  it('stores the year only when known', () => {
    const d = new Date(1994, 2, 12);
    expect(toBirthdayString(d, true)).toBe('1994-03-12');
    expect(toBirthdayString(d, false)).toBe('03-12');
    expect(isValidBirthday(toBirthdayString(d, false))).toBe(true);
  });
});

describe('nextOccurrence', () => {
  const now = new Date(2026, 9, 7, 15);

  it('finds the next yearly occurrence and counts the years', () => {
    expect(nextOccurrence('2016-10-07', true, now)).toEqual({
      date: new Date(2026, 9, 7),
      daysAway: 0,
      years: 10,
    });
    const passed = nextOccurrence('2020-03-01', true, now);
    expect(passed?.date).toEqual(new Date(2027, 2, 1));
    expect(passed?.years).toBe(7);
  });

  it('returns one-off dates until they pass', () => {
    expect(nextOccurrence('2026-10-20', false, now)?.daysAway).toBe(13);
    expect(nextOccurrence('2026-10-06', false, now)).toBeUndefined();
  });

  it('labels whole years only', () => {
    expect(yearsLabel(1)).toBe('1 year');
    expect(yearsLabel(5)).toBe('5 years');
    expect(yearsLabel(0)).toBeUndefined();
    expect(yearsLabel(undefined)).toBeUndefined();
  });
});
