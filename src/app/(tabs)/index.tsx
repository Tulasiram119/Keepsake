import { useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { FriendCard } from '@/components/friend-card';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { syncAllNotifications } from '@/services/notifications';
import { useAppStore } from '@/store';
import { appActions, useFriends, useGratitude, useInteractions } from '@/store/hooks';
import { useTheme } from '@/theme/use-theme';
import { formatDayTime } from '@/utils/dates';
import {
  buildDashboard,
  type DashboardFilter,
  filterDashboard,
  firstName,
  upcomingHighlights,
} from '@/utils/derived';
import { INTERACTION_META } from '@/utils/interaction-meta';
import { useNow } from '@/utils/use-now';

export default function HomeScreen() {
  const friends = useFriends();
  const interactions = useInteractions();
  const gratitudeList = useGratitude();
  const { colors, radius, spacing } = useTheme();
  const [filter, setFilter] = useState<DashboardFilter>('all');

  const now = useNow();

  const dashboard = useMemo(
    () => buildDashboard(friends, interactions, gratitudeList, now),
    [friends, interactions, gratitudeList, now],
  );

  const filteredDashboard = useMemo(
    () => filterDashboard(dashboard, filter),
    [dashboard, filter],
  );

  const highlights = useMemo(
    () => upcomingHighlights(dashboard, now),
    [dashboard, now],
  );

  const attentionCount = useMemo(
    () => dashboard.filter((e) => e.status === 'overdue' || e.status === 'soon').length,
    [dashboard],
  );
  const plannedCount = useMemo(
    () => dashboard.filter((e) => Boolean(e.friend.nextPlanned)).length,
    [dashboard],
  );
  const birthdayCount = useMemo(
    () =>
      dashboard.filter((e) => e.daysUntilBirthday !== undefined && e.daysUntilBirthday <= 30)
        .length,
    [dashboard],
  );

  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const overdueCount = dashboard.filter((e) => e.status === 'overdue').length;
  const subtitle =
    overdueCount > 0
      ? `${overdueCount} ${
          overdueCount === 1 ? 'friend' : 'friends'
        } would love to hear from you`
      : "You're nicely in touch";

  const hasHighlights =
    filter === 'all' &&
    (highlights.birthdaysSoon.length > 0 || highlights.plannedSoon.length > 0);

  const handleSnooze = (friendId: string) => {
    appActions().snoozeFriend(friendId, 3);
    void syncAllNotifications(useAppStore.getState());
  };

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
        <ScreenHeader
          eyebrow={greeting}
          title="How long has it been?"
          subtitle={subtitle}
          right={
            <IconButton
              icon="person-add-outline"
              accessibilityLabel="Add friend"
              tone="primary"
              onPress={() => router.push('/friend/edit')}
            />
          }
        />

        {dashboard.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.filterRow,
              { gap: spacing.xs, paddingBottom: spacing.md },
            ]}
          >
            <Chip
              label={`All (${dashboard.length})`}
              selected={filter === 'all'}
              onPress={() => setFilter('all')}
            />
            <Chip
              label={attentionCount > 0 ? `Needs love (${attentionCount})` : 'Needs love'}
              selected={filter === 'attention'}
              onPress={() => setFilter('attention')}
            />
            <Chip
              label={plannedCount > 0 ? `Planned (${plannedCount})` : 'Planned'}
              selected={filter === 'planned'}
              onPress={() => setFilter('planned')}
            />
            <Chip
              label={birthdayCount > 0 ? `Birthdays (${birthdayCount})` : 'Birthdays'}
              selected={filter === 'birthdays'}
              onPress={() => setFilter('birthdays')}
            />
          </ScrollView>
        ) : null}
      </View>

      <FlatList
        data={filteredDashboard}
        keyExtractor={(item) => item.friend.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl + 40,
        }}
        ListHeaderComponent={
          hasHighlights ? (
            <Card
              tone="surfaceAlt"
              style={{ marginBottom: spacing.md, padding: spacing.md }}
            >
              <ThemedText
                variant="smallStrong"
                color="textSecondary"
                style={{ marginBottom: spacing.xs }}
              >
                Coming up soon
              </ThemedText>

              {highlights.birthdaysSoon.map((item) => (
                <Pressable
                  key={`bday-${item.friend.id}`}
                  onPress={() => router.push(`/friend/${item.friend.id}` as any)}
                  style={[styles.highlightRow, { paddingVertical: spacing.xs / 2 }]}
                >
                  <Ionicons
                    name="gift-outline"
                    size={16}
                    color={colors.accent}
                    style={{ marginRight: spacing.xs }}
                  />
                  <ThemedText variant="smallStrong" color="text" style={{ flex: 1 }}>
                    {firstName(item.friend.name)}&apos;s birthday{' '}
                    {item.daysUntilBirthday === 0
                      ? 'is today!'
                      : item.daysUntilBirthday === 1
                        ? 'is tomorrow'
                        : `is in ${item.daysUntilBirthday} days`}
                  </ThemedText>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={colors.textSecondary}
                  />
                </Pressable>
              ))}

              {highlights.plannedSoon.map((item) => (
                <Pressable
                  key={`plan-${item.friend.id}`}
                  onPress={() => router.push(`/friend/${item.friend.id}` as any)}
                  style={[styles.highlightRow, { paddingVertical: spacing.xs / 2 }]}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={colors.primary}
                    style={{ marginRight: spacing.xs }}
                  />
                  <ThemedText variant="small" color="text" style={{ flex: 1 }}>
                    {INTERACTION_META[item.friend.nextPlanned!.type].label} with{' '}
                    {firstName(item.friend.name)} ·{' '}
                    {formatDayTime(item.friend.nextPlanned!.at, now)}
                  </ThemedText>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={colors.textSecondary}
                  />
                </Pressable>
              ))}
            </Card>
          ) : null
        }
        renderItem={({ item }) => (
          <FriendCard
            entry={item}
            now={now}
            onPress={() => router.push(`/friend/${item.friend.id}` as any)}
            onLog={() => router.push(`/log-interaction?friendId=${item.friend.id}` as any)}
            onCall={
              item.friend.phone
                ? () => {
                    void Linking.openURL(`tel:${item.friend.phone}`);
                  }
                : undefined
            }
            onText={
              item.friend.phone
                ? () => {
                    void Linking.openURL(`sms:${item.friend.phone}`);
                  }
                : undefined
            }
            onSnooze={
              item.status === 'overdue' || item.status === 'soon'
                ? () => handleSnooze(item.friend.id)
                : undefined
            }
            onGratitude={() =>
              router.push(`/add-gratitude?friendId=${item.friend.id}` as any)
            }
          />
        )}
        ListEmptyComponent={
          dashboard.length === 0 ? (
            <View style={{ gap: spacing.sm }}>
              <EmptyState
                icon="sparkles-outline"
                title="Keep your people close"
                message="Add a friend and Keepsake will gently remind you when it's been a while."
                actionLabel="Add your first friend"
                onAction={() => router.push('/friend/edit')}
              />
              <Pressable
                onPress={() => router.push('/import-contacts' as any)}
                style={[
                  styles.importLink,
                  {
                    borderColor: colors.border,
                    borderRadius: radius.pill,
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.lg,
                  },
                ]}
              >
                <Ionicons
                  name="people-outline"
                  size={16}
                  color={colors.primary}
                  style={{ marginRight: spacing.xs }}
                />
                <ThemedText variant="smallStrong" color="primary">
                  Or import from your contacts
                </ThemedText>
              </Pressable>
            </View>
          ) : (
            <EmptyState
              icon={
                filter === 'attention'
                  ? 'checkmark-circle-outline'
                  : filter === 'planned'
                    ? 'calendar-outline'
                    : 'gift-outline'
              }
              title={
                filter === 'attention'
                  ? 'All caught up!'
                  : filter === 'planned'
                    ? 'Nothing planned yet'
                    : 'No upcoming birthdays'
              }
              message={
                filter === 'attention'
                  ? 'No friends are overdue or due soon right now.'
                  : filter === 'planned'
                    ? 'Open any friend profile to schedule your next catch-up.'
                    : 'No friends have a birthday in the next 30 days.'
              }
              actionLabel="Show all friends"
              onAction={() => setFilter('all')}
            />
          )
        }
      />

      <Fab
        label="Log a moment"
        icon="cafe-outline"
        onPress={() => router.push('/log-interaction')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  importLink: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
});
