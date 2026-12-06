import { z } from 'zod';
import type { Friend, GratitudeEntry, Interaction, Settings } from '@/types/models';

export const CURRENT_BACKUP_SCHEMA_VERSION = 1;

export const friendBackupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  photoUri: z.string().optional(),
  phone: z.string().optional(),
  birthday: z.string().optional(),
  importantDates: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        date: z.string(),
        yearly: z.boolean(),
      }),
    )
    .optional(),
  howWeMet: z.string().optional(),
  notes: z.string().optional(),
  group: z.string().optional(),
  repeatEveryDays: z.number().int().positive().optional(),
  nextPlanned: z
    .object({
      at: z.string(),
      type: z.enum(['met', 'called', 'texted', 'video']),
      repeat: z.enum(['weekly', 'biweekly', 'monthly']).optional(),
      notificationId: z.string().optional(),
    })
    .optional(),
  snoozedUntil: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  archived: z.boolean().optional(),
});

export const interactionBackupSchema = z.object({
  id: z.string().min(1),
  friendId: z.string().min(1),
  type: z.enum(['met', 'called', 'texted', 'video']),
  date: z.string(),
  note: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const gratitudeBackupSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  date: z.string(),
  friendIds: z.array(z.string()),
  tag: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const backupFileSchema = z.object({
  app: z.literal('friend-gratitude'),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  data: z.object({
    friends: z.array(friendBackupSchema),
    interactions: z.array(interactionBackupSchema),
    gratitude: z.array(gratitudeBackupSchema),
    settings: z.record(z.string(), z.unknown()).optional(),
  }),
});

export type BackupFile = {
  app: 'friend-gratitude';
  schemaVersion: number;
  exportedAt: string;
  data: {
    friends: Friend[];
    interactions: Interaction[];
    gratitude: GratitudeEntry[];
    settings?: Partial<Settings>;
  };
};

export type ValidateBackupResult =
  | { success: true; data: BackupFile }
  | { success: false; error: string };

export function validateAndMigrateBackup(raw: unknown): ValidateBackupResult {
  if (typeof raw !== 'object' || raw === null) {
    return { success: false, error: 'Backup content must be a valid JSON object.' };
  }

  const base = raw as Record<string, unknown>;
  if (base.app !== 'friend-gratitude') {
    return {
      success: false,
      error: 'Unrecognized backup format. File is not a Keepsake backup.',
    };
  }

  const parsed = backupFileSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const field = firstIssue ? firstIssue.path.join('.') : 'unknown field';
    const msg = firstIssue ? firstIssue.message : 'Invalid structure';
    return {
      success: false,
      error: `Invalid backup data at "${field}": ${msg}`,
    };
  }

  return {
    success: true,
    data: parsed.data as unknown as BackupFile,
  };
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const THEMES: readonly Settings['theme'][] = ['warm-light', 'warm-dark', 'system'];

/**
 * Keeps only the known settings keys whose values have the right shape.
 * Backup settings are free-form JSON, so anything else is dropped rather
 * than written into the app's state.
 */
export function sanitizeBackupSettings(raw: unknown): Partial<Settings> {
  if (typeof raw !== 'object' || raw === null) return {};
  const r = raw as Record<string, unknown>;
  const out: Partial<Settings> = {};
  if (typeof r.dailyPromptEnabled === 'boolean') out.dailyPromptEnabled = r.dailyPromptEnabled;
  if (typeof r.birthdayRemindersEnabled === 'boolean') {
    out.birthdayRemindersEnabled = r.birthdayRemindersEnabled;
  }
  if (typeof r.dailyPromptTime === 'string' && TIME_RE.test(r.dailyPromptTime)) {
    out.dailyPromptTime = r.dailyPromptTime;
  }
  if (typeof r.reminderTime === 'string' && TIME_RE.test(r.reminderTime)) {
    out.reminderTime = r.reminderTime;
  }
  if (r.birthdayHeadsUpDays === 0 || r.birthdayHeadsUpDays === 1 || r.birthdayHeadsUpDays === 7) {
    out.birthdayHeadsUpDays = r.birthdayHeadsUpDays;
  }
  if (
    r.planReminderMinutes === 0 ||
    r.planReminderMinutes === 30 ||
    r.planReminderMinutes === 60 ||
    r.planReminderMinutes === 120
  ) {
    out.planReminderMinutes = r.planReminderMinutes;
  }
  if (typeof r.theme === 'string' && (THEMES as string[]).includes(r.theme)) {
    out.theme = r.theme as Settings['theme'];
  }
  return out;
}
