import { useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { AgendaStrip } from '@/components/agenda-strip';
import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { FriendCard } from '@/components/friend-card';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SectionTitle } from '@/components/section-title';
import { StatTile } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { syncAllNotifications } from '@/services/notifications';
import { useAppStore } from '@/store';
import { appActions, useFriends, useGratitude, useInteractions } from '@/store/hooks';
import { useTheme } from '@/theme/use-theme';
import { buildDashboard, type DashboardFilter, filterDashboard } from '@/utils/derived';
import { upcomingAgenda } from '@/utils/insights';
import { useNow } from '@/utils/use-now';

const SECTION_TITLE: Record<DashboardFilter, string> = {
  all: 'Everyone',
  attention: 'Needs some love',
  planned: 'Planned catch-ups',
  birthdays: 'Birthdays in the next month',
};

const EMPTY_FILTER: Record<
  Exclude<DashboardFilter, 'all'>,
  { icon: 'checkmark-circle-outline' | 'calendar-outline' | 'gift-outline'; title: string; message: string }
> = {
  attention: {
    icon: 'checkmark-circle-outline',
    title: 'All caught up!',
    message: 'No friends are overdue or due soon right now.',
  },
  planned: {
    icon: 'calendar-outline',
    title: 'Nothing planned yet',
    message: 'Open any friend profile to schedule your next catch-up.',
  },
  birthdays: {
    icon: 'gift-outline',
    title: 'No upcoming birthdays',
    message: 'No friends have a birthday in the next 30 days.',
  },
};

export default function TodayScreen() {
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
  const filteredDashboard = useMemo(() => filterDashboard(dashboard, filter), [dashboard, filter]);
  const agenda = useMemo(() => upcomingAgenda(dashboard, now, 7), [dashboard, now]);

  const counts = useMemo(
    () => ({
      attention: filterDashboard(dashboard, 'attention').length,
      planned: filterDashboard(dashboard, 'planned').length,
      birthdays: filterDashboard(dashboard, 'birthdays').length,
      overdue: dashboard.filter((e) => e.status === 'overdue').length,
    }),
    [dashboard],
  );

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const subtitle =
    dashboard.length === 0
      ? 'Your people, all in one place'
      : counts.overdue > 0
        ? `${counts.overdue} ${counts.overdue === 1 ? 'friend' : 'friends'} would love to hear from you`
        : "You're nicely in touch with everyone";

  const toggle = (next: DashboardFilter) => setFilter((f) => (f === next ? 'all' : next));

  const handleSnooze = (friendId: string) => {
    appActions().snoozeFriend(friendId, 3);
    void syncAllNotifications(useAppStore.getState());
  };

  const header = (
    <View>
      <ScreenHeader
        eyebrow={greeting}
        title="Today"
        subtitle={subtitle}
        right={
          <IconButton
            icon="person-add"
            accessibilityLabel="Add friend"
            tone="primary"
            size={20}
            onPress={() => router.push('/friend/edit')}
          />
        }
      />

      {dashboard.length > 0 ? (
        <>
          <View style={[styles.tiles, { gap: spacing.sm, marginBottom: spacing.sm }]}>
            <StatTile
              icon="flame"
              tone="warning"
              value={counts.attention}
              label="Need love"
              selected={filter === 'attention'}
              onPress={() => toggle('attention')}
            />
            <StatTile
              icon="calendar"
              tone="primary"
              value={counts.planned}
              label="Planned"
              selected={filter === 'planned'}
              onPress={() => toggle('planned')}
            />
            <StatTile
              icon="gift"
              tone="accent"
              value={counts.birthdays}
              label="Birthdays"
              selected={filter === 'birthdays'}
              onPress={() => toggle('birthdays')}
            />
          </View>

          {filter === 'all' && agenda.length > 0 ? (
            <>
              <SectionTitle title="This week" />
              <AgendaStrip
                items={agenda}
                onPressItem={(item) => router.push(`/friend/${item.friend.id}` as any)}
              />
            </>
          ) : null}

          <View style={styles.listHeader}>
            <SectionTitle title={SECTION_TITLE[filter]} />
            {filter !== 'all' ? (
              <Pressable
                onPress={() => setFilter('all')}
                hitSlop={8}
                accessibilityRole="button"
                style={[styles.clear, { marginTop: spacing.lg }]}
              >
                <ThemedText variant="smallStrong" color="primary">
                  Show all
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}
    </View>
  );

  return (
    <Screen padded={false}>
      <FlatList
        data={filteredDashboard}
        keyExtractor={(item) => item.friend.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xs,
          paddingBottom: spacing.xxl + 64,
        }}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <FriendCard
            entry={item}
            now={now}
            onPress={() => router.push(`/friend/${item.friend.id}` as any)}
            onLog={() => router.push(`/log-interaction?friendId=${item.friend.id}` as any)}
            onCall={
              item.friend.phone
                ? () => void Linking.openURL(`tel:${item.friend.phone}`)
                : undefined
            }
            onText={
              item.friend.phone
                ? () => void Linking.openURL(`sms:${item.friend.phone}`)
                : undefined
            }
            onSnooze={
              item.status === 'overdue' || item.status === 'soon'
                ? () => handleSnooze(item.friend.id)
                : undefined
            }
            onGratitude={() => router.push(`/add-gratitude?friendId=${item.friend.id}` as any)}
          />
        )}
        ListEmptyComponent={
          dashboard.length === 0 ? (
            <View style={{ gap: spacing.md, paddingTop: spacing.xl }}>
              <EmptyState
                icon="sparkles-outline"
                title="Keep your people close"
                message="Add a friend and Keepsake will gently remind you when it's been a while."
                actionLabel="Add your first friend"
                onAction={() => router.push('/friend/edit')}
              />
              <Pressable
                onPress={() => router.push('/import-contacts' as any)}
                accessibilityRole="button"
                style={[
                  styles.importLink,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderRadius: radius.pill,
                    paddingVertical: spacing.sm + 2,
                    paddingHorizontal: spacing.lg,
                  },
                ]}
              >
                <Ionicons
                  name="people"
                  size={16}
                  color={colors.primary}
                  style={{ marginRight: spacing.xs }}
                />
                <ThemedText variant="smallStrong" color="primary">
                  Or import from your contacts
                </ThemedText>
              </Pressable>
            </View>
          ) : filter !== 'all' ? (
            <View style={{ paddingTop: spacing.lg }}>
              <EmptyState
                icon={EMPTY_FILTER[filter].icon}
                title={EMPTY_FILTER[filter].title}
                message={EMPTY_FILTER[filter].message}
                actionLabel="Show everyone"
                onAction={() => setFilter('all')}
              />
            </View>
          ) : null
        }
      />

      {dashboard.length > 0 ? (
        <Fab label="Log a moment" icon="add" onPress={() => router.push('/log-interaction')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: 'row',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clear: {
    marginBottom: 8,
  },
  importLink: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
  },
});
