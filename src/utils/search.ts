import type { Friend, GratitudeEntry, ID, Interaction } from '@/types/models';
import { INTERACTION_META } from '@/utils/interaction-meta';

/** Lower-case and strip accents, so "José" matches "jose". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Search words from a query; empty when there's nothing to search for. */
export function searchTerms(query: string): string[] {
  return normalize(query).split(/\s+/).filter(Boolean);
}

export interface SearchMatch {
  /** Where the match was found, e.g. "Notes" or "Moment"; undefined for the name. */
  field?: string;
  /** A short excerpt around the match, for showing under the name. */
  snippet?: string;
}

interface Field {
  label?: string;
  text: string;
}

/** Everything searchable about one friend, gathered once per data change. */
export type FriendSearchIndex = Map<ID, Field[]>;

export function buildFriendSearchIndex(
  friends: Friend[],
  interactions: Interaction[],
  gratitude: GratitudeEntry[],
): FriendSearchIndex {
  const index: FriendSearchIndex = new Map();
  for (const f of friends) {
    const fields: Field[] = [{ text: f.name }];
    if (f.group) fields.push({ label: 'Group', text: f.group });
    if (f.phone) fields.push({ label: 'Phone', text: f.phone });
    if (f.howWeMet) fields.push({ label: 'How we met', text: f.howWeMet });
    if (f.notes) fields.push({ label: 'Notes', text: f.notes });
    for (const d of f.importantDates ?? []) fields.push({ label: 'Date', text: d.label });
    index.set(f.id, fields);
  }
  for (const i of interactions) {
    if (i.note) {
      index.get(i.friendId)?.push({ label: INTERACTION_META[i.type].past, text: i.note });
    }
  }
  for (const g of gratitude) {
    for (const id of g.friendIds) index.get(id)?.push({ label: 'Grateful for', text: g.text });
  }
  return index;
}

const digits = (s: string) => s.replace(/\D/g, '');

function fieldHas(field: Field, term: string): boolean {
  if (normalize(field.text).includes(term)) return true;
  // "5551234" finds "+1 (555) 123-4567".
  return field.label === 'Phone' && digits(term).length >= 3 && digits(field.text).includes(digits(term));
}

/** About `radius` characters either side of the first match, with ellipses where cut. */
export function excerpt(text: string, term: string, radius = 40): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const at = normalize(flat).indexOf(term);
  if (at < 0 || flat.length <= radius * 2) return flat;
  const start = Math.max(0, at - radius);
  const end = Math.min(flat.length, at + term.length + radius);
  return `${start > 0 ? '…' : ''}${flat.slice(start, end).trim()}${end < flat.length ? '…' : ''}`;
}

/**
 * Whether a friend matches every search word somewhere in what you know about
 * them. Returns where the first word was found, preferring the name.
 */
export function matchFriend(
  fields: Field[] | undefined,
  terms: string[],
): SearchMatch | undefined {
  if (!fields || terms.length === 0) return undefined;
  if (!terms.every((t) => fields.some((f) => fieldHas(f, t)))) return undefined;
  const first = fields.find((f) => fieldHas(f, terms[0]))!;
  if (!first.label) return {};
  return { field: first.label, snippet: excerpt(first.text, terms[0]) };
}

/** Splits `text` into plain and matching parts, for highlighting search words. */
export function highlightParts(text: string, terms: string[]): { text: string; match: boolean }[] {
  const norm = normalize(text);
  // Highlight positions only line up when normalising keeps the length; otherwise show it plain.
  if (terms.length === 0 || norm.length !== text.length) return [{ text, match: false }];
  const marks = new Array<boolean>(text.length).fill(false);
  for (const t of terms) {
    let from = 0;
    for (let at = norm.indexOf(t, from); at >= 0; at = norm.indexOf(t, from)) {
      for (let k = at; k < at + t.length && k < marks.length; k++) marks[k] = true;
      from = at + t.length;
    }
  }
  const parts: { text: string; match: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1];
    if (last && last.match === marks[i]) last.text += text[i];
    else parts.push({ text: text[i], match: marks[i] });
  }
  return parts;
}
