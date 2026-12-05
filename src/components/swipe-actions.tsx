import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { ThemedText } from './themed-text';
import type { Palette } from '@/theme/palettes';
import { useTheme } from '@/theme/use-theme';
import { haptics } from '@/utils/haptics';
import type { IconName } from '@/utils/interaction-meta';

export interface SwipeAction {
  icon: IconName;
  label: string;
  /** Background colour key; the label uses `onPrimary`. */
  color: keyof Palette;
  onTrigger: () => void;
}

export interface SwipeActionsProps {
  children: ReactNode;
  /** Revealed when swiping right. */
  left?: SwipeAction;
  /** Revealed when swiping left. */
  right?: SwipeAction;
  /** Matches the child's bottom margin so the panel lines up with the card. */
  gap?: number;
}

const PANEL_WIDTH = 112;

function Panel({ action, align, gap }: { action: SwipeAction; align: 'left' | 'right'; gap: number }) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: colors[action.color],
          borderRadius: radius.md,
          marginBottom: gap,
          alignItems: align === 'left' ? 'flex-start' : 'flex-end',
        },
      ]}
    >
      <View style={styles.panelInner}>
        <Ionicons name={action.icon} size={22} color={colors.onPrimary} />
        <ThemedText variant="smallStrong" color="onPrimary" style={{ marginTop: 4 }}>
          {action.label}
        </ThemedText>
      </View>
    </View>
  );
}

/**
 * Swipe a row to run a quick action. The row snaps back after triggering,
 * so actions behave like buttons rather than leaving a panel open.
 */
export function SwipeActions({ children, left, right, gap = 12 }: SwipeActionsProps) {
  const ref = useRef<SwipeableMethods>(null);

  if (!left && !right) return <>{children}</>;

  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1.6}
      leftThreshold={PANEL_WIDTH * 0.7}
      rightThreshold={PANEL_WIDTH * 0.7}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={left ? () => <Panel action={left} align="left" gap={gap} /> : undefined}
      renderRightActions={right ? () => <Panel action={right} align="right" gap={gap} /> : undefined}
      onSwipeableWillOpen={(direction) => {
        const action = direction === 'right' ? left : right;
        if (!action) return;
        haptics.impact();
        action.onTrigger();
        ref.current?.close();
      }}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: PANEL_WIDTH + 24,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  panelInner: {
    alignItems: 'center',
  },
});
