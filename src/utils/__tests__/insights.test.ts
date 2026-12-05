import type { Friend, Interaction } from '@/types/models';
import { buildDashboard } from '@/utils/derived';
import {
  cadenceProgress,
  friendStats,
  sortFriends,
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
