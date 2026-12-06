import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from './chip';
import { DatePickerButton } from './date-picker-button';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import { birthdayInYear, formatBirthday, matchBirthday, toBirthdayString } from '@/utils/dates';

export interface BirthdayFieldProps {
  /** "MM-DD", "YYYY-MM-DD", or "" when not set. */
  value: string;
  onChange: (v: string) => void;
}

/** Leap year, so a yearless Feb 29 still has a real date to show in the picker. */
const PLACEHOLDER_YEAR = 2000;

export function BirthdayField({ value, onChange }: BirthdayFieldProps) {
  const { colors, radius, spacing } = useTheme();
  const parsed = value ? matchBirthday(value) : undefined;
  const [yearUnknown, setYearUnknown] = useState(Boolean(parsed && parsed.year === undefined));

  const pickerValue = parsed
    ? birthdayInYear(parsed.month, parsed.day, parsed.year ?? PLACEHOLDER_YEAR)
    : new Date(PLACEHOLDER_YEAR, 0, 1);

  const handlePick = (date: Date) => onChange(toBirthdayString(date, !yearUnknown));

  const toggleYearUnknown = () => {
    const next = !yearUnknown;
    setYearUnknown(next);
    // Dropping the year is lossless; adding one waits for the user to pick it.
    if (next && parsed?.year !== undefined) onChange(toBirthdayString(pickerValue, false));
  };

  const needsYear = !yearUnknown && parsed !== undefined && parsed.year === undefined;

  return (
    <View style={{ marginBottom: spacing.md }}>
      <ThemedText variant="smallStrong" color="textSecondary" style={{ marginBottom: spacing.xs }}>
        Birthday
      </ThemedText>
      <DatePickerButton
        value={pickerValue}
        mode="date"
        maximumDate={new Date()}
        onChange={handlePick}
        accessibilityLabel={parsed ? `Birthday: ${formatBirthday(value)}. Change` : 'Add birthday'}
        style={[
          styles.field,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm + 2,
          },
        ]}
      >
        <Ionicons name="gift-outline" size={18} color={colors.primary} />
        <ThemedText
          variant="body"
          color={parsed ? 'text' : 'textSecondary'}
          style={{ flex: 1, marginLeft: spacing.sm }}
        >
          {parsed ? formatBirthday(value) : 'Choose a date'}
        </ThemedText>
        <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
      </DatePickerButton>

      <View style={[styles.row, { gap: spacing.xs, marginTop: spacing.sm }]}>
        <Chip label="Year unknown" selected={yearUnknown} onPress={toggleYearUnknown} />
        {parsed ? <Chip label="Clear" icon="close" onPress={() => onChange('')} /> : null}
      </View>
      <ThemedText variant="small" color="textSecondary" style={{ marginTop: spacing.xs }}>
        {needsYear
          ? 'Tap the date to choose the year.'
          : 'Optional. Used for reminder countdowns.'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
});
