import type { Friend, Interaction } from '@/types/models';
import { buildDashboard } from '@/utils/derived';
import {
  cadenceProgress,
  friendStats,
  onThisDay,
  sortFriends,
  suggestReachOuts,
  upcomingAgenda,
} from '@/utils/insights';

const now = new Date(2026, 9, 7, 10, 0);
const daysAgo = (n: number) => new Date(2026, 9, 7 - n, 12, 0).toISOString();

const friend = (id: string, extra: Partial<Friend> = {}): Friend => ({
  id,
  name: `Friend ${id}`,
  createdAt: daysAgo(100),
  updatedAt: daysAgo(100),
  ...extra,
});
const interaction = (
  id: string,
  friendId: string,
  ago: number,
  type: Interaction['type'] = 'called',
): Interaction => ({
  id,
  friendId,
  type,
  date: daysAgo(ago),
  createdAt: daysAgo(ago),
  updatedAt: daysAgo(ago),
});

describe('cadenceProgress', () => {
  it('is undefined without a rhythm', () => {
    expect(cadenceProgress(friend('a'), undefined, now)).toBeUndefined();
  });

  it('measures elapsed days against the rhythm', () => {
    const f = friend('a', { repeatEveryDays: 10 });
    expect(cadenceProgress(f, interaction('i', 'a', 5), now)).toBeCloseTo(0.5);
    expect(cadenceProgress(f, interaction('i', 'a', 15), now)).toBeCloseTo(1.5);
  });

  it('falls back to createdAt when never contacted', () => {
    const f = friend('a', { repeatEveryDays: 50 });
    expect(cadenceProgress(f, undefined, now)).toBeCloseTo(2);
  });
});

describe('friendStats', () => {
  it('handles no moments', () => {
    expect(friendStats([], now)).toEqual({
      total: 0,
      averageGapDays: undefined,
      last30Days: 0,
      favoriteType: undefined,
    });
  });

  it('computes average gap, recent count and favourite type', () => {
    const stats = friendStats(
      [
        interaction('1', 'a', 60, 'met'),
        interaction('2', 'a', 40, 'texted'),
        interaction('3', 'a', 20, 'texted'),
        interaction('4', 'a', 0, 'called'),
      ],
      now,
    );
    expect(stats.total).toBe(4);
    expect(stats.averageGapDays).toBe(20);
    expect(stats.last30Days).toBe(2);
    expect(stats.favoriteType).toBe('texted');
  });
});

describe('upcomingAgenda', () => {
  it('merges plans and birthdays within the window, soonest first', () => {
    const friends = [
      friend('a', { nextPlanned: { at: new Date(2026, 9, 9, 18).toISOString(), type: 'met' } }),
      friend('b', { birthday: '10-08' }),
      friend('c', { birthday: '12-25' }),
      friend('d', { nextPlanned: { at: new Date(2026, 9, 30, 18).toISOString(), type: 'called' } }),
    ];
    const entries = buildDashboard(friends, [], [], now);
    const agenda = upcomingAgenda(entries, now, 7);
    expect(agenda.map((a) => a.key)).toEqual(['bday-b', 'plan-a']);
    expect(agenda[0].daysAway).toBe(1);
    expect(agenda[1].daysAway).toBe(2);
  });
});

describe('sortFriends', () => {
  const friends = [
    friend('a', { name: 'Cara' }),
    friend('b', { name: 'Abe' }),
    friend('c', { name: 'Bo' }),
  ];
  const lastBy = new Map([
    ['a', interaction('1', 'a', 2)],
    ['b', interaction('2', 'b', 30)],
  ]);

  it('sorts by name', () => {
    expect(sortFriends(friends, lastBy, 'name').map((f) => f.name)).toEqual(['Abe', 'Bo', 'Cara']);
  });

  it('puts never-contacted first when sorting longest apart', () => {
    expect(sortFriends(friends, lastBy, 'longest').map((f) => f.name)).toEqual(['Bo', 'Abe', 'Cara']);
  });

  it('puts most recent first and never-contacted last', () => {
    expect(sortFriends(friends, lastBy, 'recent').map((f) => f.name)).toEqual(['Cara', 'Abe', 'Bo']);
  });
});

describe('suggestReachOuts', () => {
  it('ranks overdue first, then birthdays, long gaps and never-contacted', () => {
    const friends = [
      friend('over', { repeatEveryDays: 7 }),
      friend('bday', { birthday: '10-09' }),
      friend('gap'),
      friend('new'),
      friend('fine', { repeatEveryDays: 30 }),
    ];
    const interactions = [
      interaction('1', 'over', 20),
      interaction('2', 'bday', 2),
      interaction('3', 'gap', 60),
      interaction('4', 'fine', 3),
    ];
    const entries = buildDashboard(friends, interactions, [], now);
    const picks = suggestReachOuts(entries, now, 5);
    expect(picks.map((p) => p.entry.friend.id)).toEqual(['over', 'bday', 'gap', 'new']);
    expect(picks[0].reason).toBe('13 days past your 7-day rhythm');
    expect(picks[1].reason).toBe('Birthday in 2 days');
  });

  it('skips snoozed friends and friends with a plan this week', () => {
    const friends = [
      friend('snoozed', { repeatEveryDays: 7, snoozedUntil: new Date(2026, 9, 10).toISOString() }),
      friend('planned', {
        repeatEveryDays: 7,
        nextPlanned: { at: new Date(2026, 9, 9, 18).toISOString(), type: 'met' },
      }),
    ];
    const interactions = [interaction('1', 'snoozed', 20), interaction('2', 'planned', 20)];
    const entries = buildDashboard(friends, interactions, [], now);
    expect(suggestReachOuts(entries, now)).toEqual([]);
  });

  it('respects the limit', () => {
    const friends = ['a', 'b', 'c', 'd'].map((id) => friend(id, { repeatEveryDays: 7 }));
    const entries = buildDashboard(friends, [], [], now);
    expect(suggestReachOuts(entries, now, 2)).toHaveLength(2);
  });
});

describe('important dates', () => {
  const withDates = friend('d', {
    name: 'Priya Sharma',
    importantDates: [
      { id: 'a', label: 'Wedding anniversary', date: '2020-10-09', yearly: true },
      { id: 'b', label: 'Moving day', date: '2026-10-12', yearly: false },
      { id: 'c', label: 'Graduation', date: '2025-06-01', yearly: false },
    ],
  });

  it('puts upcoming dates on the agenda with their year count', () => {
    const items = upcomingAgenda(buildDashboard([withDates], [], [], now), now, 7);
    expect(items.map((i) => (i.kind === 'date' ? [i.label, i.daysAway, i.years] : i.kind))).toEqual([
      ['Wedding anniversary', 2, 6],
      ['Moving day', 5, undefined],
    ]);
  });

  it('suggests reaching out when a date is a few days away', () => {
    const [s] = suggestReachOuts(buildDashboard([withDates], [], [], now), now);
    expect(s.reason).toBe('Wedding anniversary in 2 days');
  });
});

describe('onThisDay', () => {
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 18).toISOString();
  const priya = friend('p', { name: 'Priya Sharma' });
  const moment = (id: string, date: string): Interaction => ({
    id,
    friendId: 'p',
    type: 'met',
    date,
    createdAt: date,
    updatedAt: date,
  });
  // now is 7 Oct 2026

  it('finds this calendar day in earlier years, plus exactly 6 and 1 months ago', () => {
    const memories = onThisDay(
      [
        moment('y1', at(2025, 10, 7)),
        moment('y3', at(2023, 10, 7)),
        moment('m6', at(2026, 4, 7)),
        moment('m1', at(2026, 9, 7)),
        moment('miss', at(2025, 10, 8)),
        moment('today', at(2026, 10, 7)),
      ],
      [],
      [priya],
      now,
    );
    expect(memories.map((m) => [m.key, m.when])).toEqual([
      ['m-y3', '3 years ago today'],
      ['m-y1', 'A year ago today'],
      ['m-m6', '6 months ago'],
      ['m-m1', 'A month ago'],
    ]);
  });

  it('includes gratitude with its linked friends and skips moments of deleted friends', () => {
    const date = at(2025, 10, 7);
    const memories = onThisDay(
      [{ ...moment('gone', date), friendId: 'deleted' }],
      [{ id: 'g', text: 'Long walk together', date, friendIds: ['p'], createdAt: date, updatedAt: date }],
      [priya],
      now,
    );
    expect(memories).toHaveLength(1);
    expect(memories[0].kind === 'gratitude' && memories[0].friends.map((f) => f.id)).toEqual(['p']);
  });
});
