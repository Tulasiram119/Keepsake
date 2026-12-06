import { addDays } from 'date-fns';

import type { Friend, FriendInput, ID, Interaction, PlannedContact } from '@/types/models';
import { newId } from '@/utils/id';
import { canonicalGroupNames, groupKey, withCanonicalGroups } from '@/utils/derived';
import { rolledPlan } from '@/utils/plans';

import type { SliceCreator } from './types';

/** Everything deleteFriend removed, so restoreFriend can put it back. */
export interface DeletedFriend {
  friend: Friend;
  /** Where the friend sat in the list, to restore them in place. */
  index: number;
  interactions: Interaction[];
  /** Gratitude notes the friend was linked to. */
  gratitudeIds: ID[];
}

export interface FriendsSlice {
  friends: Friend[];
  addFriend: (input: FriendInput) => Friend;
  updateFriend: (id: ID, patch: Partial<FriendInput>) => void;
  setArchived: (id: ID, archived: boolean) => void;
  setPlannedContact: (id: ID, planned: PlannedContact | undefined) => void;
  snoozeFriend: (id: ID, days: number) => void;
  skipCycle: (id: ID) => void;
  clearSnooze: (id: ID) => void;
  deleteFriend: (id: ID) => DeletedFriend | undefined;
  restoreFriend: (deleted: DeletedFriend) => void;
  /** Moves recurring plans whose day has passed to their next occurrence. Returns true if any moved. */
  rollRecurringPlans: (now?: Date) => boolean;
  /** Merges groups that differ only in case, spacing or accents into one spelling. */
  normalizeGroups: () => void;
}

/** A typed group spelled the way existing friends (other than `selfId`) already spell it. */
function matchExistingGroup(group: string | undefined, friends: Friend[], selfId?: ID) {
  if (!group) return group;
  const names = canonicalGroupNames(friends.filter((f) => f.id !== selfId));
  return names.get(groupKey(group)) ?? group;
}

const TEXT_FIELDS = ['name', 'photoUri', 'phone', 'birthday', 'howWeMet', 'notes', 'group'] as const;

/** Trims text fields; blank optional fields become undefined. */
function tidy<T extends Partial<FriendInput>>(input: T): T {
  const out: Record<string, unknown> = { ...input };
  for (const key of TEXT_FIELDS) {
    const value = out[key];
    if (typeof value === 'string') {
      const trimmed = value.trim();
      out[key] = trimmed === '' && key !== 'name' ? undefined : trimmed;
    }
  }
  return out as T;
}

export const createFriendsSlice: SliceCreator<FriendsSlice> = (set, get) => ({
  friends: [],

  addFriend: (input) => {
    const now = new Date().toISOString();
    const clean = tidy(input);
    const friend: Friend = {
      ...clean,
      group: matchExistingGroup(clean.group, get().friends),
      id: newId(),
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ friends: [...s.friends, friend] }));
    return friend;
  },

  updateFriend: (id, patch) => {
    const now = new Date().toISOString();
    const clean = tidy(patch);
    if (clean.group) clean.group = matchExistingGroup(clean.group, get().friends, id);
    set((s) => ({
      friends: s.friends.map((f) => (f.id === id ? { ...f, ...clean, updatedAt: now } : f)),
    }));
  },

  setArchived: (id, archived) => get().updateFriend(id, { archived }),

  setPlannedContact: (id, planned) => get().updateFriend(id, { nextPlanned: planned }),

  snoozeFriend: (id, days) => {
    const until = addDays(new Date(), days).toISOString();
    get().updateFriend(id, { snoozedUntil: until });
  },

  skipCycle: (id) => {
    const friend = get().friends.find((f) => f.id === id);
    const interval = friend?.repeatEveryDays ?? 7;
    const until = addDays(new Date(), interval).toISOString();
    get().updateFriend(id, { snoozedUntil: until });
  },

  clearSnooze: (id) => {
    get().updateFriend(id, { snoozedUntil: undefined });
  },

  rollRecurringPlans: (now = new Date()) => {
    const stamp = now.toISOString();
    let changed = false;
    const friends = get().friends.map((f) => {
      const rolled = f.nextPlanned ? rolledPlan(f.nextPlanned, now) : undefined;
      if (!rolled) return f;
      changed = true;
      return { ...f, nextPlanned: rolled, updatedAt: stamp };
    });
    if (changed) set({ friends });
    return changed;
  },

  normalizeGroups: () => {
    const before = get().friends;
    const after = withCanonicalGroups(before, new Date().toISOString());
    if (after.some((f, i) => f !== before[i])) set({ friends: after });
  },

  deleteFriend: (id) => {
    const state = get();
    const index = state.friends.findIndex((f) => f.id === id);
    if (index < 0) return undefined;
    const deleted: DeletedFriend = {
      friend: state.friends[index],
      index,
      interactions: state.interactions.filter((i) => i.friendId === id),
      gratitudeIds: state.gratitude.filter((g) => g.friendIds.includes(id)).map((g) => g.id),
    };
    const now = new Date().toISOString();
    set((s) => ({
      friends: s.friends.filter((f) => f.id !== id),
      interactions: s.interactions.filter((i) => i.friendId !== id),
      gratitude: s.gratitude.map((g) =>
        g.friendIds.includes(id)
          ? { ...g, friendIds: g.friendIds.filter((x) => x !== id), updatedAt: now }
          : g,
      ),
    }));
    return deleted;
  },

  restoreFriend: ({ friend, index, interactions, gratitudeIds }) => {
    const now = new Date().toISOString();
    const linked = new Set(gratitudeIds);
    set((s) => {
      if (s.friends.some((f) => f.id === friend.id)) return {};
      const friends = [...s.friends];
      friends.splice(Math.min(index, friends.length), 0, friend);
      const have = new Set(s.interactions.map((i) => i.id));
      return {
        friends,
        interactions: [...s.interactions, ...interactions.filter((i) => !have.has(i.id))],
        gratitude: s.gratitude.map((g) =>
          linked.has(g.id) && !g.friendIds.includes(friend.id)
            ? { ...g, friendIds: [...g.friendIds, friend.id], updatedAt: now }
            : g,
        ),
      };
    });
  },
});
