import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { ThemedText } from './themed-text';
import { useTheme } from '@/theme/use-theme';
import type { IconName } from '@/utils/interaction-meta';
import { useToastStore } from '@/utils/toast';

export interface ToastMessage {
  id: number;
  text: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
}

export interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
  durationMs?: number;
  bottom?: number;
}

/** A single bottom toast with an optional action (e.g. Undo). */
export function Toast({ toast, onDismiss, durationMs = 6000, bottom = 24 }: ToastProps) {
  const { colors, radius, spacing, shadows } = useTheme();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(t);
  }, [toast, onDismiss, durationMs]);

  if (!toast) return null;

  return (
    <Animated.View
      key={toast.id}
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(160)}
      pointerEvents="box-none"
      style={[styles.wrap, { bottom, left: spacing.lg, right: spacing.lg }]}
    >
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.toast,
          {
            backgroundColor: colors.text,
            borderRadius: radius.md,
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.lg,
          },
          shadows.md,
        ]}
      >
        {toast.icon ? (
          <Ionicons name={toast.icon} size={18} color={colors.background} style={{ marginRight: 8 }} />
        ) : null}
        <ThemedText variant="smallStrong" color="background" style={{ flex: 1 }}>
          {toast.text}
        </ThemedText>
        {toast.actionLabel && toast.onAction ? (
          <Pressable
            onPress={() => {
              toast.onAction?.();
              onDismiss();
            }}
            hitSlop={10}
            accessibilityRole="button"
            style={{ marginLeft: spacing.md }}
          >
            <ThemedText
              variant="smallStrong"
              color="background"
              style={{ textDecorationLine: 'underline' }}
            >
              {toast.actionLabel}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    zIndex: 100,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

/** Renders the app-wide toast; mount once near the root. Sits above the tab bar. */
export function ToastHost() {
  const toast = useToastStore((s) => s.toast);
  const dismiss = useToastStore((s) => s.dismiss);
  const insets = useSafeAreaInsets();
  return <Toast toast={toast} onDismiss={dismiss} bottom={insets.bottom + 88} />;
}
