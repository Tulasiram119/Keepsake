import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';

import type { ID, Interaction, InteractionInput } from '@/types/models';
import { newId } from '@/utils/id';
import { nextPlanOccurrence } from '@/utils/plans';

import type { SliceCreator } from './types';

export interface InteractionsSlice {
  interactions: Interaction[];
  logInteraction: (input: InteractionInput) => Interaction;
  updateInteraction: (id: ID, patch: Partial<InteractionInput>) => void;
  /** Removes a moment and returns it, so it can be restored. */
  deleteInteraction: (id: ID) => Interaction | undefined;
  restoreInteraction: (interaction: Interaction) => void;
}

const tidyNote = (note: string | undefined) => note?.trim() || undefined;

export const createInteractionsSlice: SliceCreator<InteractionsSlice> = (set, get) => ({
  interactions: [],

  logInteraction: (input) => {
    const now = new Date().toISOString();
    const interaction: Interaction = {
      ...input,
      note: tidyNote(input.note),
      id: newId(),
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({
      interactions: [...s.interactions, interaction],
      friends: s.friends.map((f) => {
        if (f.id !== input.friendId) return f;
        const plan = f.nextPlanned;
        const fulfilsPlan =
          plan && differenceInCalendarDays(parseISO(input.date), parseISO(plan.at)) >= 0;
        // A recurring plan moves to its next occurrence after this moment; a one-off one ends.
        const nextPlanned =
          plan && fulfilsPlan
            ? plan.repeat
              ? {
                  at: nextPlanOccurrence(
                    parseISO(plan.at),
                    plan.repeat,
                    addDays(parseISO(input.date), 1),
                  ).toISOString(),
                  type: plan.type,
                  repeat: plan.repeat,
                }
              : undefined
            : plan;
        return {
          ...f,
          snoozedUntil: undefined,
          nextPlanned,
          updatedAt: now,
        };
      }),
    }));
    return interaction;
  },

  updateInteraction: (id, patch) => {
    const now = new Date().toISOString();
    set((s) => ({
      interactions: s.interactions.map((i) =>
        i.id === id
          ? {
              ...i,
              ...patch,
              ...('note' in patch ? { note: tidyNote(patch.note) } : {}),
              updatedAt: now,
            }
          : i,
      ),
    }));
  },

  deleteInteraction: (id) => {
    const removed = get().interactions.find((i) => i.id === id);
    if (removed) set((s) => ({ interactions: s.interactions.filter((i) => i.id !== id) }));
    return removed;
  },

  restoreInteraction: (interaction) =>
    set((s) =>
      s.interactions.some((i) => i.id === interaction.id) ||
      !s.friends.some((f) => f.id === interaction.friendId)
        ? {}
        : { interactions: [...s.interactions, interaction] },
    ),
});
