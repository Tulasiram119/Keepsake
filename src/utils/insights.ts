import { differenceInCalendarDays, isSameDay, parseISO, subMonths } from 'date-fns';

import type {
  Friend,
  GratitudeEntry,
  ID,
  ISODate,
  Interaction,
  InteractionType,
} from '@/types/models';
import { daysSince } from '@/utils/dates';
import { type DashboardEntry, upcomingImportantDates } from '@/utils/derived';

/**
 * How far through their stay-in-touch rhythm a friend is: 0 right after
 * contact, 1 on the due day, above 1 when overdue. Undefined without a rhythm.
 */
export function cadenceProgress(
  friend: Friend,
  last: Interaction | undefined,
  now: Date,
): number | undefined {
  if (!friend.repeatEveryDays || friend.repeatEveryDays <= 0) return undefined;
  const elapsed = Math.max(0, daysSince(last?.date ?? friend.createdAt, now));
  return elapsed / friend.repeatEveryDays;
}

export interface FriendStats {
  total: number;
  /** Average whole days between consecutive moments; needs at least two. */
  averageGapDays?: number;
  /** Moments in the last 30 days. */
  last30Days: number;
  favoriteType?: InteractionType;
}

export function friendStats(interactions: Interaction[], now: Date): FriendStats {
  const total = interactions.length;
  const sorted = [...interactions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let averageGapDays: number | undefined;
  if (sorted.length >= 2) {
    const span = differenceInCalendarDays(
      parseISO(sorted[sorted.length - 1].date),
      parseISO(sorted[0].date),
    );
    averageGapDays = Math.round(span / (sorted.length - 1));
  }

  const last30Days = interactions.filter((i) => {
    const d = daysSince(i.date, now);
    return d >= 0 && d < 30;
  }).length;

  const counts = new Map<InteractionType, number>();
  for (const i of interactions) counts.set(i.type, (counts.get(i.type) ?? 0) + 1);
  let favoriteType: InteractionType | undefined;
  let best = 0;
  for (const [type, count] of counts) {
    if (count > best) {
      best = count;
      favoriteType = type;
    }
  }

  return { total, averageGapDays, last30Days, favoriteType };
}

export type AgendaItem =
  | { kind: 'plan'; key: string; friend: Friend; daysAway: number; at: ISODate; type: InteractionType }
  | { kind: 'birthday'; key: string; friend: Friend; daysAway: number }
  | { kind: 'date'; key: string; friend: Friend; daysAway: number; label: string; years?: number };

/** Plans and birthdays in the next `withinDays` days, soonest first. */
export function upcomingAgenda(
  entries: DashboardEntry[],
  now: Date,
  withinDays = 7,
): AgendaItem[] {
  const items: AgendaItem[] = [];
  for (const e of entries) {
    const plan = e.friend.nextPlanned;
    if (plan?.at) {
      let daysAway: number | undefined;
      try {
        daysAway = differenceInCalendarDays(parseISO(plan.at), now);
      } catch {
        daysAway = undefined;
      }
      if (daysAway !== undefined && daysAway >= 0 && daysAway <= withinDays) {
        items.push({
          kind: 'plan',
          key: `plan-${e.friend.id}`,
          friend: e.friend,
          daysAway,
          at: plan.at,
          type: plan.type,
        });
      }
    }
    if (e.daysUntilBirthday !== undefined && e.daysUntilBirthday <= withinDays) {
      items.push({
        kind: 'birthday',
        key: `bday-${e.friend.id}`,
        friend: e.friend,
        daysAway: e.daysUntilBirthday,
      });
    }
    for (const { item, occurrence } of upcomingImportantDates(e.friend, now)) {
      if (occurrence.daysAway > withinDays) break;
      items.push({
        kind: 'date',
        key: `date-${e.friend.id}-${item.id}`,
        friend: e.friend,
        daysAway: occurrence.daysAway,
        label: item.label,
        years: occurrence.years,
      });
    }
  }
  return items.sort((a, b) => {
    if (a.daysAway !== b.daysAway) return a.daysAway - b.daysAway;
    // Same day: birthdays, then other dates, then plans by time.
    const rank = { birthday: 0, date: 1, plan: 2 } as const;
    if (a.kind !== b.kind) return rank[a.kind] - rank[b.kind];
    if (a.kind === 'plan' && b.kind === 'plan') return a.at.localeCompare(b.at);
    return a.friend.name.localeCompare(b.friend.name);
  });
}

export type FriendSort = 'name' | 'longest' | 'recent';

export const FRIEND_SORT_LABEL: Record<FriendSort, string> = {
  name: 'A–Z',
  longest: 'Longest apart',
  recent: 'Recently seen',
};

export const NEXT_FRIEND_SORT: Record<FriendSort, FriendSort> = {
  name: 'longest',
  longest: 'recent',
  recent: 'name',
};

/** Sorts a copy. Friends never contacted count as the longest apart. */
export function sortFriends(
  friends: Friend[],
  lastBy: Map<ID, Interaction>,
  sort: FriendSort,
): Friend[] {
  const byName = (a: Friend, b: Friend) => a.name.localeCompare(b.name);
  const list = [...friends];
  if (sort === 'name') return list.sort(byName);
  return list.sort((a, b) => {
    const ad = lastBy.get(a.id)?.date;
    const bd = lastBy.get(b.id)?.date;
    if (ad === bd) return byName(a, b);
    if (!ad) return sort === 'longest' ? -1 : 1;
    if (!bd) return sort === 'longest' ? 1 : -1;
    const older = ad < bd ? -1 : 1;
    return sort === 'longest' ? older : -older;
  });
}

export interface ReachOutSuggestion {
  entry: DashboardEntry;
  reason: string;
  score: number;
}

/**
 * Picks a few friends worth reaching out to now, most pressing first.
 * Skips snoozed friends and anyone with a plan in the next week.
 */
export function suggestReachOuts(
  entries: DashboardEntry[],
  now: Date,
  limit = 3,
): ReachOutSuggestion[] {
  const out: ReachOutSuggestion[] = [];
  for (const entry of entries) {
    const { friend, status, daysUntilDue, daysSinceContact, daysUntilBirthday, nextImportantDate } =
      entry;
    if (status === 'snoozed') continue;

    if (friend.nextPlanned?.at) {
      try {
        const away = differenceInCalendarDays(parseISO(friend.nextPlanned.at), now);
        if (away >= 0 && away <= 7) continue;
      } catch {
        // Ignore an unreadable plan date and judge the friend normally.
      }
    }

    let suggestion: Omit<ReachOutSuggestion, 'entry'> | undefined;
    if (status === 'overdue' && daysUntilDue !== undefined) {
      const over = -daysUntilDue;
      const ratio = friend.repeatEveryDays ? over / friend.repeatEveryDays : 0;
      suggestion = {
        score: 100 + ratio * 50 + over,
        reason: `${over} ${over === 1 ? 'day' : 'days'} past your ${friend.repeatEveryDays}-day rhythm`,
      };
    } else if (daysUntilBirthday !== undefined && daysUntilBirthday <= 3) {
      suggestion = {
        score: 90 - daysUntilBirthday,
        reason:
          daysUntilBirthday === 0
            ? "It's their birthday today"
            : `Birthday in ${daysUntilBirthday} ${daysUntilBirthday === 1 ? 'day' : 'days'}`,
      };
    } else if (nextImportantDate && nextImportantDate.occurrence.daysAway <= 3) {
      const away = nextImportantDate.occurrence.daysAway;
      suggestion = {
        score: 85 - away,
        reason:
          away === 0
            ? `${nextImportantDate.item.label} is today`
            : `${nextImportantDate.item.label} in ${away} ${away === 1 ? 'day' : 'days'}`,
      };
    } else if (!friend.repeatEveryDays && daysSinceContact !== undefined && daysSinceContact >= 45) {
      suggestion = {
        score: 50 + daysSinceContact / 10,
        reason: `No catch-up in ${daysSinceContact} days`,
      };
    } else if (daysSinceContact === undefined && daysSince(friend.createdAt, now) >= 14) {
      suggestion = { score: 40, reason: "You haven't logged a moment yet" };
    } else if (status === 'soon') {
      suggestion = {
        score: 30 - (daysUntilDue ?? 0),
        reason: daysUntilDue === 0 ? 'Due today' : `Due in ${daysUntilDue} days`,
      };
    }

    if (suggestion) out.push({ entry, ...suggestion });
  }
  return out
    .sort((a, b) => b.score - a.score || a.entry.friend.name.localeCompare(b.entry.friend.name))
    .slice(0, limit);
}

export type Memory =
  | { kind: 'moment'; key: string; when: string; date: ISODate; interaction: Interaction; friend: Friend }
  | { kind: 'gratitude'; key: string; when: string; date: ISODate; entry: GratitudeEntry; friends: Friend[] };

/** Which look-back a date matches: this calendar day in an earlier year, or exactly 1 or 6 months ago. */
function lookBack(date: Date, now: Date): { when: string; rank: number } | undefined {
  const years = now.getFullYear() - date.getFullYear();
  if (years > 0 && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) {
    return { when: years === 1 ? 'A year ago today' : `${years} years ago today`, rank: years };
  }
  if (isSameDay(date, subMonths(now, 6))) return { when: '6 months ago', rank: 0.5 };
  if (isSameDay(date, subMonths(now, 1))) return { when: 'A month ago', rank: 0.1 };
  return undefined;
}

/**
 * "On this day": moments and gratitude from this calendar day in earlier
 * years, or exactly 6 or 1 months ago. Furthest back first.
 */
export function onThisDay(
  interactions: Interaction[],
  gratitude: GratitudeEntry[],
  friends: Friend[],
  now: Date,
): Memory[] {
  const byId = new Map(friends.map((f) => [f.id, f]));
  const found: (Memory & { rank: number })[] = [];

  for (const i of interactions) {
    const friend = byId.get(i.friendId);
    const match = friend ? lookBack(parseISO(i.date), now) : undefined;
    if (friend && match) {
      found.push({ kind: 'moment', key: `m-${i.id}`, when: match.when, date: i.date, interaction: i, friend, rank: match.rank });
    }
  }
  for (const g of gratitude) {
    const match = lookBack(parseISO(g.date), now);
    if (match) {
      const linked = g.friendIds.map((id) => byId.get(id)).filter((f): f is Friend => Boolean(f));
      found.push({ kind: 'gratitude', key: `g-${g.id}`, when: match.when, date: g.date, entry: g, friends: linked, rank: match.rank });
    }
  }

  return found
    .sort((a, b) => b.rank - a.rank || (a.date < b.date ? -1 : 1))
    .map(({ rank: _rank, ...memory }) => memory as Memory);
}
