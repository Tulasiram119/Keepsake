import * as Notifications from 'expo-notifications';

import { DEFAULT_SETTINGS } from '@/store/defaults';
import type { AppState } from '@/store/types';
import type { Friend, Interaction, Settings } from '@/types/models';
import {
  getNextBirthdayDate,
  MAX_SCHEDULED,
  planNotifications,
  syncAllNotifications,
} from '../notifications';

describe('getNextBirthdayDate', () => {
  it('calculates the next upcoming birthday for MM-DD format', () => {
    const now = new Date('2026-10-07T10:00:00.000Z');
    // Birthday upcoming this year: Nov 15
    const upcoming = getNextBirthdayDate('11-15', now, 9, 0);
    expect(upcoming?.getFullYear()).toBe(2026);
    expect(upcoming?.getMonth()).toBe(10); // 0-indexed November
    expect(upcoming?.getDate()).toBe(15);
    expect(upcoming?.getHours()).toBe(9);

    // Birthday already passed this year: Jan 10 -> Should be next year
    const passed = getNextBirthdayDate('01-10', now, 9, 0);
    expect(passed?.getFullYear()).toBe(2027);
    expect(passed?.getMonth()).toBe(0); // 0-indexed January
    expect(passed?.getDate()).toBe(10);
  });

  it('calculates the next upcoming birthday for YYYY-MM-DD format', () => {
    const now = new Date('2026-10-07T10:00:00.000Z');
    const bday = getNextBirthdayDate('1995-12-25', now, 9, 0);
    expect(bday?.getFullYear()).toBe(2026);
    expect(bday?.getMonth()).toBe(11);
    expect(bday?.getDate()).toBe(25);
  });
});

const day = (m: number, d: number, h = 0, min = 0) => new Date(2026, m - 1, d, h, min);

function stateWith(friends: Friend[], settings: Partial<Settings> = {}, interactions: Interaction[] = []) {
  return {
    friends,
    interactions,
    gratitude: [],
    settings: { ...DEFAULT_SETTINGS, ...settings },
  } as unknown as AppState;
}

function friend(overrides: Partial<Friend> = {}): Friend {
  const created = day(10, 1).toISOString();
  return { id: 'f1', name: 'Priya Sharma', createdAt: created, updatedAt: created, ...overrides };
}

describe('planNotifications', () => {
  const now = day(10, 5, 12);

  it('gives birthday reminders on the day with age, plus the chosen heads-ups', () => {
    const plan = planNotifications(
      stateWith([friend({ birthday: '1995-10-20' })], { birthdayHeadsUpDays: 7, reminderTime: '10:00' }),
      now,
    ).filter((n) => n.date.getFullYear() === 2026);

    expect(plan.map((n) => n.date)).toEqual([day(10, 13, 10), day(10, 19, 10), day(10, 20, 10)]);
    expect(plan[0].title).toBe("Priya's birthday is in a week");
    expect(plan[1].title).toBe("Priya's birthday is tomorrow");
    expect(plan[2].body).toContain('turns 31');
    expect(plan.every((n) => n.channel === 'birthdays' && n.url === '/friend/f1')).toBe(true);
  });

  it('sends only the on-the-day birthday reminder without heads-ups', () => {
    const plan = planNotifications(
      stateWith([friend({ birthday: '10-20' })], { birthdayHeadsUpDays: 0 }),
      now,
    ).filter((n) => n.date.getFullYear() === 2026);
    expect(plan).toHaveLength(1);
    expect(plan[0].body).toBe('Send Priya a birthday wish today.');
  });

  it('sends a morning overview and a lead reminder before a planned call', () => {
    const plan = planNotifications(
      stateWith(
        [friend({ nextPlanned: { at: day(10, 9, 18).toISOString(), type: 'called' } })],
        { planReminderMinutes: 60, reminderTime: '10:00' },
      ),
      now,
    );
    expect(plan.map((n) => [n.date, n.title])).toEqual([
      [day(10, 9, 10), 'Today: Call with Priya'],
      [day(10, 9, 17), 'Call with Priya at 6:00 PM'],
    ]);
    expect(plan[1].body).toBe('Coming up in 1 hour.');
  });

  it('skips the morning overview when the plan is early in the day', () => {
    const plan = planNotifications(
      stateWith(
        [friend({ nextPlanned: { at: day(10, 9, 10, 30).toISOString(), type: 'met' } })],
        { planReminderMinutes: 0, reminderTime: '10:00' },
      ),
      now,
    );
    expect(plan).toHaveLength(1);
    expect(plan[0].title).toBe('Time to meet up Priya');
  });

  it('skips the stay-in-touch nudge when a catch-up is already planned', () => {
    const plan = planNotifications(
      stateWith([
        friend({ repeatEveryDays: 7, nextPlanned: { at: day(10, 20, 18).toISOString(), type: 'video' } }),
      ]),
      now,
    );
    expect(plan.some((n) => n.kind === 'nudge')).toBe(false);
  });

  it('pins a snoozed nudge to the reminder time instead of the moment it was snoozed', () => {
    const plan = planNotifications(
      stateWith([friend({ repeatEveryDays: 7, snoozedUntil: day(10, 12, 23, 47).toISOString() })], {
        reminderTime: '09:00',
      }),
      now,
    );
    expect(plan).toHaveLength(1);
    expect(plan[0].date).toEqual(day(10, 12, 9));
    expect(plan[0].body).toContain("haven't logged a moment");
  });

  it('mentions how long it has been since the last moment', () => {
    const last: Interaction = {
      id: 'i1',
      friendId: 'f1',
      type: 'called',
      date: day(10, 1, 10).toISOString(),
      createdAt: day(10, 1).toISOString(),
      updatedAt: day(10, 1).toISOString(),
    };
    const plan = planNotifications(stateWith([friend({ repeatEveryDays: 14 })], {}, [last]), now);
    expect(plan[0].date).toEqual(day(10, 15, 10));
    expect(plan[0].body).toContain("It's been 14 days");
  });

  it('keeps the soonest reminders when there are more than the cap, ignoring archived friends', () => {
    const many = Array.from({ length: MAX_SCHEDULED + 10 }, (_, i) =>
      friend({ id: `f${i}`, name: `Friend ${i}`, repeatEveryDays: 10 + i }),
    );
    const archived = friend({ id: 'gone', archived: true, birthday: '10-06' });
    const soonBirthday = friend({ id: 'bday', birthday: '10-07' });
    const plan = planNotifications(
      stateWith([...many, archived, soonBirthday], { birthdayHeadsUpDays: 0 }),
      now,
    );

    expect(plan).toHaveLength(MAX_SCHEDULED);
    expect(plan[0].friendId).toBe('bday');
    expect(plan.some((n) => n.friendId === 'gone')).toBe(false);
    const times = plan.map((n) => n.date.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });
});

describe('syncAllNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('replaces scheduled reminders with the plan plus the daily prompt, on the right channels', async () => {
    const state = stateWith(
      [friend({ birthday: '10-20', nextPlanned: { at: day(10, 9, 18).toISOString(), type: 'called' } })],
      { dailyPromptEnabled: true },
    );
    const now = day(10, 5, 12);
    const expected = planNotifications(state, now);

    await syncAllNotifications(state, now);

    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(expected.length + 1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ data: expect.objectContaining({ url: '/friend/f1' }) }),
        trigger: expect.objectContaining({ type: 'date', channelId: 'plans' }),
      }),
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ data: expect.objectContaining({ url: '/add-gratitude' }) }),
        trigger: expect.objectContaining({ type: 'daily', channelId: 'gratitude' }),
      }),
    );
  });
});

describe('getNextBirthdayDate leap days', () => {
  it('schedules a Feb 29 birthday on Feb 28 in non-leap years', () => {
    const next = getNextBirthdayDate('02-29', new Date(2027, 0, 10), 9, 0);
    expect(next?.getMonth()).toBe(1);
    expect(next?.getDate()).toBe(28);
  });

  it('rejects impossible dates', () => {
    expect(getNextBirthdayDate('02-31', new Date(2027, 0, 10))).toBeUndefined();
  });
});

describe('important date reminders', () => {
  it('reminds on the day and before, like birthdays', () => {
    const plan = planNotifications(
      stateWith(
        [
          friend({
            importantDates: [
              { id: 'a', label: 'Wedding anniversary', date: '2020-10-20', yearly: true },
              { id: 'b', label: 'Moving day', date: '2026-10-09', yearly: false },
            ],
          }),
        ],
        { birthdayHeadsUpDays: 1, reminderTime: '10:00' },
      ),
      day(10, 5, 12),
    ).filter((n) => n.date.getFullYear() === 2026);

    expect(plan.map((n) => [n.date, n.title])).toEqual([
      [day(10, 8, 10), "Tomorrow: Priya's moving day"],
      [day(10, 9, 10), "⭐ Today: Priya's moving day"],
      [day(10, 19, 10), "Tomorrow: Priya's wedding anniversary"],
      [day(10, 20, 10), "⭐ Today: Priya's wedding anniversary"],
    ]);
    expect(plan[3].body).toBe('6 years today. A lovely moment to reach out.');
  });

  it('is turned off with birthday reminders', () => {
    const plan = planNotifications(
      stateWith(
        [friend({ importantDates: [{ id: 'a', label: 'Anniversary', date: '2020-10-20', yearly: true }] })],
        { birthdayRemindersEnabled: false },
      ),
      day(10, 5, 12),
    );
    expect(plan).toHaveLength(0);
  });
});

describe('recurring plan reminders', () => {
  it('schedules reminders for the next few occurrences', () => {
    const plan = planNotifications(
      stateWith(
        [friend({ nextPlanned: { at: day(10, 6, 9).toISOString(), type: 'called', repeat: 'weekly' } })],
        { planReminderMinutes: 30 },
      ),
      day(10, 5, 12),
    );
    expect(plan.map((n) => n.date)).toEqual([
      day(10, 6, 8, 30),
      day(10, 13, 8, 30),
      day(10, 20, 8, 30),
      day(10, 27, 8, 30),
    ]);
  });
});
