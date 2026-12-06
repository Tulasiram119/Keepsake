import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  addDays,
  addMinutes,
  format,
  parseISO,
  subDays,
} from 'date-fns';

import type { AppState } from '@/store/types';
import type { Friend } from '@/types/models';
import {
  birthdayInYear,
  birthdayMonthDay,
  daysSince,
  matchBirthday,
  nextOccurrence,
  yearsLabel,
} from '@/utils/dates';
import { firstName, indexLastInteractions, isSnoozed } from '@/utils/derived';
import { INTERACTION_META } from '@/utils/interaction-meta';
import { planOccurrences } from '@/utils/plans';

/** Android channels, one per kind of reminder, so each can be muted separately in system settings. */
export const CHANNELS = {
  birthdays: {
    id: 'birthdays',
    name: 'Birthdays & important dates',
    description: 'Heads-ups and on-the-day reminders for birthdays, anniversaries and other dates',
  },
  plans: { id: 'plans', name: 'Planned catch-ups', description: 'Reminders before calls and meetups you planned' },
  nudges: { id: 'nudges', name: 'Stay-in-touch nudges', description: 'When it is time to reach out to someone' },
  gratitude: { id: 'gratitude', name: 'Daily gratitude', description: 'Your evening gratitude prompt' },
} as const;

type ChannelId = keyof typeof CHANNELS;

/** The single channel used before reminders were split by kind. */
const LEGACY_CHANNEL_ID = 'keepsake-reminders';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (Platform.OS === 'android') {
    void Notifications.deleteNotificationChannelAsync(LEGACY_CHANNEL_ID).catch(() => {});
    for (const channel of Object.values(CHANNELS)) {
      void Notifications.setNotificationChannelAsync(channel.id, {
        name: channel.name,
        description: channel.description,
        importance:
          channel.id === 'gratitude'
            ? Notifications.AndroidImportance.DEFAULT
            : Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#D2573F',
      });
    }
  }
}

export async function getNotificationPermissionStatusAsync(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function requestNotificationPermissionsAsync(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export function parseTime(
  timeStr: string | undefined,
  defaultHour = 10,
  defaultMinute = 0,
): { hour: number; minute: number } {
  if (!timeStr) return { hour: defaultHour, minute: defaultMinute };
  const parts = timeStr.split(':');
  const hour = parseInt(parts[0], 10);
  const minute = parseInt(parts[1], 10);
  return {
    hour: Number.isFinite(hour) && hour >= 0 && hour <= 23 ? hour : defaultHour,
    minute: Number.isFinite(minute) && minute >= 0 && minute <= 59 ? minute : defaultMinute,
  };
}

/** `day` at the given time of day. */
function atTime(day: Date, time: { hour: number; minute: number }): Date {
  const d = new Date(day);
  d.setHours(time.hour, time.minute, 0, 0);
  return d;
}

export function getNextBirthdayDate(
  birthday: string | undefined,
  now: Date,
  hour = 9,
  minute = 0,
): Date | undefined {
  if (!birthday) return undefined;
  const md = birthdayMonthDay(birthday);
  if (!md) return undefined;

  const at = (year: number) => atTime(birthdayInYear(md.month, md.day, year), { hour, minute });

  let candidate = at(now.getFullYear());
  if (candidate <= now) {
    candidate = at(now.getFullYear() + 1);
  }

  return candidate;
}

/** One reminder to schedule. `url` is the in-app route opened when it is tapped. */
export interface PlannedNotification {
  kind: 'birthday' | 'date' | 'plan' | 'nudge';
  channel: ChannelId;
  date: Date;
  title: string;
  body: string;
  url: string;
  friendId: string;
}

const friendUrl = (f: Friend) => `/friend/${f.id}`;

function birthdayReminders(
  friend: Friend,
  now: Date,
  headsUpDays: number,
  time: { hour: number; minute: number },
): PlannedNotification[] {
  const md = friend.birthday ? birthdayMonthDay(friend.birthday) : undefined;
  if (!md) return [];
  const birthYear = matchBirthday(friend.birthday!)?.year;
  const name = firstName(friend.name);
  const out: PlannedNotification[] = [];

  // This year's and next year's birthday, so a heads-up for an early-January
  // birthday still gets scheduled in late December.
  for (const year of [now.getFullYear(), now.getFullYear() + 1]) {
    const day = birthdayInYear(md.month, md.day, year);
    const age = birthYear !== undefined ? year - birthYear : undefined;
    const base = { kind: 'birthday' as const, channel: 'birthdays' as const, url: friendUrl(friend), friendId: friend.id };

    out.push({
      ...base,
      date: atTime(day, time),
      title: `🎂 It's ${name}'s birthday!`,
      body:
        age !== undefined && age > 0
          ? `${name} turns ${age} today. Send a wish or give them a call.`
          : `Send ${name} a birthday wish today.`,
    });
    if (headsUpDays >= 1) {
      out.push({
        ...base,
        date: atTime(subDays(day, 1), time),
        title: `${name}'s birthday is tomorrow`,
        body: 'A little heads-up so you are ready with a wish.',
      });
    }
    if (headsUpDays >= 7) {
      out.push({
        ...base,
        date: atTime(subDays(day, 7), time),
        title: `${name}'s birthday is in a week`,
        body: `${format(day, 'EEEE, d MMM')}. Time to think about a card, gift or plan.`,
      });
    }
  }
  return out;
}

function importantDateReminders(
  friend: Friend,
  now: Date,
  headsUpDays: number,
  time: { hour: number; minute: number },
): PlannedNotification[] {
  const name = firstName(friend.name);
  const out: PlannedNotification[] = [];
  for (const item of friend.importantDates ?? []) {
    const first = nextOccurrence(item.date, item.yearly, now);
    if (!first) continue;
    // Yearly dates: this and the following occurrence, so heads-ups across a year boundary still land.
    const occurrences = [first];
    if (item.yearly) {
      const following = nextOccurrence(item.date, true, addDays(first.date, 1));
      if (following) occurrences.push(following);
    }
    for (const occ of occurrences) {
      const years = item.yearly ? yearsLabel(occ.years) : undefined;
      const base = { kind: 'date' as const, channel: 'birthdays' as const, url: friendUrl(friend), friendId: friend.id };
      out.push({
        ...base,
        date: atTime(occ.date, time),
        title: `⭐ Today: ${name}'s ${item.label.toLowerCase()}`,
        body: years
          ? `${years} today. A lovely moment to reach out.`
          : `A lovely moment to reach out to ${name}.`,
      });
      if (headsUpDays >= 1) {
        out.push({
          ...base,
          date: atTime(subDays(occ.date, 1), time),
          title: `Tomorrow: ${name}'s ${item.label.toLowerCase()}`,
          body: years ? `${years} tomorrow. A little heads-up.` : 'A little heads-up so you are ready.',
        });
      }
      if (headsUpDays >= 7) {
        out.push({
          ...base,
          date: atTime(subDays(occ.date, 7), time),
          title: `In a week: ${name}'s ${item.label.toLowerCase()}`,
          body: `${format(occ.date, 'EEEE, d MMM')}. Time to plan something thoughtful.`,
        });
      }
    }
  }
  return out;
}

/** How many upcoming occurrences of a recurring plan get reminders between app opens. */
const RECURRING_PLAN_OCCURRENCES = 4;

function planReminders(
  friend: Friend,
  leadMinutes: number,
  time: { hour: number; minute: number },
): PlannedNotification[] {
  const plan = friend.nextPlanned;
  if (!plan?.at) return [];
  if (Number.isNaN(parseISO(plan.at).getTime())) return [];

  const name = firstName(friend.name);
  const what = INTERACTION_META[plan.type]?.plan ?? 'Catch up';
  const base = { kind: 'plan' as const, channel: 'plans' as const, url: friendUrl(friend), friendId: friend.id };
  const leadLabel =
    leadMinutes === 0
      ? undefined
      : leadMinutes < 60
        ? `${leadMinutes} minutes`
        : `${leadMinutes / 60} ${leadMinutes === 60 ? 'hour' : 'hours'}`;
  const out: PlannedNotification[] = [];

  for (const at of planOccurrences(plan, RECURRING_PLAN_OCCURRENCES)) {
    const clock = format(at, 'h:mm a');
    const leadAt = addMinutes(at, -leadMinutes);

    // Morning-of overview, when it comes meaningfully before the lead reminder.
    const morning = atTime(at, time);
    if (morning < addMinutes(leadAt, -60)) {
      out.push({
        ...base,
        date: morning,
        title: `Today: ${what} with ${name}`,
        body: `Planned for ${clock}. Tap to look over your notes first.`,
      });
    }

    out.push({
      ...base,
      date: leadAt,
      title: leadLabel ? `${what} with ${name} at ${clock}` : `Time to ${what.toLowerCase()} ${name}`,
      body: leadLabel ? `Coming up in ${leadLabel}.` : `Your planned ${what.toLowerCase()} is now.`,
    });
  }
  return out;
}

function nudgeReminder(
  friend: Friend,
  lastDate: string | undefined,
  now: Date,
  time: { hour: number; minute: number },
): PlannedNotification | undefined {
  if (!friend.repeatEveryDays || friend.repeatEveryDays <= 0) return undefined;
  // A catch-up is already planned, so a "reach out" nudge would be noise.
  if (friend.nextPlanned?.at && parseISO(friend.nextPlanned.at) > now) return undefined;

  const due = isSnoozed(friend, now)
    ? parseISO(friend.snoozedUntil!)
    : addDays(parseISO(lastDate ?? friend.createdAt), friend.repeatEveryDays);
  const date = atTime(due, time);

  const name = firstName(friend.name);
  const gap = lastDate ? daysSince(lastDate, date) : undefined;
  return {
    kind: 'nudge',
    channel: 'nudges',
    date,
    title: `Catch up with ${name}?`,
    body:
      gap !== undefined
        ? `It's been ${gap} days since you last connected. A quick message could make their day.`
        : `You haven't logged a moment with ${name} yet. Why not reach out?`,
    url: friendUrl(friend),
    friendId: friend.id,
  };
}

/** Pending local notifications are capped by the OS (64 on iOS); keep a margin and the daily prompt. */
export const MAX_SCHEDULED = 60;

/**
 * Every future dated reminder for `state`, soonest first and capped at
 * MAX_SCHEDULED, so a long friend list can't crowd out the next birthday or plan.
 */
export function planNotifications(state: AppState, now: Date): PlannedNotification[] {
  const { friends, interactions, settings } = state;
  const time = parseTime(settings.reminderTime, 10, 0);
  const lastBy = indexLastInteractions(interactions);
  const all: PlannedNotification[] = [];

  for (const friend of friends) {
    if (friend.archived) continue;
    if (settings.birthdayRemindersEnabled) {
      all.push(...birthdayReminders(friend, now, settings.birthdayHeadsUpDays ?? 1, time));
      all.push(...importantDateReminders(friend, now, settings.birthdayHeadsUpDays ?? 1, time));
    }
    all.push(...planReminders(friend, settings.planReminderMinutes ?? 60, time));
    const nudge = nudgeReminder(friend, lastBy.get(friend.id)?.date, now, time);
    if (nudge) all.push(nudge);
  }

  return all
    .filter((n) => !Number.isNaN(n.date.getTime()) && n.date > now)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, MAX_SCHEDULED);
}

let syncQueue: Promise<void> = Promise.resolve();

/**
 * Cancels and reschedules every reminder from `state`. Calls run one at a
 * time in call order: overlapping runs would interleave cancel-all with
 * scheduling and leave duplicate or stale reminders behind.
 */
export function syncAllNotifications(state: AppState, now: Date = new Date()): Promise<void> {
  const run = syncQueue.then(() => syncAllNotificationsNow(state, now));
  syncQueue = run.catch(() => {});
  return run;
}

async function syncAllNotificationsNow(state: AppState, now: Date): Promise<void> {
  if (Platform.OS === 'web') return;

  const hasPermission = await getNotificationPermissionStatusAsync();
  if (!hasPermission) return;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    return;
  }

  for (const n of planNotifications(state, now)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: n.title,
        body: n.body,
        data: { url: n.url, friendId: n.friendId, type: n.kind },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: n.date,
        channelId: CHANNELS[n.channel].id,
      },
    });
  }

  const { settings } = state;
  if (settings.dailyPromptEnabled) {
    const promptTime = parseTime(settings.dailyPromptTime, 20, 0);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'A moment of gratitude 🌿',
        body: "What is one thing you're thankful for today?",
        data: { url: '/add-gratitude', type: 'daily-gratitude' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: promptTime.hour,
        minute: promptTime.minute,
        channelId: CHANNELS.gratitude.id,
      },
    });
  }
}

