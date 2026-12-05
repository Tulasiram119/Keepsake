import { StyleSheet, View } from 'react-native';

import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import type { ContactStatus } from '@/utils/derived';
import { relativeDays } from '@/utils/dates';

export interface StatusPillProps {
  status: ContactStatus;
  daysUntilDue?: number;
  /** Shorter labels for tight rows. */
  compact?: boolean;
}

export function StatusPill({ status, daysUntilDue, compact = false }: StatusPillProps) {
  const { colors, radius, spacing } = useTheme();

  if (status === 'none') return null;

  let bg = colors.surface;
  let textColor: keyof typeof colors = 'textSecondary';
  let label = '';

  if (status === 'overdue') {
    bg = colors.warningSoft;
    textColor = 'warning';
    label = compact
      ? `${Math.abs(daysUntilDue ?? 0)}d overdue`
      : "It's been a while";
  } else if (status === 'soon') {
    bg = colors.secondarySoft;
    textColor = 'text';
    const d = daysUntilDue ?? 0;
    label =
      d === 0
        ? 'Due today'
        : d === 1
          ? compact
            ? 'Tomorrow'
            : 'Due tomorrow'
          : compact
            ? `In ${d}d`
            : `Due in ${d} days`;
  } else if (status === 'snoozed') {
    bg = colors.surfaceAlt;
    textColor = 'textSecondary';
    const d = daysUntilDue ?? 0;
    label = d > 0 ? `Snoozed · ${d}d` : 'Snoozed';
  } else if (status === 'ok') {
    bg = colors.successSoft;
    textColor = 'success';
    label = 'On track';
  }

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: bg,
          borderRadius: radius.pill,
          paddingVertical: spacing.xs,
          paddingHorizontal: spacing.md,
        },
      ]}
    >
      <ThemedText variant="smallStrong" color={textColor}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
