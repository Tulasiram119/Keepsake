import { EMPTY_DATA } from '@/store/defaults';
import { useAppStore } from '@/store';

const actions = () => useAppStore.getState();

beforeEach(() => {
  useAppStore.setState({ ...EMPTY_DATA });
  jest.useFakeTimers({ now: new Date('2026-10-07T10:00:00.000Z') });
});
afterEach(() => jest.useRealTimers());

describe('friends', () => {
  it('adds a friend with id, timestamps and tidied fields', () => {
    const f = actions().addFriend({ name: '  Ravi  ', phone: ' ', group: 'college ' });
    expect(f.id).toMatch(/[0-9a-f-]{36}/);
    expect(f).toMatchObject({ name: 'Ravi', group: 'college', createdAt: '2026-10-07T10:00:00.000Z' });
    expect(f.phone).toBeUndefined();
    expect(actions().friends).toHaveLength(1);
  });

  it('updates and bumps updatedAt', () => {
    const f = actions().addFriend({ name: 'Ravi' });
    jest.setSystemTime(new Date('2026-10-08T10:00:00.000Z'));
    actions().updateFriend(f.id, { repeatEveryDays: 14 });
    expect(actions().friends[0]).toMatchObject({ repeatEveryDays: 14, updatedAt: '2026-10-08T10:00:00.000Z' });
  });

  it('archives and sets planned contact', () => {
    const f = actions().addFriend({ name: 'Ravi' });
    actions().setArchived(f.id, true);
    actions().setPlannedContact(f.id, { at: '2026-10-10T12:00:00.000Z', type: 'called' });
    expect(actions().friends[0]).toMatchObject({ archived: true, nextPlanned: { type: 'called' } });
    actions().setPlannedContact(f.id, undefined);
    expect(actions().friends[0].nextPlanned).toBeUndefined();
  });

  it('snoozes a friend, skips cycle, and clears snooze', () => {
    const f = actions().addFriend({ name: 'Ravi', repeatEveryDays: 7 });
    expect(actions().friends[0].snoozedUntil).toBeUndefined();

    actions().snoozeFriend(f.id, 3);
    expect(actions().friends[0].snoozedUntil).toBe('2026-10-10T10:00:00.000Z');

    actions().clearSnooze(f.id);
    expect(actions().friends[0].snoozedUntil).toBeUndefined();

    actions().skipCycle(f.id);
    expect(actions().friends[0].snoozedUntil).toBe('2026-10-14T10:00:00.000Z');
  });

  it('clears snooze when logging an interaction', () => {
    const f = actions().addFriend({ name: 'Ravi', repeatEveryDays: 7 });
    actions().snoozeFriend(f.id, 3);
    expect(actions().friends[0].snoozedUntil).toBeDefined();

    actions().logInteraction({ friendId: f.id, type: 'called', date: '2026-10-07T10:00:00.000Z' });
    expect(actions().friends[0].snoozedUntil).toBeUndefined();
  });

  it('deleteFriend removes interactions and unlinks gratitude atomically', () => {
    const ravi = actions().addFriend({ name: 'Ravi' });
    const asha = actions().addFriend({ name: 'Asha' });
    actions().logInteraction({ friendId: ravi.id, type: 'met', date: '2026-10-01T10:00:00.000Z' });
    actions().logInteraction({ friendId: asha.id, type: 'called', date: '2026-10-02T10:00:00.000Z' });
    const solo = actions().addGratitude({ text: 'Helped me move', date: '2026-10-01T10:00:00.000Z', friendIds: [ravi.id] });
    const both = actions().addGratitude({ text: 'Road trip', date: '2026-10-01T10:00:00.000Z', friendIds: [ravi.id, asha.id] });

    actions().deleteFriend(ravi.id);

    const s = actions();
    expect(s.friends.map((f) => f.name)).toEqual(['Asha']);
    expect(s.interactions.map((i) => i.friendId)).toEqual([asha.id]);
    expect(s.gratitude.find((g) => g.id === solo.id)?.friendIds).toEqual([]);
    expect(s.gratitude.find((g) => g.id === both.id)?.friendIds).toEqual([asha.id]);
  });
});

describe('interactions', () => {
  it('logs, edits and deletes', () => {
    const f = actions().addFriend({ name: 'Ravi' });
    const i = actions().logInteraction({ friendId: f.id, type: 'texted', date: '2026-10-05T10:00:00.000Z', note: '  hi ' });
    expect(i.note).toBe('hi');
    actions().updateInteraction(i.id, { type: 'called', note: '' });
    expect(actions().interactions[0]).toMatchObject({ type: 'called', note: undefined });
    actions().deleteInteraction(i.id);
    expect(actions().interactions).toEqual([]);
  });

  it('clears the planned contact when logging on or after its day', () => {
    const f = actions().addFriend({ name: 'Ravi' });
    actions().setPlannedContact(f.id, { at: '2026-10-07T18:00:00.000Z', type: 'called' });
    actions().logInteraction({ friendId: f.id, type: 'texted', date: '2026-10-05T10:00:00.000Z' });
    expect(actions().friends[0].nextPlanned).toBeDefined();
    actions().logInteraction({ friendId: f.id, type: 'called', date: '2026-10-07T09:00:00.000Z' });
    expect(actions().friends[0].nextPlanned).toBeUndefined();
  });
});

describe('gratitude', () => {
  it('adds with trimmed text and de-duplicated friends, edits and deletes', () => {
    const g = actions().addGratitude({ text: ' Sunny walk ', date: '2026-10-07T10:00:00.000Z', friendIds: ['x', 'x'], tag: ' ' });
    expect(g).toMatchObject({ text: 'Sunny walk', friendIds: ['x'], tag: undefined });
    actions().updateGratitude(g.id, { text: 'Sunny morning walk', tag: 'nature' });
    expect(actions().gratitude[0]).toMatchObject({ text: 'Sunny morning walk', tag: 'nature' });
    actions().deleteGratitude(g.id);
    expect(actions().gratitude).toEqual([]);
  });
});

describe('settings & persistence', () => {
  it('defaults the daily prompt off and updates settings', () => {
    expect(actions().settings.dailyPromptEnabled).toBe(false);
    actions().updateSettings({ theme: 'warm-dark' });
    expect(actions().settings.theme).toBe('warm-dark');
  });

  it('persists data but not hasHydrated', () => {
    const { partialize, name, version } = useAppStore.persist.getOptions();
    expect(name).toBe('keepsake-store');
    expect(version).toBe(1);
    const persisted = partialize!(useAppStore.getState()) as Record<string, unknown>;
    expect(Object.keys(persisted).sort()).toEqual(['friends', 'gratitude', 'interactions', 'settings']);
  });
});

describe('recurring plans', () => {
  it('moves a recurring plan to its next occurrence when the catch-up is logged', () => {
    const f = actions().addFriend({ name: 'Mum' });
    actions().setPlannedContact(f.id, { at: '2026-10-07T17:00:00.000Z', type: 'called', repeat: 'weekly' });
    actions().logInteraction({ friendId: f.id, type: 'called', date: '2026-10-07T17:30:00.000Z' });
    expect(actions().friends[0].nextPlanned).toEqual({
      at: '2026-10-14T17:00:00.000Z',
      type: 'called',
      repeat: 'weekly',
    });
  });

  it('rolls passed recurring plans forward and reports whether anything moved', () => {
    const f = actions().addFriend({ name: 'Mum' });
    actions().setPlannedContact(f.id, { at: '2026-09-23T17:00:00.000Z', type: 'called', repeat: 'biweekly' });
    expect(actions().rollRecurringPlans(new Date('2026-10-07T10:00:00.000Z'))).toBe(true);
    expect(actions().friends[0].nextPlanned?.at).toBe('2026-10-07T17:00:00.000Z');
    expect(actions().rollRecurringPlans(new Date('2026-10-07T10:00:00.000Z'))).toBe(false);
  });
});

describe('undo delete', () => {
  it('restores a deleted friend in place with their moments and gratitude links', () => {
    const a = actions().addFriend({ name: 'A' });
    const b = actions().addFriend({ name: 'B' });
    actions().addFriend({ name: 'C' });
    actions().logInteraction({ friendId: b.id, type: 'met', date: '2026-10-06T10:00:00.000Z' });
    const g = actions().addGratitude({ text: 'Thanks', date: '2026-10-06T10:00:00.000Z', friendIds: [a.id, b.id] });

    const deleted = actions().deleteFriend(b.id)!;
    expect(actions().friends.map((f) => f.name)).toEqual(['A', 'C']);
    expect(actions().interactions).toHaveLength(0);
    expect(actions().gratitude[0].friendIds).toEqual([a.id]);

    actions().restoreFriend(deleted);
    expect(actions().friends.map((f) => f.name)).toEqual(['A', 'B', 'C']);
    expect(actions().interactions).toHaveLength(1);
    expect(actions().gratitude.find((x) => x.id === g.id)?.friendIds).toEqual([a.id, b.id]);

    // Restoring twice changes nothing.
    actions().restoreFriend(deleted);
    expect(actions().friends).toHaveLength(3);
  });

  it('restores a deleted moment and gratitude note', () => {
    const f = actions().addFriend({ name: 'A' });
    const i = actions().logInteraction({ friendId: f.id, type: 'called', date: '2026-10-06T10:00:00.000Z' });
    const g = actions().addGratitude({ text: 'Thanks', date: '2026-10-06T10:00:00.000Z', friendIds: [f.id] });

    const removedMoment = actions().deleteInteraction(i.id)!;
    const removedNote = actions().deleteGratitude(g.id)!;
    expect(actions().interactions).toHaveLength(0);
    expect(actions().gratitude).toHaveLength(0);

    actions().restoreInteraction(removedMoment);
    actions().restoreGratitude(removedNote);
    expect(actions().interactions).toEqual([i]);
    expect(actions().gratitude).toEqual([g]);
  });

  it('does not restore a moment whose friend has since been deleted', () => {
    const f = actions().addFriend({ name: 'A' });
    const i = actions().logInteraction({ friendId: f.id, type: 'called', date: '2026-10-06T10:00:00.000Z' });
    const removed = actions().deleteInteraction(i.id)!;
    actions().deleteFriend(f.id);
    actions().restoreInteraction(removed);
    expect(actions().interactions).toHaveLength(0);
  });
});

describe('duplicate groups', () => {
  it('saves a typed group with the spelling friends already use', () => {
    actions().addFriend({ name: 'A', group: 'Work' });
    const b = actions().addFriend({ name: 'B', group: 'work ' });
    expect(b.group).toBe('Work');
    const c = actions().addFriend({ name: 'C' });
    actions().updateFriend(c.id, { group: 'WORK' });
    expect(actions().friends.find((x) => x.id === c.id)?.group).toBe('Work');
  });

  it('merges stored duplicates', () => {
    useAppStore.setState({
      friends: [
        { id: 'a', name: 'A', group: 'family', createdAt: 't', updatedAt: 't' },
        { id: 'b', name: 'B', group: 'Family', createdAt: 't', updatedAt: 't' },
        { id: 'c', name: 'C', group: 'Family', createdAt: 't', updatedAt: 't' },
      ],
    });
    actions().normalizeGroups();
    expect(actions().friends.map((f) => f.group)).toEqual(['Family', 'Family', 'Family']);
  });
});
