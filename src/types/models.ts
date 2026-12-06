export type ID = string;
export type ISODate = string;

export type InteractionType = 'met' | 'called' | 'texted' | 'video';

export type PlanRepeat = 'weekly' | 'biweekly' | 'monthly';

export interface PlannedContact {
  at: ISODate;
  type: InteractionType;
  /** Recurring plans move to their next occurrence instead of ending. */
  repeat?: PlanRepeat;
  notificationId?: string;
}

/** A date worth remembering about a friend, besides their birthday. */
export interface ImportantDate {
  id: ID;
  label: string; // e.g. "Wedding anniversary"
  date: string; // "YYYY-MM-DD"
  yearly: boolean; // true: comes round every year; false: a one-off event
}

export interface Friend {
  id: ID;
  name: string;
  photoUri?: string;
  phone?: string;
  birthday?: string; // "MM-DD" or "YYYY-MM-DD"
  importantDates?: ImportantDate[];
  howWeMet?: string;
  notes?: string;
  group?: string;
  repeatEveryDays?: number;
  nextPlanned?: PlannedContact;
  snoozedUntil?: ISODate;
  createdAt: ISODate;
  updatedAt: ISODate;
  archived?: boolean;
}

export interface Interaction {
  id: ID;
  friendId: ID;
  type: InteractionType;
  date: ISODate;
  note?: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface GratitudeEntry {
  id: ID;
  text: string;
  date: ISODate;
  friendIds: ID[]; // empty = general gratitude
  tag?: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export type ThemePreference = 'warm-light' | 'warm-dark' | 'system';

/** Extra birthday heads-up: none (day only), the day before, or a week before (plus the day before). */
export type BirthdayHeadsUp = 0 | 1 | 7;
/** Minutes before a planned contact to send a reminder; 0 = at the planned time. */
export type PlanReminderLead = 0 | 30 | 60 | 120;

export interface Settings {
  dailyPromptEnabled: boolean;
  dailyPromptTime: string;
  birthdayRemindersEnabled: boolean;
  birthdayHeadsUpDays: BirthdayHeadsUp;
  planReminderMinutes: PlanReminderLead;
  reminderTime: string;
  theme: ThemePreference;
  lastBackupAt?: ISODate;
}

export type FriendInput = Omit<Friend, 'id' | 'createdAt' | 'updatedAt'>;
export type InteractionInput = Pick<Interaction, 'friendId' | 'type' | 'date' | 'note'>;
export type GratitudeInput = Pick<GratitudeEntry, 'text' | 'date' | 'friendIds' | 'tag'>;
