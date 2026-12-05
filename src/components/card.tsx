import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme/use-theme';

export type CardTone = 'surface' | 'surfaceAlt' | 'accent' | 'warning' | 'success';

export interface CardProps extends ViewProps {
  tone?: CardTone;
  onPress?: () => void;
  children?: ReactNode;
}

export function Card({
  tone = 'surface',
  onPress,
  style,
  children,
  ...rest
}: CardProps) {
  const { colors, radius, spacing, scheme, shadows } = useTheme();

  const toneBg: Record<CardTone, string> = {
    surface: colors.surface,
    surfaceAlt: colors.surfaceAlt,
    accent: colors.accentSoft,
    warning: colors.warningSoft,
    success: colors.successSoft,
  };

  const cardStyle: ViewStyle = {
    backgroundColor: toneBg[tone],
    borderRadius: radius.md,
    padding: spacing.lg,
    ...(scheme === 'dark'
      ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }
      : tone === 'surface'
        ? shadows.sm
        : null),
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          cardStyle,
          pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
          style as StyleProp<ViewStyle>,
        ]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[cardStyle, style]} {...rest}>
      {children}
    </View>
  );
}
