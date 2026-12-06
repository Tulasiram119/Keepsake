import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameYear,
  parseISO,
} from 'date-fns';

import type { ISODate } from '@/types/models';

/** Whole calendar days from `iso` until `now` (positive when `iso` is in the past). */
export function daysSince(iso: ISODate, now: Date): number {
  return differenceInCalendarDays(now, parseISO(iso));
}

export function relativeDays(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days === -1) return 'tomorrow';
  if (days > 1) return `${days} days ago`;
  return `in ${-days} days`;
}

export function formatDay(iso: ISODate, now: Date): string {
  const d = parseISO(iso);
  return isSameYear(d, now) ? format(d, 'EEE, d MMM') : format(d, 'd MMM yyyy');
}

export function formatDayTime(iso: ISODate, now: Date): string {
  return `${formatDay(iso, now)} · ${format(parseISO(iso), 'h:mm a')}`;
}

/** `now` moved by `offset` calendar days; optionally pinned to `hour`:00. */
export function atDayOffset(now: Date, offset: number, hour?: number): ISODate {
  const d = addDays(now, offset);
  if (hour !== undefined) d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

export function shiftDays(iso: ISODate, days: number): ISODate {
  return addDays(parseISO(iso), days).toISOString();
}

export function setHour(iso: ISODate, hour: number): ISODate {
  const d = parseISO(iso);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

const BIRTHDAY_RE = /^(?:(\d{4})-)?(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Days in `month` (1-12). Without a year, February allows the 29th. */
function daysInMonth(month: number, year?: number): number {
  return new Date(year ?? 2000, month, 0).getDate();
}

/** Year (if given), month and day of a valid "MM-DD" / "YYYY-MM-DD" birthday, else undefined. */
export function matchBirthday(v: string): { year?: number; month: number; day: number } | undefined {
  const m = BIRTHDAY_RE.exec(v.trim());
  if (!m) return undefined;
  const year = m[1] ? Number(m[1]) : undefined;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (day > daysInMonth(month, year)) return undefined;
  return { year, month, day };
}

export function isValidBirthday(v: string): boolean {
  return matchBirthday(v) !== undefined;
}

function parseBirthday(v: string): { year?: number; month: number; day: number } {
  const parsed = matchBirthday(v);
  if (!parsed) throw new Error(`Invalid birthday: ${v}`);
  return parsed;
}

/**
 * The birthday's date in `year`. A Feb 29 birthday falls on Feb 28 in
 * non-leap years instead of rolling over into March.
 */
export function birthdayInYear(month: number, day: number, year: number): Date {
  return new Date(year, month - 1, Math.min(day, daysInMonth(month, year)));
}

/** Month and day of a valid birthday string, or undefined. */
export function birthdayMonthDay(v: string): { month: number; day: number } | undefined {
  const parsed = matchBirthday(v);
  return parsed ? { month: parsed.month, day: parsed.day } : undefined;
}

export function formatBirthday(v: string): string {
  const { year, month, day } = parseBirthday(v);
  const d = new Date(2000, month - 1, day);
  return year ? `${format(d, 'd MMM')} ${year}` : format(d, 'd MMM');
}

export function daysUntilBirthday(v: string, now: Date): number {
  const { month, day } = parseBirthday(v);
  let next = birthdayInYear(month, day, now.getFullYear());
  if (differenceInCalendarDays(next, now) < 0) {
    next = birthdayInYear(month, day, now.getFullYear() + 1);
  }
  return differenceInCalendarDays(next, now);
}

/** Builds the stored birthday string: "YYYY-MM-DD", or "MM-DD" when the year is unknown. */
export function toBirthdayString(date: Date, includeYear: boolean): string {
  return format(date, includeYear ? 'yyyy-MM-dd' : 'MM-dd');
}

export interface Occurrence {
  /** The next (or current, if today) occurrence, at midnight. */
  date: Date;
  daysAway: number;
  /** Whole years since the original date, for yearly dates. */
  years?: number;
}

/**
 * The next time an important date comes round: yearly dates repeat (a Feb 29
 * date falls on Feb 28 in other years); one-off dates have none once passed.
 */
export function nextOccurrence(date: string, yearly: boolean, now: Date): Occurrence | undefined {
  const parsed = matchBirthday(date);
  if (!parsed) return undefined;
  const { year, month, day } = parsed;
  if (!yearly) {
    if (year === undefined) return undefined;
    const d = new Date(year, month - 1, day);
    const daysAway = differenceInCalendarDays(d, now);
    return daysAway >= 0 ? { date: d, daysAway } : undefined;
  }
  let nextYear = now.getFullYear();
  let d = birthdayInYear(month, day, nextYear);
  if (differenceInCalendarDays(d, now) < 0) {
    nextYear += 1;
    d = birthdayInYear(month, day, nextYear);
  }
  return {
    date: d,
    daysAway: differenceInCalendarDays(d, now),
    years: year !== undefined ? nextYear - year : undefined,
  };
}

/** "5 years" style label for an anniversary count, or undefined below one year. */
export function yearsLabel(years: number | undefined): string | undefined {
  if (years === undefined || years < 1) return undefined;
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}
