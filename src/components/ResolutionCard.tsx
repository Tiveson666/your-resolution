import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  CATEGORY_LABELS,
  Radius,
  Spacing,
  STATUS_LABELS,
  TRACKER_TYPE_LABELS,
  type ThemeColors,
} from '../constants/theme';
import type { Resolution } from '../types/resolution';
import { getProgressLabel, getProgressRatio } from '../utils/format';
import { ProgressBar } from './ProgressBar';

interface ResolutionCardProps {
  resolution: Resolution;
  colors: ThemeColors;
  onPress: (resolution: Resolution) => void;
  onLongPress?: (resolution: Resolution) => void;
  onQuickCheckIn?: (resolution: Resolution) => void;
  busy?: boolean;
}

export function ResolutionCard({
  resolution,
  colors,
  onPress,
  onLongPress,
  onQuickCheckIn,
  busy = false,
}: ResolutionCardProps) {
  const { hasTarget, ratio, percent: clampedPercent } =
    getProgressRatio(resolution);
  const canQuickCheckIn =
    Boolean(onQuickCheckIn) &&
    resolution.status === 'ACTIVE' &&
    resolution.trackerType !== 'MILESTONE';

  const statusColor =
    resolution.status === 'PAUSED'
      ? colors.statusPaused
      : resolution.status === 'COMPLETED'
        ? colors.statusCompleted
        : colors.textSecondary;

  return (
    <Pressable
      onPress={() => onPress(resolution)}
      onLongPress={onLongPress ? () => onLongPress(resolution) : undefined}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <View style={styles.metaRow}>
        <Text
          numberOfLines={1}
          style={[styles.metaText, { color: colors.textSecondary }]}
        >
          {CATEGORY_LABELS[resolution.category]} ·{' '}
          {TRACKER_TYPE_LABELS[resolution.trackerType]}
        </Text>

        <View style={styles.badges}>
          {resolution.isPinnedToWidget ? (
            <View
              style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={[styles.badgeText, { color: colors.text }]}>
                Dipin
              </Text>
            </View>
          ) : null}

          {resolution.status !== 'ACTIVE' ? (
            <View
              style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={[styles.badgeText, { color: statusColor }]}>
                {STATUS_LABELS[resolution.status]}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <Text
        numberOfLines={2}
        style={[styles.title, { color: colors.text }]}
      >
        {resolution.title}
      </Text>

      {resolution.whyReason.length > 0 ? (
        <Text
          numberOfLines={2}
          style={[styles.whyText, { color: colors.textSecondary }]}
        >
          {resolution.whyReason}
        </Text>
      ) : null}

      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
            {getProgressLabel(resolution)}
          </Text>

          {hasTarget ? (
            <Text style={[styles.percentText, { color: colors.text }]}>
              {clampedPercent}%
            </Text>
          ) : null}
        </View>

        {hasTarget ? (
          <ProgressBar
            progress={ratio}
            colors={colors}
            fillColor={
              resolution.status === 'PAUSED'
                ? colors.statusPaused
                : colors.progressFill
            }
          />
        ) : null}
      </View>

      <View style={styles.footerRow}>
        <Text style={[styles.hintText, { color: colors.textMuted }]}>
          {onLongPress ? 'Ketuk detail · Tahan opsi' : 'Ketuk untuk detail'}
        </Text>

        {canQuickCheckIn ? (
          <Pressable
            disabled={busy}
            onPress={(event) => {
              event.stopPropagation();
              onQuickCheckIn?.(resolution);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Tambah progres untuk ${resolution.title}`}
            style={({ pressed }) => [
              styles.quickButton,
              {
                backgroundColor: colors.accent,
                opacity: busy ? 0.5 : pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              style={[styles.quickButtonText, { color: colors.accentText }]}
            >
              {busy ? '...' : '+1'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  whyText: {
    fontSize: 13,
    lineHeight: 18,
  },
  progressSection: {
    gap: 6,
    marginTop: 2,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  percentText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  hintText: {
    fontSize: 11,
  },
  quickButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    minWidth: 50,
    alignItems: 'center',
  },
  quickButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
