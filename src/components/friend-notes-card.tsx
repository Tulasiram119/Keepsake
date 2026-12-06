import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from './button';
import { Card } from './card';
import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import { firstName } from '@/utils/derived';
import { haptics } from '@/utils/haptics';

export interface FriendNotesCardProps {
  name: string;
  notes?: string;
  onSave: (notes: string) => void;
}

/** Your own free-hand words about a friend, shown and edited in place on their profile. */
export function FriendNotesCard({ name, notes, onSave }: FriendNotesCardProps) {
  const { colors, fonts, radius, spacing, typeScale } = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(notes ?? '');

  const startEditing = () => {
    haptics.tap();
    setDraft(notes ?? '');
    setEditing(true);
  };

  const save = () => {
    haptics.success();
    onSave(draft);
    setEditing(false);
  };

  const header = (
    <View style={[styles.header, { marginBottom: spacing.xs }]}>
      <Ionicons name="create-outline" size={15} color={colors.primary} />
      <ThemedText variant="smallStrong" color="textSecondary" style={{ flex: 1, marginLeft: 6 }}>
        About {firstName(name)}
      </ThemedText>
      {!editing && notes ? (
        <ThemedText variant="smallStrong" color="primary">
          Edit
        </ThemedText>
      ) : null}
    </View>
  );

  if (editing) {
    return (
      <Card tone="surface" style={{ marginBottom: spacing.md }}>
        {header}
        <TextInput
          value={draft}
          onChangeText={setDraft}
          multiline
          autoFocus
          placeholder="Their interests, family, what makes them laugh, things to remember…"
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: colors.border,
              backgroundColor: colors.background,
              borderRadius: radius.sm,
              padding: spacing.sm,
              fontFamily: fonts.body,
              fontSize: typeScale.body,
            },
          ]}
        />
        <View style={[styles.actions, { gap: spacing.sm, marginTop: spacing.sm }]}>
          <Button label="Cancel" variant="ghost" onPress={() => setEditing(false)} />
          <Button label="Save notes" variant="primary" onPress={save} />
        </View>
      </Card>
    );
  }

  return (
    <Card
      tone={notes ? 'surface' : 'surfaceAlt'}
      onPress={startEditing}
      accessibilityRole="button"
      accessibilityLabel={notes ? `Notes about ${name}. Edit` : `Add notes about ${name}`}
      style={{ marginBottom: spacing.md }}
    >
      {header}
      {notes ? (
        <ThemedText variant="body">{notes}</ThemedText>
      ) : (
        <ThemedText variant="body" color="textSecondary">
          Tap to write what {firstName(name)} is like in your own words.
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    minHeight: 120,
    borderWidth: 1,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
