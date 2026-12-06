import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { type ReactNode, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import { haptics } from '@/utils/haptics';

export interface DatePickerButtonProps {
  value: Date;
  mode: 'date' | 'time';
  onChange: (next: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * A pressable that opens the platform date or time picker.
 * Android shows the system dialog; iOS shows a bottom sheet with Cancel / Done.
 * The web build uses date-picker-button.web.tsx.
 */
export function DatePickerButton({
  value,
  mode,
  onChange,
  minimumDate,
  maximumDate,
  accessibilityLabel,
  style,
  children,
}: DatePickerButtonProps) {
  const { colors, radius, spacing, scheme } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  const open = () => {
    haptics.tap();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode,
        minimumDate,
        maximumDate,
        onValueChange: (_event, date) => onChange(date),
      });
      return;
    }
    setDraft(value);
    setSheetOpen(true);
  };

  const close = () => setSheetOpen(false);
  const confirm = () => {
    setSheetOpen(false);
    onChange(draft);
  };

  return (
    <>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [style, pressed && styles.pressed]}
      >
        {children}
      </Pressable>

      {Platform.OS === 'ios' ? (
        <Modal visible={sheetOpen} transparent animationType="fade" onRequestClose={close}>
          <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close picker" />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                paddingBottom: spacing.xl,
              },
            ]}
          >
            <View
              style={[
                styles.sheetHeader,
                { borderColor: colors.border, padding: spacing.md },
              ]}
            >
              <Pressable onPress={close} hitSlop={10} accessibilityRole="button">
                <ThemedText variant="bodyStrong" color="textSecondary">
                  Cancel
                </ThemedText>
              </Pressable>
              <Pressable onPress={confirm} hitSlop={10} accessibilityRole="button">
                <ThemedText variant="bodyStrong" color="primary">
                  Done
                </ThemedText>
              </Pressable>
            </View>
            <DateTimePicker
              value={draft}
              mode={mode}
              display={mode === 'date' ? 'inline' : 'spinner'}
              minimumDate={minimumDate}
              maximumDate={maximumDate}
              themeVariant={scheme}
              accentColor={colors.primary}
              textColor={colors.text}
              onValueChange={(_event, date) => setDraft(date)}
              style={styles.picker}
            />
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    width: '100%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  picker: {
    alignSelf: 'center',
  },
});
