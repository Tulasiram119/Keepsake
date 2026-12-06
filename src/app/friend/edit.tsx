import { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { Avatar } from '@/components/avatar';
import { BirthdayField } from '@/components/birthday-field';
import { ImportantDatesEditor } from '@/components/important-dates-editor';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { syncAllNotifications } from '@/services/notifications';
import { pickFriendPhotoAsync } from '@/services/photos';
import { useAppStore } from '@/store';
import { appActions, useFriend, useFriends } from '@/store/hooks';
import { useTheme } from '@/theme/use-theme';
import type { ImportantDate } from '@/types/models';
import { confirm } from '@/utils/confirm';
import { isValidBirthday } from '@/utils/dates';
import { collectGroups } from '@/utils/derived';
import { haptics } from '@/utils/haptics';
import { showToast } from '@/utils/toast';

export default function FriendEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const friends = useFriends();
  const existing = useFriend(id);
  const { spacing } = useTheme();

  const isEditing = Boolean(id && existing);

  const [name, setName] = useState(existing?.name ?? '');
  const [photoUri, setPhotoUri] = useState<string | undefined>(existing?.photoUri);
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [birthday, setBirthday] = useState(existing?.birthday ?? '');
  const [group, setGroup] = useState(existing?.group ?? '');
  const [howWeMet, setHowWeMet] = useState(existing?.howWeMet ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [importantDates, setImportantDates] = useState<ImportantDate[]>(
    existing?.importantDates ?? [],
  );

  const existingRepeat = existing?.repeatEveryDays;
  const initialChip =
    existingRepeat === undefined
      ? 'none'
      : [7, 14, 30].includes(existingRepeat)
        ? String(existingRepeat)
        : 'custom';

  const [repeatMode, setRepeatMode] = useState<string>(initialChip);
  const [customDays, setCustomDays] = useState<string>(
    initialChip === 'custom' && existingRepeat ? String(existingRepeat) : '',
  );

  const existingGroups = collectGroups(friends);

  // Validation
  const trimmedName = name.trim();
  const birthdayTrimmed = birthday.trim();
  // The picker only produces valid values; an unreadable legacy value is kept as-is unless cleared.
  const birthdayToSave =
    birthdayTrimmed === ''
      ? undefined
      : isValidBirthday(birthdayTrimmed)
        ? birthdayTrimmed
        : existing?.birthday;

  let repeatDaysVal: number | undefined;
  let customDaysError: string | undefined;

  if (repeatMode === 'none') {
    repeatDaysVal = undefined;
  } else if (['7', '14', '30'].includes(repeatMode)) {
    repeatDaysVal = Number(repeatMode);
  } else if (repeatMode === 'custom') {
    const parsed = parseInt(customDays.trim(), 10);
    if (!customDays.trim() || isNaN(parsed) || parsed <= 0) {
      customDaysError = 'Enter a number of days';
    } else {
      repeatDaysVal = parsed;
    }
  }

  const canSave = trimmedName.length > 0 && !customDaysError;

  const handlePickPhoto = async (source: 'library' | 'camera') => {
    const res = await pickFriendPhotoAsync(source);
    if (res.status === 'denied') {
      Alert.alert(
        'Permission needed',
        source === 'camera'
          ? 'Please allow camera access in your device settings to take a photo.'
          : 'Please allow photo library access in your device settings to choose a photo.',
      );
      return;
    }
    if (res.status === 'ok') {
      setPhotoUri(res.uri);
    }
  };

  const handleSave = () => {
    if (!canSave) return;
    haptics.success();

    const data = {
      name: trimmedName,
      photoUri,
      phone: phone.trim() || undefined,
      birthday: birthdayToSave,
      group: group.trim() || undefined,
      howWeMet: howWeMet.trim() || undefined,
      notes: notes.trim() || undefined,
      repeatEveryDays: repeatDaysVal,
      importantDates: importantDates.length > 0 ? importantDates : undefined,
    };

    if (isEditing && id) {
      appActions().updateFriend(id, data);
      void syncAllNotifications(useAppStore.getState());
      router.back();
    } else {
      const created = appActions().addFriend(data);
      void syncAllNotifications(useAppStore.getState());
      router.replace(`/friend/${created.id}`);
    }
  };

  const handleArchiveToggle = () => {
    if (!id || !existing) return;
    appActions().setArchived(id, !existing.archived);
    void syncAllNotifications(useAppStore.getState());
    router.back();
  };

  const handleDelete = async () => {
    if (!id || !existing) return;
    const ok = await confirm({
      title: `Delete ${existing.name}?`,
      message:
        'Their logged moments will be removed. Gratitude notes stay in your journal. You can undo this for a few seconds.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) {
      haptics.warning();
      const deleted = appActions().deleteFriend(id);
      void syncAllNotifications(useAppStore.getState());
      router.dismissTo('/(tabs)/friends');
      if (deleted) {
        showToast({
          icon: 'trash-outline',
          text: `Deleted ${existing.name}`,
          actionLabel: 'Undo',
          onAction: () => {
            appActions().restoreFriend(deleted);
            void syncAllNotifications(useAppStore.getState());
            haptics.success();
          },
        });
      }
    }
  };

  return (
    <Screen scroll padded>
      <ScreenHeader
        title={isEditing ? 'Edit friend' : 'New friend'}
        subtitle={
          isEditing
            ? 'Update relationship details'
            : 'Add someone you want to keep in touch with'
        }
        right={
          <IconButton
            icon="close"
            accessibilityLabel="Close"
            tone="neutral"
            onPress={() => router.back()}
          />
        }
      />

      {/* Photo Picker */}
      <View style={[styles.photoSection, { marginBottom: spacing.lg }]}>
        <Avatar name={trimmedName || '?'} photoUri={photoUri} size={84} />
        <View style={[styles.chipsWrap, { gap: spacing.xs, marginTop: spacing.sm }]}>
          <Chip
            label={photoUri ? 'Change photo' : 'Choose photo'}
            onPress={() => void handlePickPhoto('library')}
          />
          {Platform.OS !== 'web' ? (
            <Chip
              label="Take photo"
              onPress={() => void handlePickPhoto('camera')}
            />
          ) : null}
          {photoUri ? (
            <Chip label="Remove" onPress={() => setPhotoUri(undefined)} />
          ) : null}
        </View>
      </View>

      <TextField
        label="Name *"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Ravi Kumar"
        autoFocus={!isEditing}
      />

      <TextField
        label="Phone"
        value={phone}
        onChangeText={setPhone}
        placeholder="e.g. +1 555 123 4567"
        keyboardType="phone-pad"
      />

      <BirthdayField value={birthday} onChange={setBirthday} />

      <ImportantDatesEditor value={importantDates} onChange={setImportantDates} />

      {/* Group */}
      <View style={{ marginBottom: spacing.md }}>
        <ThemedText
          variant="smallStrong"
          color="textSecondary"
          style={{ marginBottom: spacing.xs }}
        >
          Group
        </ThemedText>
        {existingGroups.length > 0 ? (
          <View
            style={[
              styles.chipsWrap,
              { marginBottom: spacing.sm, gap: spacing.xs },
            ]}
          >
            {existingGroups.map((g) => (
              <Chip
                key={g}
                label={g}
                selected={group.trim().toLowerCase() === g.toLowerCase()}
                onPress={() => setGroup(g)}
              />
            ))}
          </View>
        ) : null}
        <TextField
          label=""
          value={group}
          onChangeText={setGroup}
          placeholder="e.g. College, Work, Family"
        />
      </View>

      {/* Stay in touch cadence */}
      <View style={{ marginBottom: spacing.md }}>
        <ThemedText
          variant="smallStrong"
          color="textSecondary"
          style={{ marginBottom: spacing.xs }}
        >
          Stay in touch every
        </ThemedText>
        <View style={[styles.chipsWrap, { gap: spacing.xs }]}>
          <Chip
            label="None"
            selected={repeatMode === 'none'}
            onPress={() => setRepeatMode('none')}
          />
          <Chip
            label="7 days"
            selected={repeatMode === '7'}
            onPress={() => setRepeatMode('7')}
          />
          <Chip
            label="14 days"
            selected={repeatMode === '14'}
            onPress={() => setRepeatMode('14')}
          />
          <Chip
            label="30 days"
            selected={repeatMode === '30'}
            onPress={() => setRepeatMode('30')}
          />
          <Chip
            label="Custom"
            selected={repeatMode === 'custom'}
            onPress={() => setRepeatMode('custom')}
          />
        </View>

        {repeatMode === 'custom' ? (
          <View style={{ marginTop: spacing.sm }}>
            <TextField
              label="Days between contacts"
              value={customDays}
              onChangeText={setCustomDays}
              placeholder="e.g. 21"
              keyboardType="number-pad"
              error={customDaysError}
            />
          </View>
        ) : null}
      </View>

      <TextField
        label="How we met"
        value={howWeMet}
        onChangeText={setHowWeMet}
        placeholder="e.g. Design meetup in Austin"
      />

      <TextField
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="Favorite books, coffee preference, kids' names..."
        multiline
        numberOfLines={3}
      />

      <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
        <Button
          label={isEditing ? 'Save changes' : 'Add friend'}
          onPress={handleSave}
          disabled={!canSave}
          variant="primary"
        />

        {isEditing && existing ? (
          <>
            <Button
              label={existing.archived ? 'Unarchive friend' : 'Archive friend'}
              onPress={handleArchiveToggle}
              variant="secondary"
            />
            <Button
              label="Delete friend"
              onPress={handleDelete}
              variant="danger"
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photoSection: {
    alignItems: 'center',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
