import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from './avatar';
import { ThemedText } from './themed-text';
import { STATUS_COLOR, useTheme } from '@/theme/use-theme';
import type { Friend, Interaction } from '@/types/models';
import { type ContactStatus, formatLastContact } from '@/utils/derived';
import { highlightParts, type SearchMatch } from '@/utils/search';

export interface FriendRowProps {
  friend: Friend;
  last?: Interaction;
  status?: ContactStatus;
  now: Date;
  onPress: () => void;
  /** When searching: where the search matched, shown under the name. */
  match?: SearchMatch;
  /** Search words to highlight. */
  terms?: string[];
}

function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {highlightParts(text, terms).map((part, i) =>
        part.match ? (
          <ThemedText key={i} variant="smallStrong" color="primary">
            {part.text}
          </ThemedText>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

export function FriendRow({
  friend,
  last,
  status = 'none',
  now,
  onPress,
  match,
  terms = [],
}: FriendRowProps) {
  const { colors, radius, spacing } = useTheme();
  const showDot = status === 'overdue' || status === 'soon';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${friend.name}`}
      style={({ pressed }) => [
        styles.row,
        {
          borderRadius: radius.md,
          paddingVertical: spacing.sm + 2,
          paddingHorizontal: spacing.sm,
        },
        pressed && { backgroundColor: colors.surfaceAlt },
      ]}
    >
      <View>
        <Avatar name={friend.name} photoUri={friend.photoUri} size={48} />
        {showDot ? (
          <View
            accessibilityLabel={status === 'overdue' ? 'Overdue' : 'Due soon'}
            style={[
              styles.dot,
              {
                backgroundColor: colors[STATUS_COLOR[status]],
                borderColor: colors.background,
              },
            ]}
          />
        ) : null}
      </View>
      <View style={[styles.info, { marginLeft: spacing.md }]}>
        <View style={styles.nameRow}>
          <ThemedText variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            <Highlighted text={friend.name} terms={terms} />
          </ThemedText>
          {friend.archived ? (
            <ThemedText variant="small" color="textSecondary" style={{ marginLeft: spacing.xs }}>
              · Archived
            </ThemedText>
          ) : null}
        </View>
        <ThemedText variant="small" color="textSecondary" numberOfLines={1}>
          {friend.group ? `${friend.group} · ` : ''}
          {formatLastContact(last, now)}
        </ThemedText>
        {match?.snippet ? (
          <ThemedText variant="small" color="textSecondary" numberOfLines={2} style={{ marginTop: 2 }}>
            <ThemedText variant="smallStrong" color="textSecondary">
              {match.field}:{' '}
            </ThemedText>
            <Highlighted text={match.snippet} terms={terms} />
          </ThemedText>
        ) : null}
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={colors.textSecondary}
        style={{ marginLeft: spacing.xs, opacity: 0.6 }}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2.5,
  },
});
