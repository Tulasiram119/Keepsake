import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const subscribe = () => () => {};

/** Returns 'light' until hydrated to avoid SSR / initial hydration mismatch */
export function useColorScheme(): 'light' | 'dark' {
  // false while server-rendering and hydrating, true once running on the client
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const colorScheme = useRNColorScheme();

  if (!hydrated) {
    return 'light';
  }

  return colorScheme === 'dark' ? 'dark' : 'light';
}
