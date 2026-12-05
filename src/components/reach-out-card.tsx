import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from './avatar';
import { Card } from './card';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import type { Friend } from '@/types/models';
import type { ReachOutSuggestion } from '@/utils/insights';
import type { IconName } from '@/utils/interaction-meta';

export interface ReachOutCardProps {
  suggestions: ReachOutSuggestion[];
  onOpen: (friend: Friend) => void;
  /** Main quick action: call/text when there's a phone number, otherwise plan. */
  onAction: (friend: Friend) => void;
}

function actionIcon(friend: Friend): IconName {
  return friend.phone ? 'chatbubble' : 'calendar';
}

/** "Reach out today": a short, prioritised list of who to contact. */
export function ReachOutCard({ suggestions, onOpen, onAction }: ReachOutCardProps) {
  const { colors, radius, spacing } = useTheme();
  if (suggestions.length === 0) return null;

  return (
    <Card style={{ marginBottom: spacing.sm, paddingVertical: spacing.md }}>
      <View style={[styles.titleRow, { marginBottom: spacing.xs }]}>
        <Ionicons name="sparkles" size={16} color={colors.secondary} />
        <ThemedText variant="smallStrong" color="textSecondary" style={{ marginLeft: 6 }}>
          REACH OUT TODAY
        </ThemedText>
      </View>

      {suggestions.map(({ entry, reason }, idx) => (
        <View
          key={entry.friend.id}
          style={[
            styles.row,
            {
              paddingVertical: spacing.sm,
              borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
              borderTopColor: colors.border,
            },
          ]}
        >
          <Pressable
            onPress={() => onOpen(entry.friend)}
            accessibilityRole="button"
            accessibilityLabel={`${entry.friend.name}: ${reason}`}
            style={({ pressed }) => [styles.row, styles.main, { opacity: pressed ? 0.75 : 1 }]}
          >
            <Avatar name={entry.friend.name} photoUri={entry.friend.photoUri} size={38} />
            <View style={{ flex: 1, marginLeft: spacing.md, marginRight: spacing.sm }}>
              <ThemedText variant="bodyStrong" numberOfLines={1}>
                {entry.friend.name}
              </ThemedText>
              <ThemedText variant="small" color="textSecondary" numberOfLines={1}>
                {reason}
              </ThemedText>
            </View>
          </Pressable>
          <Pressable
            onPress={() => onAction(entry.friend)}
            accessibilityRole="button"
            accessibilityLabel={
              entry.friend.phone ? `Text ${entry.friend.name}` : `Plan time with ${entry.friend.name}`
            }
            hitSlop={6}
            style={({ pressed }) => [
              styles.action,
              {
                backgroundColor: colors.primarySoft,
                borderRadius: radius.pill,
                transform: [{ scale: pressed ? 0.94 : 1 }],
              },
            ]}
          >
            <Ionicons name={actionIcon(entry.friend)} size={17} color={colors.primary} />
          </Pressable>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  main: {
    flex: 1,
  },
  action: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
