import { useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { FriendRow } from '@/components/friend-row';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SearchField } from '@/components/search-field';
import { ThemedText } from '@/components/themed-text';
import { useFriends, useInteractions } from '@/store/hooks';
import { useTheme } from '@/theme/use-theme';
import type { Friend } from '@/types/models';
import { collectGroups, contactStatus, indexLastInteractions } from '@/utils/derived';
import {
  FRIEND_SORT_LABEL,
  type FriendSort,
  NEXT_FRIEND_SORT,
  sortFriends,
} from '@/utils/insights';
import { useNow } from '@/utils/use-now';

export default function FriendsScreen() {
  const friends = useFriends();
  const interactions = useInteractions();
  const { colors, radius, spacing } = useTheme();

  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [sort, setSort] = useState<FriendSort>('name');

  const groups = useMemo(() => collectGroups(friends), [friends]);
  const lastMap = useMemo(() => indexLastInteractions(interactions), [interactions]);
  const now = useNow();

  const activeFriends = useMemo(() => friends.filter((f) => !f.archived), [friends]);
  const archivedFriends = useMemo(() => friends.filter((f) => f.archived), [friends]);

  const filteredFriends = useMemo(() => {
    let list: Friend[];
    if (selectedGroup === 'archived') {
      list = archivedFriends;
    } else if (selectedGroup === 'all') {
      list = activeFriends;
    } else {
      list = activeFriends.filter(
        (f) => f.group?.toLowerCase() === selectedGroup.toLowerCase(),
      );
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((f) => f.name.toLowerCase().includes(q));
    }

    return sortFriends(list, lastMap, sort);
  }, [activeFriends, archivedFriends, selectedGroup, search, lastMap, sort]);

  const subtitle = `${activeFriends.length} ${
    activeFriends.length === 1 ? 'person' : 'people'
  } you care about`;

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
        <ScreenHeader
          eyebrow="Connections"
          title="Friends"
          subtitle={subtitle}
          right={
            <View style={styles.headerActions}>
              <IconButton
                icon="cloud-download-outline"
                accessibilityLabel="Import contacts"
                tone="neutral"
                size={20}
                onPress={() => router.push('/import-contacts' as any)}
              />
              <IconButton
                icon="person-add"
                accessibilityLabel="Add friend"
                tone="primary"
                size={20}
                onPress={() => router.push('/friend/edit')}
              />
            </View>
          }
        />

        <SearchField value={search} onChangeText={setSearch} placeholder="Search friends" />

        {/* Group chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.chipsRow,
            { gap: spacing.xs, paddingBottom: spacing.md },
          ]}
        >
          <Pressable
            onPress={() => setSort((s) => NEXT_FRIEND_SORT[s])}
            accessibilityRole="button"
            accessibilityLabel={`Sort: ${FRIEND_SORT_LABEL[sort]}. Tap to change`}
            style={({ pressed }) => [
              styles.sortButton,
              {
                borderRadius: radius.pill,
                borderColor: colors.border,
                paddingHorizontal: spacing.md,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="swap-vertical" size={15} color={colors.primary} />
            <ThemedText variant="smallStrong" color="primary" style={{ marginLeft: 4 }}>
              {FRIEND_SORT_LABEL[sort]}
            </ThemedText>
          </Pressable>
          <Chip
            label="All"
            selected={selectedGroup === 'all'}
            onPress={() => setSelectedGroup('all')}
          />
          {groups.map((g) => (
            <Chip
              key={g}
              label={g}
              selected={selectedGroup === g}
              onPress={() => setSelectedGroup(g)}
            />
          ))}
          {archivedFriends.length > 0 ? (
            <Chip
              label={`Archived (${archivedFriends.length})`}
              selected={selectedGroup === 'archived'}
              onPress={() => setSelectedGroup('archived')}
            />
          ) : null}
        </ScrollView>
      </View>

      <FlatList
        data={filteredFriends}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: spacing.sm,
          paddingBottom: spacing.xxl,
        }}
        renderItem={({ item }) => (
          <FriendRow
            friend={item}
            last={lastMap.get(item.id)}
            status={item.archived ? 'none' : contactStatus(item, lastMap.get(item.id), now)}
            now={now}
            onPress={() => router.push(`/friend/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          friends.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="Your circle starts here"
              message="Add the people you want to stay close to."
              actionLabel="Add a friend"
              onAction={() => router.push('/friend/edit')}
            />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No friends found"
              message={
                search.trim()
                  ? `No friends matched "${search}".`
                  : 'No friends in this group.'
              }
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});
