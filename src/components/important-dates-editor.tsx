import Ionicons from '@expo/vector-icons/Ionicons';
import { format } from 'date-fns';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from './button';
import { Chip } from './chip';
import { DatePickerButton } from './date-picker-button';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import type { ImportantDate } from '@/types/models';
import { matchBirthday, toBirthdayString } from '@/utils/dates';
import { newId } from '@/utils/id';

const LABEL_SUGGESTIONS = ['Anniversary', 'Day we met', "Kid's birthday", 'Work anniversary'];

export interface ImportantDatesEditorProps {
  value: ImportantDate[];
  onChange: (next: ImportantDate[]) => void;
}

interface Draft {
  id?: string;
  label: string;
  date: Date;
  yearly: boolean;
}

function toDate(item: ImportantDate): Date {
  const p = matchBirthday(item.date);
  return p && p.year !== undefined ? new Date(p.year, p.month - 1, p.day) : new Date();
}

/** Add, edit and remove a friend's important dates (anniversaries, one-off events…). */
export function ImportantDatesEditor({ value, onChange }: ImportantDatesEditorProps) {
  const { colors, radius, spacing } = useTheme();
  const [draft, setDraft] = useState<Draft | null>(null);

  const startNew = () => setDraft({ label: '', date: new Date(), yearly: true });
  const startEdit = (item: ImportantDate) =>
    setDraft({ id: item.id, label: item.label, date: toDate(item), yearly: item.yearly });

  const label = draft?.label.trim() ?? '';

  const saveDraft = () => {
    if (!draft || !label) return;
    const item: ImportantDate = {
      id: draft.id ?? newId(),
      label,
      date: toBirthdayString(draft.date, true),
      yearly: draft.yearly,
    };
    onChange(draft.id ? value.map((d) => (d.id === draft.id ? item : d)) : [...value, item]);
    setDraft(null);
  };

  const remove = (id: string) => {
    onChange(value.filter((d) => d.id !== id));
    if (draft?.id === id) setDraft(null);
  };

  return (
    <View style={{ marginBottom: spacing.md }}>
      <ThemedText variant="smallStrong" color="textSecondary" style={{ marginBottom: spacing.xs }}>
        Important dates
      </ThemedText>

      {value.map((item) => (
        <View
          key={item.id}
          style={[
            styles.row,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.sm,
              paddingVertical: spacing.sm,
              paddingLeft: spacing.md,
              marginBottom: spacing.xs,
            },
          ]}
        >
          <Pressable
            onPress={() => startEdit(item)}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${item.label}`}
            style={styles.rowMain}
          >
            <Ionicons name="star-outline" size={16} color={colors.secondary} />
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <ThemedText variant="bodyStrong">{item.label}</ThemedText>
              <ThemedText variant="small" color="textSecondary">
                {format(toDate(item), 'd MMM yyyy')} · {item.yearly ? 'Every year' : 'One time'}
              </ThemedText>
            </View>
          </Pressable>
          <Pressable
            onPress={() => remove(item.id)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.label}`}
            style={{ paddingHorizontal: spacing.md }}
          >
            <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      ))}

      {draft ? (
        <View
          style={[
            styles.form,
            {
              borderColor: colors.border,
              borderRadius: radius.sm,
              padding: spacing.md,
              marginTop: spacing.xs,
            },
          ]}
        >
          <TextField
            label="What's the occasion?"
            value={draft.label}
            onChangeText={(t) => setDraft({ ...draft, label: t })}
            placeholder="e.g. Wedding anniversary"
          />
          <View style={[styles.chips, { gap: spacing.xs, marginTop: -spacing.xs, marginBottom: spacing.md }]}>
            {LABEL_SUGGESTIONS.map((s) => (
              <Chip
                key={s}
                label={s}
                selected={draft.label === s}
                onPress={() => setDraft({ ...draft, label: s })}
              />
            ))}
          </View>

          <DatePickerButton
            value={draft.date}
            mode="date"
            onChange={(d) => setDraft({ ...draft, date: d })}
            accessibilityLabel={`Date: ${format(draft.date, 'd MMM yyyy')}. Change`}
            style={[
              styles.dateButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm + 2,
              },
            ]}
          >
            <Ionicons name="calendar-outline" size={18} color={colors.primary} />
            <ThemedText variant="body" style={{ marginLeft: spacing.sm }}>
              {format(draft.date, 'EEEE, d MMM yyyy')}
            </ThemedText>
          </DatePickerButton>

          <View style={[styles.chips, { gap: spacing.xs, marginTop: spacing.sm }]}>
            <Chip
              label="Every year"
              icon="repeat"
              selected={draft.yearly}
              onPress={() => setDraft({ ...draft, yearly: true })}
            />
            <Chip
              label="One time"
              selected={!draft.yearly}
              onPress={() => setDraft({ ...draft, yearly: false })}
            />
          </View>

          <View style={[styles.actions, { gap: spacing.sm, marginTop: spacing.md }]}>
            <Button label="Cancel" variant="ghost" onPress={() => setDraft(null)} />
            <Button
              label={draft.id ? 'Update date' : 'Add date'}
              variant="primary"
              disabled={!label}
              onPress={saveDraft}
            />
          </View>
        </View>
      ) : (
        <Chip label="Add a date" icon="add" onPress={startNew} style={{ alignSelf: 'flex-start' }} />
      )}

      {!draft && value.length === 0 ? (
        <ThemedText variant="small" color="textSecondary" style={{ marginTop: spacing.xs }}>
          Anniversaries, their kids&apos; birthdays, a big day coming up… Keepsake will remind you.
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  form: {
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
