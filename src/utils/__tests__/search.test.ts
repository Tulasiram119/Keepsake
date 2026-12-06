import type { Friend, GratitudeEntry, Interaction } from '@/types/models';
import {
  buildFriendSearchIndex,
  excerpt,
  highlightParts,
  matchFriend,
  searchTerms,
} from '@/utils/search';

const ts = '2026-10-01T10:00:00.000Z';
const priya: Friend = {
  id: 'p',
  name: 'Priya Sharma',
  phone: '+1 (555) 123-4567',
  group: 'College',
  notes: 'Loves filter coffee and long walks. Two kids, Anu and Dev.',
  importantDates: [{ id: 'a', label: 'Wedding anniversary', date: '2020-10-20', yearly: true }],
  createdAt: ts,
  updatedAt: ts,
};
const jose: Friend = { id: 'j', name: 'José Álvarez', createdAt: ts, updatedAt: ts };
const moment: Interaction = {
  id: 'i',
  friendId: 'p',
  type: 'met',
  date: ts,
  note: 'Talked about her pottery class',
  createdAt: ts,
  updatedAt: ts,
};
const thanks: GratitudeEntry = {
  id: 'g',
  text: 'Drove two hours to help me move',
  date: ts,
  friendIds: ['p'],
  createdAt: ts,
  updatedAt: ts,
};

const index = buildFriendSearchIndex([priya, jose], [moment], [thanks]);
const find = (id: string, q: string) => matchFriend(index.get(id), searchTerms(q));

describe('friend search', () => {
  it('matches names without a snippet', () => {
    expect(find('p', 'priya')).toEqual({});
  });

  it('finds notes, moments, gratitude, groups and important dates, saying where', () => {
    expect(find('p', 'kids')?.field).toBe('Notes');
    expect(find('p', 'pottery')).toEqual({ field: 'Met', snippet: 'Talked about her pottery class' });
    expect(find('p', 'move')?.field).toBe('Grateful for');
    expect(find('p', 'college')?.field).toBe('Group');
    expect(find('p', 'anniversary')?.field).toBe('Date');
  });

  it('needs every word to match somewhere', () => {
    expect(find('p', 'coffee pottery')).toBeDefined();
    expect(find('p', 'coffee tennis')).toBeUndefined();
  });

  it('matches phone digits regardless of formatting', () => {
    expect(find('p', '5551234')?.field).toBe('Phone');
  });

  it('ignores accents and case', () => {
    expect(find('j', 'jose alvarez')).toEqual({});
  });
});

describe('excerpt', () => {
  it('cuts long text around the match', () => {
    const text = `${'a '.repeat(40)}needle${' b'.repeat(40)}`;
    const out = excerpt(text, 'needle', 10);
    expect(out.startsWith('…')).toBe(true);
    expect(out.endsWith('…')).toBe(true);
    expect(out).toContain('needle');
  });
});

describe('highlightParts', () => {
  it('marks every occurrence of every word', () => {
    expect(highlightParts('Coffee with Priya, more coffee', ['coffee', 'priya'])).toEqual([
      { text: 'Coffee', match: true },
      { text: ' with ', match: false },
      { text: 'Priya', match: true },
      { text: ', more ', match: false },
      { text: 'coffee', match: true },
    ]);
  });

  it('highlights accented text', () => {
    expect(highlightParts('José', ['jose'])).toEqual([{ text: 'José', match: true }]);
  });
});
