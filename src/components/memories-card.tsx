import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from './avatar';
import { Card } from './card';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import { firstName } from '@/utils/derived';
import type { Memory } from '@/utils/insights';
import { INTERACTION_META } from '@/utils/interaction-meta';

export interface MemoriesCardProps {
  memories: Memory[];
  onOpen: (memory: Memory) => void;
  /** Most rows to show; the rest are summarised. */
  limit?: number;
}

function describe(memory: Memory): { title: string; detail?: string } {
  if (memory.kind === 'moment') {
    const { interaction, friend } = memory;
    return {
      title: `${INTERACTION_META[interaction.type].past} ${firstName(friend.name)}`,
      detail: interaction.note,
    };
  }
  const names = memory.friends.map((f) => firstName(f.name)).join(', ');
  return {
    title: `“${memory.entry.text}”`,
    detail: names ? `Grateful for ${names}` : undefined,
  };
}

/** "On this day": past moments and gratitude resurfaced on the Today screen. */
export function MemoriesCard({ memories, onOpen, limit = 3 }: MemoriesCardProps) {
  const { colors, fonts, radius, spacing } = useTheme();
  if (memories.length === 0) return null;
  const shown = memories.slice(0, limit);
  const more = memories.length - shown.length;

  return (
    <Card tone="accent" style={{ marginBottom: spacing.sm, paddingVertical: spacing.md }}>
      <View style={[styles.titleRow, { marginBottom: spacing.xs }]}>
        <Ionicons name="time" size={16} color={colors.accent} />
        <ThemedText variant="smallStrong" color="textSecondary" style={{ marginLeft: 6 }}>
          ON THIS DAY
        </ThemedText>
      </View>

      {shown.map((memory, idx) => {
        const { title, detail } = describe(memory);
        const isMoment = memory.kind === 'moment';
        return (
          <Pressable
            key={memory.key}
            onPress={() => onOpen(memory)}
            accessibilityRole="button"
            accessibilityLabel={`${memory.when}: ${title}${detail ? `. ${detail}` : ''}`}
            style={({ pressed }) => [
              styles.row,
              {
                paddingVertical: spacing.sm,
                borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            {isMoment ? (
              <Avatar name={memory.friend.name} photoUri={memory.friend.photoUri} size={36} />
            ) : (
              <View
                style={[
                  styles.icon,
                  { backgroundColor: colors.surface, borderRadius: radius.pill },
                ]}
              >
                <Ionicons name="heart" size={16} color={colors.accent} />
              </View>
            )}
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <ThemedText variant="small" color="accent" style={{ fontSize: 12 }}>
                {memory.when}
              </ThemedText>
              <ThemedText
                numberOfLines={2}
                variant="bodyStrong"
                style={isMoment ? undefined : { fontFamily: fonts.displayItalic, fontWeight: 'normal' }}
              >
                {title}
              </ThemedText>
              {detail ? (
                <ThemedText variant="small" color="textSecondary" numberOfLines={2}>
                  {detail}
                </ThemedText>
              ) : null}
            </View>
          </Pressable>
        );
      })}

      {more > 0 ? (
        <ThemedText variant="small" color="textSecondary" style={{ marginTop: spacing.xs }}>
          …and {more} more {more === 1 ? 'memory' : 'memories'} from this day
        </ThemedText>
      ) : null}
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
  icon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
