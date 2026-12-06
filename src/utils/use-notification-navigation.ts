import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

/** Opens the in-app route a reminder carries in `data.url` (e.g. a friend's profile). */
function openFromResponse(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const url = response.notification.request.content.data?.url;
  if (typeof url === 'string' && url.startsWith('/')) {
    router.push(url as never);
  }
}

/**
 * Routes taps on Keepsake reminders to the right screen, both when the app
 * is running and when the tap launched it. Pass `ready` once the navigator
 * has mounted, so the cold-start route isn't pushed into nothing.
 */
export function useNotificationNavigation(ready: boolean): void {
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;

    let active = true;
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!active || !response) return;
      openFromResponse(response);
      // Don't reopen the same screen on the next launch.
      void Notifications.clearLastNotificationResponseAsync();
    });

    const sub = Notifications.addNotificationResponseReceivedListener(openFromResponse);
    return () => {
      active = false;
      sub.remove();
    };
  }, [ready]);
}
