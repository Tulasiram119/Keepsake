import Ionicons from '@expo/vector-icons/Ionicons';
import { format, parseISO } from 'date-fns';
import { StyleSheet, View } from 'react-native';

import { Card } from './card';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import type { Friend } from '@/types/models';
import { yearsLabel } from '@/utils/dates';
import { firstName, upcomingImportantDates } from '@/utils/derived';

export interface ImportantDatesCardProps {
  friend: Friend;
  now: Date;
  onPress: () => void;
}

/** A friend's important dates on their profile: upcoming first with countdowns, then past one-offs. */
export function ImportantDatesCard({ friend, now, onPress }: ImportantDatesCardProps) {
  const { colors, spacing } = useTheme();
  const all = friend.importantDates ?? [];
  const upcoming = upcomingImportantDates(friend, now);
  const upcomingIds = new Set(upcoming.map((u) => u.item.id));
  const past = all.filter((d) => !upcomingIds.has(d.id));

  if (all.length === 0) {
    return (
      <Card
        tone="surfaceAlt"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Add an important date"
        style={{ marginBottom: spacing.md }}
      >
        <ThemedText variant="body" color="textSecondary">
          Add anniversaries or big days to remember for {firstName(friend.name)}.
        </ThemedText>
      </Card>
    );
  }

  return (
    <Card
      tone="surface"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Edit important dates"
      style={{ marginBottom: spacing.md }}
    >
      {upcoming.map(({ item, occurrence }, i) => {
        const when =
          occurrence.daysAway === 0
            ? 'Today'
            : occurrence.daysAway === 1
              ? 'Tomorrow'
              : `In ${occurrence.daysAway} days`;
        const years = item.yearly ? yearsLabel(occurrence.years) : undefined;
        return (
          <View
            key={item.id}
            style={[
              styles.row,
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
              { paddingVertical: spacing.sm },
            ]}
          >
            <Ionicons
              name={item.yearly ? 'star' : 'flag'}
              size={16}
              color={occurrence.daysAway <= 7 ? colors.secondary : colors.textSecondary}
            />
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <ThemedText variant="bodyStrong">{item.label}</ThemedText>
              <ThemedText variant="small" color="textSecondary">
                {[format(occurrence.date, 'EEE, d MMM'), years].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
            <ThemedText
              variant="smallStrong"
              color={occurrence.daysAway <= 7 ? 'secondary' : 'textSecondary'}
            >
              {when}
            </ThemedText>
          </View>
        );
      })}
      {past.map((item) => (
        <View
          key={item.id}
          style={[
            styles.row,
            { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingVertical: spacing.sm },
          ]}
        >
          <Ionicons name="flag-outline" size={16} color={colors.textSecondary} />
          <View style={{ flex: 1, marginLeft: spacing.sm }}>
            <ThemedText variant="bodyStrong" color="textSecondary">
              {item.label}
            </ThemedText>
            <ThemedText variant="small" color="textSecondary">
              {format(parseISO(item.date), 'd MMM yyyy')}
            </ThemedText>
          </View>
          <ThemedText variant="smallStrong" color="textSecondary">
            Passed
          </ThemedText>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
