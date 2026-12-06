import { addMonths, addWeeks, differenceInCalendarDays, parseISO } from 'date-fns';

import type { PlannedContact, PlanRepeat } from '@/types/models';

export const PLAN_REPEAT_LABEL: Record<PlanRepeat, string> = {
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  monthly: 'Every month',
};

/** Short form for tags: "weekly", "every 2 weeks", "monthly". */
export const PLAN_REPEAT_SHORT: Record<PlanRepeat, string> = {
  weekly: 'weekly',
  biweekly: 'every 2 weeks',
  monthly: 'monthly',
};

/** The `n`th occurrence after `anchor` (n = 0 is the anchor itself). */
function step(anchor: Date, repeat: PlanRepeat, n: number): Date {
  if (repeat === 'monthly') return addMonths(anchor, n);
  return addWeeks(anchor, repeat === 'weekly' ? n : 2 * n);
}

/**
 * The first occurrence of a repeating plan that falls on `day` or later,
 * keeping the original time of day. Monthly steps count from the original
 * date, so a plan on the 31st returns to the 31st after shorter months.
 */
export function nextPlanOccurrence(anchor: Date, repeat: PlanRepeat, day: Date): Date {
  let n = 0;
  let candidate = anchor;
  while (differenceInCalendarDays(candidate, day) < 0) {
    n += 1;
    candidate = step(anchor, repeat, n);
  }
  return candidate;
}

/** The next `count` occurrences of a plan starting from its current date. */
export function planOccurrences(plan: PlannedContact, count: number): Date[] {
  const anchor = parseISO(plan.at);
  if (!plan.repeat) return [anchor];
  return Array.from({ length: count }, (_, n) => step(anchor, plan.repeat!, n));
}

/**
 * A repeating plan whose day has passed, moved to its next occurrence on or
 * after `today`. Returns undefined when nothing needs to change.
 */
export function rolledPlan(plan: PlannedContact, today: Date): PlannedContact | undefined {
  if (!plan.repeat) return undefined;
  const at = parseISO(plan.at);
  if (Number.isNaN(at.getTime()) || differenceInCalendarDays(at, today) >= 0) return undefined;
  const next = nextPlanOccurrence(at, plan.repeat, today);
  return { at: next.toISOString(), type: plan.type, repeat: plan.repeat };
}
