import { StyleSheet, View } from 'react-native';
import type { ThemeColors } from '../constants/theme';

interface ProgressBarProps {
  progress: number;
  colors: ThemeColors;
  height?: number;
  fillColor?: string;
}

export function ProgressBar({
  progress,
  colors,
  height = 6,
  fillColor,
}: ProgressBarProps) {
  const safeProgress = Number.isFinite(progress)
    ? Math.min(1, Math.max(0, progress))
    : 0;
  const widthPercent: `${number}%` = `${safeProgress * 100}%`;

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: colors.progressTrack,
        },
      ]}
    >
      <View
        style={[
          styles.fill,
          {
            width: widthPercent,
            borderRadius: height / 2,
            backgroundColor: fillColor ?? colors.progressFill,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});