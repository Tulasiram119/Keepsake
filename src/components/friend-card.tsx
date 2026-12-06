import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from './avatar';
import { CadenceMeter } from './cadence-meter';
import { Card } from './card';
import { StatusPill } from './status-pill';
import { ThemedText } from './themed-text';
import type { Palette } from '@/theme/palettes';
import { STATUS_COLOR, useTheme } from '@/theme/use-theme';
import { formatDayTime } from '@/utils/dates';
import { type DashboardEntry, formatLastContact, statusMessage } from '@/utils/derived';
import { cadenceProgress } from '@/utils/insights';
import { type IconName, INTERACTION_META } from '@/utils/interaction-meta';

export interface FriendCardProps {
  entry: DashboardEntry;
  now: Date;
  onPress: () => void;
  onLog: () => void;
  onCall?: () => void;
  onText?: () => void;
  onSnooze?: () => void;
  onGratitude: () => void;
}

function RoundAction({
  icon,
  label,
  onPress,
  color,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color: keyof Palette;
}) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.round,
        { backgroundColor: colors.surfaceAlt, borderRadius: radius.pill },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={18} color={colors[color]} />
    </Pressable>
  );
}

function MetaTag({ icon, text, color }: { icon: IconName; text: string; color: keyof Palette }) {
  const { colors } = useTheme();
  return (
    <View style={styles.metaTag}>
      <Ionicons name={icon} size={14} color={colors[color]} style={{ marginRight: 4 }} />
      <ThemedText variant="smallStrong" color={color} numberOfLines={1} style={{ fontSize: 13 }}>
        {text}
      </ThemedText>
    </View>
  );
}

export function FriendCard({
  entry,
  now,
  onPress,
  onLog,
  onCall,
  onText,
  onSnooze,
  onGratitude,
}: FriendCardProps) {
  const { colors, fonts, radius, spacing } = useTheme();
  const { friend, last, status, daysUntilDue, daysUntilBirthday, latestGratitude } = entry;

  const gentle = statusMessage(entry);
  const progress = cadenceProgress(friend, last, now);
  const showBirthdaySoon = daysUntilBirthday !== undefined && daysUntilBirthday <= 14;
  const soonDate =
    entry.nextImportantDate && entry.nextImportantDate.occurrence.daysAway <= 14
      ? entry.nextImportantDate
      : undefined;
  const ring =
    status === 'overdue' || status === 'soon' ? colors[STATUS_COLOR[status]] : undefined;

  return (
    <Card onPress={onPress} style={styles.card} accessibilityLabel={`Open ${friend.name}`}>
      <View style={styles.headerRow}>
        <Avatar name={friend.name} photoUri={friend.photoUri} size={46} ringColor={ring} />
        <View style={[styles.nameCol, { marginLeft: spacing.md }]}>
          <ThemedText variant="subheading" numberOfLines={1}>
            {friend.name}
          </ThemedText>
          <ThemedText variant="small" color="textSecondary" numberOfLines={1}>
            {friend.group ? `${friend.group} · ` : ''}
            {formatLastContact(last, now)}
          </ThemedText>
        </View>
        <StatusPill status={status} daysUntilDue={daysUntilDue} compact />
      </View>

      {progress !== undefined && status !== 'snoozed' ? (
        <View style={{ marginTop: spacing.md }}>
          <CadenceMeter progress={progress} status={status} />
          <View style={[styles.meterLabels, { marginTop: 6 }]}>
            <ThemedText variant="small" color="textSecondary" style={{ fontSize: 12 }}>
              {gentle ?? 'Nicely in touch'}
            </ThemedText>
            <ThemedText variant="small" color="textSecondary" style={{ fontSize: 12 }}>
              every {friend.repeatEveryDays}d
            </ThemedText>
          </View>
        </View>
      ) : null}

      {friend.nextPlanned || showBirthdaySoon || soonDate ? (
        <View style={[styles.metaRow, { marginTop: spacing.sm, gap: spacing.md }]}>
          {friend.nextPlanned ? (
            <MetaTag
              icon={friend.nextPlanned.repeat ? 'repeat' : 'calendar'}
              color="primary"
              text={`${INTERACTION_META[friend.nextPlanned.type].plan} · ${formatDayTime(
                friend.nextPlanned.at,
                now,
              )}`}
            />
          ) : null}
          {showBirthdaySoon ? (
            <MetaTag
              icon="gift"
              color="accent"
              text={
                daysUntilBirthday === 0
                  ? 'Birthday today!'
                  : daysUntilBirthday === 1
                    ? 'Birthday tomorrow'
                    : `Birthday in ${daysUntilBirthday}d`
              }
            />
          ) : null}
          {soonDate ? (
            <MetaTag
              icon="star"
              color="secondary"
              text={
                soonDate.occurrence.daysAway === 0
                  ? `${soonDate.item.label} today`
                  : soonDate.occurrence.daysAway === 1
                    ? `${soonDate.item.label} tomorrow`
                    : `${soonDate.item.label} in ${soonDate.occurrence.daysAway}d`
              }
            />
          ) : null}
        </View>
      ) : null}

      {latestGratitude ? (
        <View
          style={[
            styles.quote,
            {
              backgroundColor: colors.accentSoft,
              borderRadius: radius.sm,
              marginTop: spacing.md,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Ionicons name="heart" size={12} color={colors.accent} style={{ marginRight: 6 }} />
          <ThemedText
            numberOfLines={1}
            style={{
              flex: 1,
              fontFamily: fonts.displayItalic,
              color: colors.text,
              fontSize: 14,
              lineHeight: 19,
            }}
          >
            {latestGratitude.text}
          </ThemedText>
        </View>
      ) : null}

      <View style={[styles.actionsRow, { marginTop: spacing.md, gap: spacing.sm }]}>
        <Pressable
          onPress={onLog}
          accessibilityRole="button"
          accessibilityLabel={`Log a moment with ${friend.name}`}
          style={({ pressed }) => [
            styles.logButton,
            { backgroundColor: colors.primary, borderRadius: radius.pill },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="add" size={18} color={colors.onPrimary} style={{ marginRight: 4 }} />
          <ThemedText variant="smallStrong" color="onPrimary" numberOfLines={1}>
            Log
          </ThemedText>
        </Pressable>
        {onCall ? <RoundAction icon="call" label="Call" onPress={onCall} color="text" /> : null}
        {onText ? (
          <RoundAction icon="chatbubble" label="Text" onPress={onText} color="text" />
        ) : null}
        <RoundAction icon="heart" label="Add gratitude" onPress={onGratitude} color="accent" />
        {onSnooze ? (
          <RoundAction icon="moon" label="Snooze 3 days" onPress={onSnooze} color="textSecondary" />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameCol: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 8,
  },
  meterLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaTag: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  quote: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logButton: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  round: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
});
