import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';

import type { Friend, GratitudeEntry, ID, ImportantDate, ISODate, Interaction } from '@/types/models';
import {
  daysSince,
  daysUntilBirthday,
  nextOccurrence,
  type Occurrence,
  relativeDays,
} from '@/utils/dates';
import { INTERACTION_META } from '@/utils/interaction-meta';
import { normalize } from '@/utils/search';

export type ContactStatus = 'none' | 'ok' | 'soon' | 'overdue' | 'snoozed';
export const DUE_SOON_DAYS = 2;

export function isSnoozed(friend: Friend, now: Date): boolean {
  if (!friend.snoozedUntil) return false;
  try {
    return parseISO(friend.snoozedUntil) > now;
  } catch {
    return false;
  }
}

/** ISO strings from toISOString() sort lexicographically. */
export function byDateDesc<T extends { date: ISODate }>(a: T, b: T): number {
  if (a.date < b.date) return 1;
  if (a.date > b.date) return -1;
  return 0;
}

export function indexLastInteractions(interactions: Interaction[]): Map<ID, Interaction> {
  const map = new Map<ID, Interaction>();
  for (const i of interactions) {
    const current = map.get(i.friendId);
    if (!current || i.date > current.date) map.set(i.friendId, i);
  }
  return map;
}

export function lastInteractionFor(friendId: ID, interactions: Interaction[]): Interaction | undefined {
  let latest: Interaction | undefined;
  for (const i of interactions) {
    if (i.friendId === friendId && (!latest || i.date > latest.date)) latest = i;
  }
  return latest;
}

export function interactionsForFriend(friendId: ID, interactions: Interaction[]): Interaction[] {
  return interactions.filter((i) => i.friendId === friendId).sort(byDateDesc);
}

export function dueDateFor(friend: Friend, last?: Interaction, now?: Date): Date | undefined {
  if (now && isSnoozed(friend, now)) {
    return parseISO(friend.snoozedUntil!);
  }
  if (!friend.repeatEveryDays) return undefined;
  return addDays(parseISO(last?.date ?? friend.createdAt), friend.repeatEveryDays);
}

export function daysUntilDue(friend: Friend, last: Interaction | undefined, now: Date): number | undefined {
  const due = dueDateFor(friend, last, now);
  return due ? differenceInCalendarDays(due, now) : undefined;
}

function statusFromDaysUntilDue(days: number | undefined): ContactStatus {
  if (days === undefined) return 'none';
  if (days < 0) return 'overdue';
  if (days <= DUE_SOON_DAYS) return 'soon';
  return 'ok';
}

export function contactStatus(friend: Friend, last: Interaction | undefined, now: Date): ContactStatus {
  if (isSnoozed(friend, now)) return 'snoozed';
  return statusFromDaysUntilDue(daysUntilDue(friend, last, now));
}

export function gratitudeForFriend(friendId: ID, gratitude: GratitudeEntry[]): GratitudeEntry[] {
  return gratitude.filter((g) => g.friendIds.includes(friendId)).sort(byDateDesc);
}

export function latestGratitudeFor(friendId: ID, gratitude: GratitudeEntry[]): GratitudeEntry | undefined {
  return gratitudeForFriend(friendId, gratitude)[0];
}

export function generalGratitude(gratitude: GratitudeEntry[]): GratitudeEntry[] {
  return gratitude.filter((g) => g.friendIds.length === 0).sort(byDateDesc);
}

export interface UpcomingDate {
  item: ImportantDate;
  occurrence: Occurrence;
}

/** A friend's important dates that are still ahead, soonest first. */
export function upcomingImportantDates(friend: Friend, now: Date): UpcomingDate[] {
  const out: UpcomingDate[] = [];
  for (const item of friend.importantDates ?? []) {
    const occurrence = nextOccurrence(item.date, item.yearly, now);
    if (occurrence) out.push({ item, occurrence });
  }
  return out.sort(
    (a, b) =>
      a.occurrence.daysAway - b.occurrence.daysAway || a.item.label.localeCompare(b.item.label),
  );
}

export interface DashboardEntry {
  friend: Friend;
  last?: Interaction;
  status: ContactStatus;
  daysSinceContact?: number;
  daysUntilDue?: number;
  daysUntilBirthday?: number;
  /** The soonest upcoming important date, if any. */
  nextImportantDate?: UpcomingDate;
  latestGratitude?: GratitudeEntry;
}

export type DashboardFilter = 'all' | 'attention' | 'planned' | 'birthdays';

function safeDaysUntilBirthday(birthday: string | undefined, now: Date): number | undefined {
  if (!birthday) return undefined;
  try {
    return daysUntilBirthday(birthday, now);
  } catch {
    return undefined;
  }
}

function compareDashboard(a: DashboardEntry, b: DashboardEntry): number {
  const aOver = a.status === 'overdue';
  const bOver = b.status === 'overdue';
  if (aOver !== bOver) return aOver ? -1 : 1;
  if (aOver && bOver) return (a.daysUntilDue ?? 0) - (b.daysUntilDue ?? 0);
  const aRef = a.last?.date ?? a.friend.createdAt;
  const bRef = b.last?.date ?? b.friend.createdAt;
  if (aRef !== bRef) return aRef < bRef ? -1 : 1;
  return a.friend.name.localeCompare(b.friend.name);
}

export function buildDashboard(
  friends: Friend[],
  interactions: Interaction[],
  gratitude: GratitudeEntry[],
  now: Date,
): DashboardEntry[] {
  const lastBy = indexLastInteractions(interactions);
  const gratitudeBy = new Map<ID, GratitudeEntry>();
  for (const g of gratitude) {
    for (const id of g.friendIds) {
      const current = gratitudeBy.get(id);
      if (!current || g.date > current.date) gratitudeBy.set(id, g);
    }
  }
  return friends
    .filter((f) => !f.archived)
    .map((friend): DashboardEntry => {
      const last = lastBy.get(friend.id);
      const due = daysUntilDue(friend, last, now);
      return {
        friend,
        last,
        status: contactStatus(friend, last, now),
        daysSinceContact: last ? daysSince(last.date, now) : undefined,
        daysUntilDue: due,
        daysUntilBirthday: safeDaysUntilBirthday(friend.birthday, now),
        nextImportantDate: upcomingImportantDates(friend, now)[0],
        latestGratitude: gratitudeBy.get(friend.id),
      };
    })
    .sort(compareDashboard);
}

export function filterDashboard(
  entries: DashboardEntry[],
  filter: DashboardFilter,
): DashboardEntry[] {
  if (filter === 'all') return entries;
  if (filter === 'attention') {
    return entries.filter((e) => e.status === 'overdue' || e.status === 'soon');
  }
  if (filter === 'planned') {
    return entries
      .filter((e) => Boolean(e.friend.nextPlanned))
      .sort((a, b) =>
        (a.friend.nextPlanned?.at ?? '').localeCompare(b.friend.nextPlanned?.at ?? ''),
      );
  }
  return entries
    .filter((e) => e.daysUntilBirthday !== undefined && e.daysUntilBirthday <= 30)
    .sort((a, b) => (a.daysUntilBirthday ?? 999) - (b.daysUntilBirthday ?? 999));
}

export function upcomingHighlights(entries: DashboardEntry[], now: Date): {
  birthdaysSoon: DashboardEntry[];
  plannedSoon: DashboardEntry[];
} {
  const birthdaysSoon = entries
    .filter((e) => e.daysUntilBirthday !== undefined && e.daysUntilBirthday <= 7)
    .sort((a, b) => (a.daysUntilBirthday ?? 999) - (b.daysUntilBirthday ?? 999));

  const plannedSoon = entries
    .filter((e) => {
      if (!e.friend.nextPlanned?.at) return false;
      try {
        const diff = differenceInCalendarDays(parseISO(e.friend.nextPlanned.at), now);
        return diff >= 0 && diff <= 2;
      } catch {
        return false;
      }
    })
    .sort((a, b) =>
      (a.friend.nextPlanned?.at ?? '').localeCompare(b.friend.nextPlanned?.at ?? ''),
    );

  return { birthdaysSoon, plannedSoon };
}

export function formatLastContact(last: Interaction | undefined, now: Date): string {
  if (!last) return 'No contact logged yet';
  return `${INTERACTION_META[last.type].past} ${relativeDays(daysSince(last.date, now))}`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

export function statusMessage(
  entry: Pick<DashboardEntry, 'friend' | 'status' | 'daysUntilDue'>,
): string | undefined {
  const name = firstName(entry.friend.name);
  if (entry.status === 'snoozed') return `Snoozed for now`;
  if (entry.status === 'overdue') return `It's been a while since you spoke with ${name}`;
  if (entry.status === 'soon') {
    return entry.daysUntilDue === 0
      ? `A good day to reach out to ${name}`
      : `Time to catch up with ${name} soon`;
  }
  return undefined;
}

/** Groups that differ only in case, spacing or accents are the same group. */
export function groupKey(group: string): string {
  return normalize(group).replace(/\s+/g, ' ').trim();
}

/** Tidies spacing in a group name: trims and collapses runs of spaces. */
const tidyGroup = (group: string) => group.replace(/\s+/g, ' ').trim();

/**
 * The display name for each group: the spelling most friends use, then one
 * starting with a capital, then alphabetical.
 */
export function canonicalGroupNames(friends: Friend[]): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  for (const f of friends) {
    if (!f.group) continue;
    const name = tidyGroup(f.group);
    if (!name) continue;
    const key = groupKey(name);
    const spellings = counts.get(key) ?? new Map<string, number>();
    spellings.set(name, (spellings.get(name) ?? 0) + 1);
    counts.set(key, spellings);
  }
  const startsUpper = (s: string) => s[0] !== s[0].toLowerCase();
  const names = new Map<string, string>();
  for (const [key, spellings] of counts) {
    const best = [...spellings.entries()].sort(
      ([a, ca], [b, cb]) =>
        cb - ca || Number(startsUpper(b)) - Number(startsUpper(a)) || a.localeCompare(b),
    )[0][0];
    names.set(key, best);
  }
  return names;
}

/** Friends with every group spelled the canonical way; unchanged friends keep their identity. */
export function withCanonicalGroups(friends: Friend[], updatedAt: string): Friend[] {
  const names = canonicalGroupNames(friends);
  return friends.map((f) => {
    if (!f.group) return f;
    const canonical = names.get(groupKey(f.group));
    return canonical && canonical !== f.group ? { ...f, group: canonical, updatedAt } : f;
  });
}

export function collectGroups(friends: Friend[]): string[] {
  return [...canonicalGroupNames(friends).values()].sort((a, b) => a.localeCompare(b));
}
