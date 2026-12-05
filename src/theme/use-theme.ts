import type { ViewStyle } from 'react-native';

import { useSettings } from '@/store/hooks';
import type { ContactStatus } from '@/utils/derived';

import { palettes, type Palette } from './palettes';
import { fonts, radius, spacing, typeScale } from './tokens';
import { useColorScheme } from './use-color-scheme';

function buildShadows(colors: Palette, scheme: 'light' | 'dark') {
  const dark = scheme === 'dark';
  const sm: ViewStyle = {
    shadowColor: colors.shadow,
    shadowOpacity: dark ? 0.35 : 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  };
  const md: ViewStyle = {
    shadowColor: colors.shadow,
    shadowOpacity: dark ? 0.5 : 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  };
  return { sm, md };
}

/** The palette key that represents a contact status. */
export const STATUS_COLOR: Record<ContactStatus, keyof Palette> = {
  overdue: 'warning',
  soon: 'secondary',
  ok: 'success',
  snoozed: 'textSecondary',
  none: 'border',
};

export function useTheme() {
  const settings = useSettings();
  const systemScheme = useColorScheme();

  const scheme: 'light' | 'dark' =
    settings.theme === 'warm-dark'
      ? 'dark'
      : settings.theme === 'warm-light'
        ? 'light'
        : systemScheme === 'dark'
          ? 'dark'
          : 'light';

  const colors = palettes[scheme];

  return {
    scheme,
    colors,
    spacing,
    radius,
    fonts,
    typeScale,
    shadows: buildShadows(colors, scheme),
  };
}

export type Theme = ReturnType<typeof useTheme>;
export type { Palette };
