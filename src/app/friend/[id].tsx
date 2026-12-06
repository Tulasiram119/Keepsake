import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { format, parseISO } from "date-fns";

import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { CadenceMeter } from "@/components/cadence-meter";
import { Card } from "@/components/card";
import { Chip } from "@/components/chip";
import { EmptyState } from "@/components/empty-state";
import { FriendNotesCard } from "@/components/friend-notes-card";
import { ImportantDatesCard } from "@/components/important-dates-card";
import { GratitudeCard } from "@/components/gratitude-card";
import { IconButton } from "@/components/icon-button";
import { PlanContactPanel } from "@/components/plan-contact-panel";
import { Screen } from "@/components/screen";
import { SectionTitle } from "@/components/section-title";
import { StatusPill } from "@/components/status-pill";
import { ThemedText } from "@/components/themed-text";
import { TimelineItem } from "@/components/timeline-item";
import { syncAllNotifications } from "@/services/notifications";
import { useAppStore } from "@/store";
import {
  appActions,
  useFriend,
  useFriends,
  useGratitude,
  useInteractions,
} from "@/store/hooks";
import { STATUS_COLOR, useTheme } from "@/theme/use-theme";
import {
  daysUntilBirthday,
  formatBirthday,
  formatDayTime,
  relativeDays,
} from "@/utils/dates";
import {
  contactStatus,
  daysUntilDue,
  firstName,
  formatLastContact,
  gratitudeForFriend,
  interactionsForFriend,
  isSnoozed,
  lastInteractionFor,
  statusMessage,
} from "@/utils/derived";
import { cadenceProgress, friendStats } from "@/utils/insights";
import { type IconName, INTERACTION_META } from "@/utils/interaction-meta";
import { PLAN_REPEAT_LABEL } from "@/utils/plans";
import { useNow } from "@/utils/use-now";

export default function FriendDetailScreen() {
  const { id, plan } = useLocalSearchParams<{ id: string; plan?: string }>();
  const friend = useFriend(id);
  const friends = useFriends();
  const interactions = useInteractions();
  const gratitudeList = useGratitude();
  const { colors, radius, spacing } = useTheme();

  const [isPlanning, setIsPlanning] = useState(plan === "1");
  const [showSnoozeMenu, setShowSnoozeMenu] = useState(false);

  const now = useNow();

  const friendInteractions = useMemo(
    () => (id ? interactionsForFriend(id, interactions) : []),
    [id, interactions],
  );

  const lastContact = useMemo(
    () => (id ? lastInteractionFor(id, interactions) : undefined),
    [id, interactions],
  );

  const friendGratitude = useMemo(
    () => (id ? gratitudeForFriend(id, gratitudeList) : []),
    [id, gratitudeList],
  );

  if (!friend) {
    return (
      <Screen padded>
        <EmptyState
          icon="person-remove-outline"
          title="This friend isn't here anymore"
          message="This profile may have been deleted or does not exist."
          actionLabel="Back to friends"
          onAction={() => router.replace("/(tabs)/friends")}
        />
      </Screen>
    );
  }

  const status = contactStatus(friend, lastContact, now);
  const dueDays = daysUntilDue(friend, lastContact, now);
  const gentleMsg = statusMessage({ friend, status, daysUntilDue: dueDays });

  let birthdayText = "";
  if (friend.birthday) {
    try {
      const bdayStr = formatBirthday(friend.birthday);
      const bdayDays = daysUntilBirthday(friend.birthday, now);
      birthdayText =
        bdayDays === 0 ? "Birthday today!" : `${bdayStr} · ${relativeDays(-bdayDays)}`;
    } catch {
      // Ignore birthday formatting error if invalid
    }
  }

  const handleCall = () => {
    if (friend.phone) {
      void Linking.openURL(`tel:${friend.phone}`);
    }
  };

  const handleText = () => {
    if (friend.phone) {
      void Linking.openURL(`sms:${friend.phone}`);
    }
  };

  const snoozed = isSnoozed(friend, now);
  const stats = friendStats(friendInteractions, now);
  const progress = cadenceProgress(friend, lastContact, now);

  const handleSnooze = (days: number) => {
    appActions().snoozeFriend(friend.id, days);
    void syncAllNotifications(useAppStore.getState());
    setShowSnoozeMenu(false);
  };

  const handleSkipCycle = () => {
    appActions().skipCycle(friend.id);
    void syncAllNotifications(useAppStore.getState());
    setShowSnoozeMenu(false);
  };

  const handleClearSnooze = () => {
    appActions().clearSnooze(friend.id);
    void syncAllNotifications(useAppStore.getState());
  };

  return (
    <Screen scroll padded>
      {/* Header bar */}
      <View style={[styles.topBar, { marginBottom: spacing.xs }]}>
        <IconButton
          icon="arrow-back"
          accessibilityLabel="Back"
          tone="neutral"
          onPress={() => router.back()}
        />
        <IconButton
          icon="create-outline"
          accessibilityLabel="Edit profile"
          tone="neutral"
          onPress={() => router.push(`/friend/edit?id=${friend.id}` as any)}
        />
      </View>

      {/* Hero Section */}
      <View style={[styles.hero, { marginBottom: spacing.lg }]}>
        <Avatar
          name={friend.name}
          photoUri={friend.photoUri}
          size={92}
          ringColor={
            status === "overdue" || status === "soon"
              ? colors[STATUS_COLOR[status]]
              : undefined
          }
        />
        <ThemedText
          variant="title"
          style={{ marginTop: spacing.md, textAlign: "center" }}
        >
          {friend.name}
        </ThemedText>

        {friend.group || friend.howWeMet ? (
          <ThemedText
            variant="small"
            color="textSecondary"
            style={{ marginTop: 2, textAlign: "center" }}
          >
            {[friend.group, friend.howWeMet].filter(Boolean).join(" · ")}
          </ThemedText>
        ) : null}

        <View style={[styles.heroTags, { marginTop: spacing.sm, gap: spacing.xs }]}>
          <StatusPill status={status} daysUntilDue={dueDays} compact />
          {birthdayText ? (
            <View
              style={[
                styles.tag,
                {
                  backgroundColor: colors.accentSoft,
                  borderRadius: radius.pill,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              <Ionicons name="gift" size={13} color={colors.accent} />
              <ThemedText variant="smallStrong" color="accent" style={{ marginLeft: 4 }}>
                {birthdayText}
              </ThemedText>
            </View>
          ) : null}
        </View>

        {gentleMsg ? (
          <ThemedText
            variant="smallStrong"
            color="primary"
            style={{ marginTop: spacing.sm, textAlign: "center" }}
          >
            {gentleMsg}
          </ThemedText>
        ) : null}
      </View>

      {/* Quick Actions */}
      <View style={[styles.actionsRow, { gap: spacing.sm, marginBottom: spacing.lg }]}>
        <ActionTile
          icon="add"
          label="Log"
          primary
          onPress={() => router.push(`/log-interaction?friendId=${friend.id}` as any)}
        />
        {friend.phone ? (
          <>
            <ActionTile icon="call" label="Call" onPress={handleCall} />
            <ActionTile icon="chatbubble" label="Text" onPress={handleText} />
          </>
        ) : null}
        <ActionTile icon="calendar" label="Plan" onPress={() => setIsPlanning((p) => !p)} />
        <ActionTile
          icon="heart"
          label="Thanks"
          onPress={() => router.push(`/add-gratitude?friendId=${friend.id}` as any)}
        />
      </View>

      {/* Your own words about them, front and centre */}
      <FriendNotesCard
        name={friend.name}
        notes={friend.notes}
        onSave={(notes) => appActions().updateFriend(friend.id, { notes })}
      />

      {/* Inline Planning Panel (shown right under the actions) */}
      {isPlanning ? (
        <PlanContactPanel friend={friend} onDone={() => setIsPlanning(false)} />
      ) : null}

      {/* Friendship stats */}
      <Card style={{ marginBottom: spacing.md }}>
        <View style={styles.statsRow}>
          <Stat value={String(stats.total)} label={stats.total === 1 ? "moment" : "moments"} />
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <Stat
            value={stats.averageGapDays !== undefined ? `${stats.averageGapDays}d` : "—"}
            label="avg. gap"
          />
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <Stat value={String(stats.last30Days)} label="last 30 days" />
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: spacing.md }]} />

        <View style={styles.rowBetween}>
          <ThemedText variant="smallStrong" color="textSecondary">
            Last contact
          </ThemedText>
          <ThemedText variant="smallStrong">
            {formatLastContact(lastContact, now)}
          </ThemedText>
        </View>
        {stats.favoriteType && stats.total >= 3 ? (
          <View style={[styles.rowBetween, { marginTop: spacing.xs }]}>
            <ThemedText variant="smallStrong" color="textSecondary">
              Usually you
            </ThemedText>
            <ThemedText variant="smallStrong">
              {INTERACTION_META[stats.favoriteType].past.toLowerCase()}
            </ThemedText>
          </View>
        ) : null}

        <View style={[styles.rowBetween, { marginTop: spacing.md, marginBottom: spacing.xs }]}>
          <ThemedText variant="smallStrong" color="textSecondary">
            Rhythm
          </ThemedText>
          <ThemedText variant="smallStrong">
            {friend.repeatEveryDays ? `Every ${friend.repeatEveryDays} days` : "Not set"}
          </ThemedText>
        </View>
        {progress !== undefined && !snoozed ? (
          <CadenceMeter progress={progress} status={status} height={8} />
        ) : null}
        {!friend.repeatEveryDays ? (
          <Button
            label="Set a rhythm"
            variant="ghost"
            icon="repeat"
            onPress={() => router.push(`/friend/edit?id=${friend.id}` as any)}
            style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
          />
        ) : null}

        {friend.repeatEveryDays ? (
          <View style={{ marginTop: spacing.sm }}>
            {snoozed && friend.snoozedUntil ? (
              <View
                style={[
                  styles.snoozeRow,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderRadius: radius.sm,
                    paddingVertical: spacing.xs,
                    paddingLeft: spacing.md,
                  },
                ]}
              >
                <Ionicons name="moon" size={14} color={colors.textSecondary} />
                <ThemedText
                  variant="smallStrong"
                  color="textSecondary"
                  style={{ flex: 1, marginLeft: spacing.xs }}
                >
                  Snoozed until {format(parseISO(friend.snoozedUntil), "MMM d")}
                </ThemedText>
                <Button label="Wake" variant="ghost" onPress={handleClearSnooze} />
              </View>
            ) : !showSnoozeMenu ? (
              <Pressable
                onPress={() => setShowSnoozeMenu(true)}
                hitSlop={8}
                accessibilityRole="button"
                style={styles.inlineLink}
              >
                <Ionicons name="moon-outline" size={14} color={colors.primary} />
                <ThemedText variant="smallStrong" color="primary" style={{ marginLeft: 4 }}>
                  Snooze or skip
                </ThemedText>
              </Pressable>
            ) : (
              <View>
                <ThemedText
                  variant="small"
                  color="textSecondary"
                  style={{ marginBottom: spacing.xs }}
                >
                  Pause reminders for:
                </ThemedText>
                <View style={[styles.chipsRow, { gap: spacing.xs, marginBottom: spacing.xs }]}>
                  <Chip label="1 day" onPress={() => handleSnooze(1)} />
                  <Chip label="3 days" onPress={() => handleSnooze(3)} />
                  <Chip label="1 week" onPress={() => handleSnooze(7)} />
                  <Chip
                    label={`Skip cycle (+${friend.repeatEveryDays}d)`}
                    onPress={handleSkipCycle}
                  />
                </View>
                <Button label="Cancel" variant="ghost" onPress={() => setShowSnoozeMenu(false)} />
              </View>
            )}
          </View>
        ) : null}
      </Card>

      {/* Next plan */}
      {!isPlanning ? (
        <Card
          tone={friend.nextPlanned ? "surface" : "surfaceAlt"}
          onPress={() => setIsPlanning(true)}
          style={[styles.planCard, { marginBottom: spacing.md }]}
          accessibilityRole="button"
          accessibilityLabel={friend.nextPlanned ? "Change plan" : "Plan next contact"}
        >
          <View
            style={[
              styles.planIcon,
              { backgroundColor: colors.primarySoft, borderRadius: radius.sm },
            ]}
          >
            <Ionicons
              name={friend.nextPlanned ? INTERACTION_META[friend.nextPlanned.type].icon : "calendar-outline"}
              size={20}
              color={colors.primary}
            />
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <ThemedText variant="smallStrong" color="textSecondary">
              {friend.nextPlanned
                ? friend.nextPlanned.repeat
                  ? `Next catch-up · ${PLAN_REPEAT_LABEL[friend.nextPlanned.repeat].toLowerCase()}`
                  : "Next catch-up"
                : "Nothing planned yet"}
            </ThemedText>
            <ThemedText variant="bodyStrong">
              {friend.nextPlanned
                ? `${INTERACTION_META[friend.nextPlanned.type].plan} · ${formatDayTime(friend.nextPlanned.at, now)}`
                : `Plan time with ${firstName(friend.name)}`}
            </ThemedText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Card>
      ) : null}

      {/* Important dates */}
      <SectionTitle
        title="Important dates"
        actionLabel="+ Add"
        onAction={() => router.push(`/friend/edit?id=${friend.id}` as any)}
      />
      <ImportantDatesCard
        friend={friend}
        now={now}
        onPress={() => router.push(`/friend/edit?id=${friend.id}` as any)}
      />

      {/* Moments Section */}
      <SectionTitle
        title="Moments"
        actionLabel="+ Log"
        onAction={() =>
          router.push(`/log-interaction?friendId=${friend.id}` as any)
        }
      />
      {friendInteractions.length === 0 ? (
        <Card tone="surfaceAlt" style={styles.emptyCard}>
          <ThemedText variant="body" color="textSecondary">
            No moments logged yet.
          </ThemedText>
        </Card>
      ) : (
        friendInteractions.map((i) => (
          <TimelineItem
            key={i.id}
            interaction={i}
            now={now}
            onPress={() =>
              router.push(`/log-interaction?interactionId=${i.id}` as any)
            }
          />
        ))
      )}

      {/* Gratitude Section */}
      <SectionTitle
        title="Grateful for"
        actionLabel="+ Add"
        onAction={() =>
          router.push(`/add-gratitude?friendId=${friend.id}` as any)
        }
      />
      {friendGratitude.length === 0 ? (
        <Card tone="surfaceAlt" style={styles.emptyCard}>
          <ThemedText variant="body" color="textSecondary">
            Nothing noted yet.
          </ThemedText>
        </Card>
      ) : (
        friendGratitude.map((g) => (
          <GratitudeCard
            key={g.id}
            entry={g}
            friends={friends}
            now={now}
            onPress={() => router.push(`/add-gratitude?entryId=${g.id}` as any)}
          />
        ))
      )}
    </Screen>
  );
}

function ActionTile({
  icon,
  label,
  onPress,
  primary = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.actionTile,
        {
          backgroundColor: primary ? colors.primary : colors.surfaceAlt,
          borderRadius: radius.md,
          paddingVertical: spacing.md,
        },
        pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] },
      ]}
    >
      <Ionicons name={icon} size={22} color={primary ? colors.onPrimary : colors.text} />
      <ThemedText
        variant="smallStrong"
        color={primary ? "onPrimary" : "text"}
        style={{ marginTop: 4, fontSize: 13 }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText variant="heading" style={{ fontSize: 24, lineHeight: 30 }}>
        {value}
      </ThemedText>
      <ThemedText variant="small" color="textSecondary" style={{ fontSize: 12 }}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hero: {
    alignItems: "center",
    justifyContent: "center",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  actionTile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  stat: {
    flex: 1,
    alignItems: "center",
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  inlineLink: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  planCard: {
    flexDirection: "row",
    alignItems: "center",
  },
  planIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    marginBottom: 8,
  },
  snoozeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
});
