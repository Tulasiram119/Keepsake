import Ionicons from '@expo/vector-icons/Ionicons';
import { format, parseISO } from 'date-fns';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from './avatar';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import { firstName } from '@/utils/derived';
import type { AgendaItem } from '@/utils/insights';
import { INTERACTION_META } from '@/utils/interaction-meta';

export interface AgendaStripProps {
  items: AgendaItem[];
  onPressItem: (item: AgendaItem) => void;
}

function whenLabel(daysAway: number): string {
  if (daysAway === 0) return 'Today';
  if (daysAway === 1) return 'Tomorrow';
  return `In ${daysAway} days`;
}

/** Horizontal "this week" agenda of plans and birthdays. */
export function AgendaStrip({ items, onPressItem }: AgendaStripProps) {
  const { colors, radius, spacing, shadows, scheme } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.lg, paddingVertical: 4 }}
      style={{ marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, flexGrow: 0 }}
    >
      {items.map((item) => {
        const isBirthday = item.kind === 'birthday';
        const tone = isBirthday ? colors.accent : colors.primary;
        const soft = isBirthday ? colors.accentSoft : colors.primarySoft;
        const title = isBirthday
          ? `${firstName(item.friend.name)}'s birthday`
          : `${INTERACTION_META[item.type].plan} with ${firstName(item.friend.name)}`;
        const detail = isBirthday
          ? whenLabel(item.daysAway)
          : `${whenLabel(item.daysAway)} · ${format(parseISO(item.at), 'h:mm a')}`;

        return (
          <Pressable
            key={item.key}
            onPress={() => onPressItem(item)}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${detail}`}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.md,
                padding: spacing.md,
                borderColor: scheme === 'dark' ? colors.border : 'transparent',
              },
              scheme === 'light' ? shadows.sm : null,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.topRow}>
              <Avatar name={item.friend.name} photoUri={item.friend.photoUri} size={34} />
              <View
                style={[
                  styles.badge,
                  { backgroundColor: soft, borderRadius: radius.pill },
                ]}
              >
                <Ionicons
                  name={isBirthday ? 'gift' : INTERACTION_META[item.type].icon}
                  size={14}
                  color={tone}
                />
              </View>
            </View>
            <ThemedText variant="smallStrong" numberOfLines={1} style={{ marginTop: spacing.sm }}>
              {title}
            </ThemedText>
            <ThemedText variant="small" numberOfLines={1} style={{ color: tone, fontSize: 13 }}>
              {detail}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 168,
    borderWidth: StyleSheet.hairlineWidth,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
