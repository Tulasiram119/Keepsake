import type { Settings } from '@/types/models';

import type { PersistedState } from './types';

export const DEFAULT_SETTINGS: Settings = {
  dailyPromptEnabled: false,
  dailyPromptTime: '20:00',
  birthdayRemindersEnabled: true,
  birthdayHeadsUpDays: 1,
  planReminderMinutes: 60,
  reminderTime: '10:00',
  theme: 'system',
  lastBackupAt: undefined,
};

export const EMPTY_DATA: PersistedState = {
  friends: [],
  interactions: [],
  gratitude: [],
  settings: DEFAULT_SETTINGS,
};
