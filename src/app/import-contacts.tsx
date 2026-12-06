import { useEffect, useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Contacts from 'expo-contacts';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { syncAllNotifications } from '@/services/notifications';
import { useAppStore } from '@/store';
import { appActions, useFriends } from '@/store/hooks';
import { useTheme } from '@/theme/use-theme';
import { isValidBirthday } from '@/utils/dates';

interface ImportableContact {
  key: string;
  name: string;
  phone?: string;
  birthday?: string;
  photoUri?: string;
  alreadyAdded: boolean;
}

const GROUP_OPTIONS = ['', 'Friends', 'Family', 'Work'] as const;
const CADENCE_OPTIONS = [
  { label: 'No cadence', value: undefined },
  { label: '14 days', value: 14 },
  { label: '30 days', value: 30 },
] as const;

function normalizePhone(phone: string | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function formatContactBirthday(
  b: Contacts.Date | undefined,
): string | undefined {
  if (!b || b.month === undefined || b.day === undefined) return undefined;
  const mm = String(b.month + 1).padStart(2, '0');
  const dd = String(b.day).padStart(2, '0');
  const candidate =
    b.year && b.year > 1900 && b.year < 2100 ? `${b.year}-${mm}-${dd}` : `${mm}-${dd}`;
  return isValidBirthday(candidate) ? candidate : undefined;
}

interface ContactsLoad {
  denied: boolean;
  contacts: ImportableContact[];
}

/** Asks for permission and reads the device contacts, flagging ones already added. */
async function readContacts(
  existingNames: Set<string>,
  existingPhones: Set<string>,
): Promise<ContactsLoad> {
  try {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== 'granted') return { denied: true, contacts: [] };

    const { data } = await Contacts.getContactsAsync({
      fields: [
        Contacts.Fields.Name,
        Contacts.Fields.PhoneNumbers,
        Contacts.Fields.Birthday,
        Contacts.Fields.Image,
      ],
    });

    const mapped: ImportableContact[] = [];
    for (let idx = 0; idx < data.length; idx++) {
      const c = data[idx];
      const name = c.name?.trim();
      if (!name) continue;
      const phone = c.phoneNumbers?.[0]?.number?.trim() || undefined;
      const normPhone = normalizePhone(phone);
      const alreadyAdded =
        existingNames.has(name.toLowerCase()) ||
        (normPhone.length >= 7 && existingPhones.has(normPhone));

      mapped.push({
        key: c.id || `${name}-${idx}`,
        name,
        phone,
        birthday: formatContactBirthday(c.birthday),
        photoUri: c.image?.uri,
        alreadyAdded,
      });
    }

    mapped.sort((a, b) => a.name.localeCompare(b.name));
    return { denied: false, contacts: mapped };
  } catch {
    return { denied: false, contacts: [] };
  }
}

export default function ImportContactsModal() {
  const existingFriends = useFriends();
  const { colors, radius, spacing } = useTheme();

  const [loading, setLoading] = useState(Platform.OS !== 'web');
  const [denied, setDenied] = useState(false);
  const [contacts, setContacts] = useState<ImportableContact[]>([]);
  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [batchGroup, setBatchGroup] = useState<string>('');
  const [batchCadence, setBatchCadence] = useState<number | undefined>(30);

  const existingNames = useMemo(
    () => new Set(existingFriends.map((f) => f.name.trim().toLowerCase())),
    [existingFriends],
  );
  const existingPhones = useMemo(
    () =>
      new Set(
        existingFriends
          .map((f) => normalizePhone(f.phone))
          .filter((p) => p.length >= 7),
      ),
    [existingFriends],
  );

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    void readContacts(existingNames, existingPhones).then((result) => {
      if (cancelled) return;
      setDenied(result.denied);
      setContacts(result.contacts);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [existingNames, existingPhones, reloadKey]);

  const retryLoad = () => {
    setLoading(true);
    setDenied(false);
    setReloadKey((k) => k + 1);
  };

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)),
    );
  }, [contacts, search]);

  const toggleKey = (key: string, alreadyAdded: boolean) => {
    if (alreadyAdded) return;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleImport = () => {
    const toImport = contacts.filter((c) => selectedKeys.has(c.key) && !c.alreadyAdded);
    for (const c of toImport) {
      appActions().addFriend({
        name: c.name,
        phone: c.phone,
        birthday: c.birthday,
        photoUri: c.photoUri,
        group: batchGroup || undefined,
        repeatEveryDays: batchCadence,
      });
    }
    void syncAllNotifications(useAppStore.getState());
    router.back();
  };

  if (Platform.OS === 'web') {
    return (
      <Screen padded>
        <ScreenHeader
          title="Import contacts"
          right={
            <IconButton
              icon="close"
              accessibilityLabel="Close"
              tone="neutral"
              onPress={() => router.back()}
            />
          }
        />
        <EmptyState
          icon="phone-portrait-outline"
          title="Available on mobile"
          message="Importing from your device contacts works on iOS and Android."
          actionLabel="Go back"
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
        <ScreenHeader
          eyebrow="Contacts"
          title="Import friends"
          subtitle="Pick people you want to stay close to"
          right={
            <IconButton
              icon="close"
              accessibilityLabel="Close"
              tone="neutral"
              onPress={() => router.back()}
            />
          }
        />

        {!loading && !denied && contacts.length > 0 ? (
          <>
            <TextField
              label=""
              value={search}
              onChangeText={setSearch}
              placeholder="Search contacts"
              clearButtonMode="while-editing"
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.chipsRow,
                { gap: spacing.xs, marginBottom: spacing.xs },
              ]}
            >
              {GROUP_OPTIONS.map((g) => (
                <Chip
                  key={g || 'none'}
                  label={g ? `Group: ${g}` : 'No group'}
                  selected={batchGroup === g}
                  onPress={() => setBatchGroup(g)}
                />
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.chipsRow,
                { gap: spacing.xs, marginBottom: spacing.md },
              ]}
            >
              {CADENCE_OPTIONS.map((opt) => (
                <Chip
                  key={opt.label}
                  label={opt.label}
                  selected={batchCadence === opt.value}
                  onPress={() => setBatchCadence(opt.value)}
                />
              ))}
            </ScrollView>
          </>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <ThemedText
            variant="small"
            color="textSecondary"
            style={{ marginTop: spacing.sm }}
          >
            Reading contacts...
          </ThemedText>
        </View>
      ) : denied ? (
        <View style={{ paddingHorizontal: spacing.lg }}>
          <EmptyState
            icon="lock-closed-outline"
            title="Contacts permission needed"
            message="Allow Keepsake to read your contacts in Settings so you can pick friends to import."
            actionLabel="Try again"
            onAction={retryLoad}
          />
        </View>
      ) : (
        <FlatList
          data={filteredContacts}
          keyExtractor={(item) => item.key}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xxl + 60,
          }}
          renderItem={({ item }) => {
            const isSelected = selectedKeys.has(item.key);
            return (
              <Pressable
                onPress={() => toggleKey(item.key, item.alreadyAdded)}
                disabled={item.alreadyAdded}
                style={({ pressed }) => [
                  styles.contactRow,
                  {
                    backgroundColor: isSelected ? colors.primarySoft : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    marginBottom: spacing.xs,
                    opacity: item.alreadyAdded ? 0.55 : pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Avatar name={item.name} photoUri={item.photoUri} size={40} />
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <ThemedText variant="bodyStrong">{item.name}</ThemedText>
                  <ThemedText variant="small" color="textSecondary" numberOfLines={1}>
                    {item.alreadyAdded
                      ? 'Already in Keepsake'
                      : item.phone || 'No phone number'}
                  </ThemedText>
                </View>
                <Ionicons
                  name={
                    item.alreadyAdded
                      ? 'checkmark-done-circle'
                      : isSelected
                        ? 'checkmark-circle'
                        : 'ellipse-outline'
                  }
                  size={22}
                  color={
                    item.alreadyAdded
                      ? colors.textSecondary
                      : isSelected
                        ? colors.primary
                        : colors.border
                  }
                />
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No contacts found"
              message={
                search.trim()
                  ? `No contacts matched "${search}".`
                  : 'No contacts with names were found on this device.'
              }
            />
          }
        />
      )}

      {selectedKeys.size > 0 ? (
        <View
          style={[
            styles.footerBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              padding: spacing.lg,
            },
          ]}
        >
          <Button
            label={`Import ${selectedKeys.size} ${
              selectedKeys.size === 1 ? 'friend' : 'friends'
            }`}
            variant="primary"
            onPress={handleImport}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  footerBar: {
    borderTopWidth: 1,
  },
});
