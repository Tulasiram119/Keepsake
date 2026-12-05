import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Small, fire-and-forget haptic cues. Skipped on web, where vibration is
 * unreliable and usually unwanted. Failures (e.g. Low Power Mode) are ignored.
 */
const enabled = Platform.OS !== 'web';

export const haptics = {
  /** Light tap: toggles, filters, opening things. */
  tap() {
    if (enabled) void Haptics.selectionAsync().catch(() => {});
  },
  /** Medium bump: a swipe action crossing its threshold. */
  impact() {
    if (enabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  /** Success: something was saved or logged. */
  success() {
    if (enabled) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  },
  /** Warning: destructive or cautionary confirmations. */
  warning() {
    if (enabled) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  },
};
