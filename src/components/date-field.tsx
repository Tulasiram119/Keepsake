import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { format, parseISO, startOfDay } from 'date-fns';

import { Chip } from './chip';
import { DatePickerButton } from './date-picker-button';
import { IconButton } from './icon-button';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import type { ISODate } from '@/types/models';
import {
  atDayOffset,
  daysSince,
  formatDay,
  setHour,
  shiftDays,
} from '@/utils/dates';

export interface DateFieldProps {
  label: string;
  value: ISODate;
  onChange: (v: ISODate) => void;
  mode: 'past' | 'future';
  withTime?: boolean;
}

export function DateField({
  label,
  value,
  onChange,
  mode,
  withTime = false,
}: DateFieldProps) {
  const { colors, radius, spacing } = useTheme();
  const now = new Date();

  const isPrevDisabled = mode === 'future' && daysSince(shiftDays(value, -1), now) > 0;

  const handlePrevDay = () => {
    if (isPrevDisabled) return; // Can't plan for a day that has passed
    onChange(shiftDays(value, -1));
  };

  const handleNextDay = () => {
    const next = shiftDays(value, 1);
    if (mode === 'past' && daysSince(next, now) < 0) {
      return; // Can't go into the future in past mode
    }
    onChange(next);
  };

  const isNextDisabled = mode === 'past' && daysSince(shiftDays(value, 1), now) < 0;

  const valueDate = parseISO(value);
  const currentHour = valueDate.getHours();

  /** Picked a calendar day: keep the current time of day, never later than now in past mode. */
  const handlePickDate = (picked: Date) => {
    const next = new Date(valueDate);
    next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
    onChange((mode === 'past' && next > now ? now : next).toISOString());
  };

  /** Picked a time: keep the current day. */
  const handlePickTime = (picked: Date) => {
    const next = new Date(valueDate);
    next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
    onChange((mode === 'past' && next > now ? now : next).toISOString());
  };

  return (
    <View style={[styles.container, { marginBottom: spacing.md }]}>
      <ThemedText
        variant="smallStrong"
        color="textSecondary"
        style={{ marginBottom: spacing.xs }}
      >
        {label}
      </ThemedText>

      {/* Date Stepper Display */}
      <View
        style={[
          styles.stepperRow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.sm,
            padding: spacing.xs,
          },
        ]}
      >
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Previous day"
          onPress={handlePrevDay}
          disabled={isPrevDisabled}
          size={18}
          tone="neutral"
        />
        <View style={styles.pickers}>
          <DatePickerButton
            value={valueDate}
            mode="date"
            onChange={handlePickDate}
            minimumDate={mode === 'future' ? startOfDay(now) : undefined}
            maximumDate={mode === 'past' ? now : undefined}
            accessibilityLabel={`${label}: ${formatDay(value, now)}. Choose a date`}
            style={[styles.pickerPill, { borderRadius: radius.pill, paddingHorizontal: spacing.sm }]}
          >
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            <ThemedText variant="bodyStrong" style={{ marginLeft: spacing.xs }}>
              {formatDay(value, now)}
            </ThemedText>
          </DatePickerButton>
          {withTime ? (
            <DatePickerButton
              value={valueDate}
              mode="time"
              onChange={handlePickTime}
              accessibilityLabel={`Time: ${format(valueDate, 'h:mm a')}. Choose a time`}
              style={[styles.pickerPill, { borderRadius: radius.pill, paddingHorizontal: spacing.sm }]}
            >
              <Ionicons name="time-outline" size={16} color={colors.primary} />
              <ThemedText variant="bodyStrong" style={{ marginLeft: spacing.xs }}>
                {format(valueDate, 'h:mm a')}
              </ThemedText>
            </DatePickerButton>
          ) : null}
        </View>
        <IconButton
          icon="chevron-forward"
          accessibilityLabel="Next day"
          onPress={handleNextDay}
          disabled={isNextDisabled}
          size={18}
          tone="neutral"
        />
      </View>

      {/* Quick Chips */}
      <View style={[styles.chipsRow, { marginTop: spacing.sm, gap: spacing.xs }]}>
        {mode === 'past' ? (
          <>
            <Chip
              label="Today"
              selected={daysSince(value, now) === 0}
              onPress={() => onChange(atDayOffset(now, 0, withTime ? currentHour : undefined))}
            />
            <Chip
              label="Yesterday"
              selected={daysSince(value, now) === 1}
              onPress={() => onChange(atDayOffset(now, -1, withTime ? currentHour : undefined))}
            />
            <Chip
              label="2 days ago"
              selected={daysSince(value, now) === 2}
              onPress={() => onChange(atDayOffset(now, -2, withTime ? currentHour : undefined))}
            />
          </>
        ) : (
          <>
            <Chip
              label="Tomorrow"
              selected={daysSince(value, now) === -1}
              onPress={() => onChange(atDayOffset(now, 1, withTime ? currentHour : undefined))}
            />
            <Chip
              label="In 3 days"
              selected={daysSince(value, now) === -3}
              onPress={() => onChange(atDayOffset(now, 3, withTime ? currentHour : undefined))}
            />
            <Chip
              label="Next week"
              selected={daysSince(value, now) === -7}
              onPress={() => onChange(atDayOffset(now, 7, withTime ? currentHour : undefined))}
            />
          </>
        )}
      </View>

      {/* Hour Row when withTime is true */}
      {withTime ? (
        <View style={[styles.chipsRow, { marginTop: spacing.sm, gap: spacing.xs }]}>
          <Chip
            label="Morning 9am"
            selected={currentHour === 9}
            onPress={() => onChange(setHour(value, 9))}
          />
          <Chip
            label="Noon 12pm"
            selected={currentHour === 12}
            onPress={() => onChange(setHour(value, 12))}
          />
          <Chip
            label="Evening 6pm"
            selected={currentHour === 18}
            onPress={() => onChange(setHour(value, 18))}
          />
          <Chip
            label="Night 8pm"
            selected={currentHour === 20}
            onPress={() => onChange(setHour(value, 20))}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  pickers: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  pickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
});
