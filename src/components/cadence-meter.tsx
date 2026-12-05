import { StyleSheet, View } from 'react-native';

import { useTheme, STATUS_COLOR } from '@/theme/use-theme';
import type { ContactStatus } from '@/utils/derived';

export interface CadenceMeterProps {
  /** 0 = just caught up, 1 = due, >1 = overdue. */
  progress: number;
  status: ContactStatus;
  height?: number;
}

/** A slim bar showing how far a friend is through their stay-in-touch rhythm. */
export function CadenceMeter({ progress, status, height = 6 }: CadenceMeterProps) {
  const { colors, radius } = useTheme();
  const fill = Math.min(1, Math.max(0.04, progress));
  const color = colors[STATUS_COLOR[status === 'none' ? 'ok' : status]];

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(progress, 1) * 100) }}
      style={[
        styles.track,
        { height, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt },
      ]}
    >
      <View
        style={{
          width: `${fill * 100}%`,
          height,
          borderRadius: radius.pill,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});
