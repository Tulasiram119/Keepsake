import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from './themed-text';
import type { Palette } from '@/theme/palettes';
import { useTheme } from '@/theme/use-theme';
import type { IconName } from '@/utils/interaction-meta';
import { haptics } from '@/utils/haptics';

export interface StatTileProps {
  icon: IconName;
  value: number;
  label: string;
  tone: keyof Pick<Palette, 'warning' | 'primary' | 'accent' | 'success'>;
  selected?: boolean;
  onPress?: () => void;
}

const SOFT: Record<StatTileProps['tone'], keyof Palette> = {
  warning: 'warningSoft',
  primary: 'primarySoft',
  accent: 'accentSoft',
  success: 'successSoft',
};

/** A tappable summary number; doubles as a filter toggle on Today. */
export function StatTile({ icon, value, label, tone, selected = false, onPress }: StatTileProps) {
  const { colors, radius, spacing, shadows, scheme } = useTheme();
  const toneColor = colors[tone];

  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${value} ${label}`}
      style={({ pressed }) => [
        styles.tile,
        {
          borderRadius: radius.md,
          padding: spacing.md,
          backgroundColor: selected ? toneColor : colors.surface,
          borderColor: selected ? toneColor : scheme === 'dark' ? colors.border : 'transparent',
        },
        !selected && scheme === 'light' ? shadows.sm : null,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: selected ? 'rgba(255,255,255,0.22)' : colors[SOFT[tone]],
            borderRadius: radius.pill,
          },
        ]}
      >
        <Ionicons name={icon} size={16} color={selected ? colors.onPrimary : toneColor} />
      </View>
      <ThemedText
        variant="title"
        style={{ marginTop: spacing.sm, fontSize: 26, lineHeight: 30 }}
        color={selected ? 'onPrimary' : 'text'}
      >
        {value}
      </ThemedText>
      <ThemedText
        variant="smallStrong"
        numberOfLines={1}
        color={selected ? 'onPrimary' : 'textSecondary'}
        style={{ fontSize: 13 }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
