import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomNav } from '../components/BottomNav';
import { ProgressBar } from '../components/ProgressBar';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  getThemeColors,
  Radius,
  Spacing,
  STATUS_LABELS,
} from '../constants/theme';
import {
  type CheckInWithResolution,
  getCheckInsInDateRange,
  getResolutions,
  updateResolutionStatus,
} from '../db/resolutionRepo';
import type {
  CheckInStatus,
  Resolution,
  ResolutionCategory,
  ResolutionStatus,
} from '../types/resolution';
import {
  formatShortDate,
  getDaysInMonth,
  getElapsedDaysInMonth,
  getMonthDateRange,
  getQuarterDateRange,
  toLocalDateString,
} from '../utils/date';

const ACTIVE_YEAR = 2027;

type ReviewMode = 'MONTH' | 'QUARTER';
type QuarterNumber = 1 | 2 | 3 | 4;
type PeriodState = 'FUTURE' | 'CURRENT' | 'PAST';

const MONTH_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

const MONTH_LABELS: readonly string[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const QUARTER_OPTIONS: readonly QuarterNumber[] = [1, 2, 3, 4];

const QUARTER_RANGE_LABELS: Record<QuarterNumber, string> = {
  1: 'Jan – Mar',
  2: 'Apr – Jun',
  3: 'Jul – Sep',
  4: 'Okt – Des',
};

const CHECK_IN_STATUS_OPTIONS: readonly CheckInStatus[] = [
  'ON_TRACK',
  'SLOWING_DOWN',
  'ADJUST_NEEDED',
];

const CHECK_IN_STATUS_LABELS: Record<CheckInStatus, string> = {
  ON_TRACK: 'On Track',
  SLOWING_DOWN: 'Melambat',
  ADJUST_NEEDED: 'Sesuaikan',
};

interface GracefulStreakResult {
  current: number;
  longest: number;
  graceGap: number | null;
}

interface CategorySummary {
  category: ResolutionCategory;
  totalCount: number;
  completedCount: number;
  checkInCount: number;
  avgProgress: number;
  hasMeasurable: boolean;
}

interface ResolutionReviewItem {
  resolution: Resolution;
  distinctDays: number;
  totalDelta: number;
  latestStatus: CheckInStatus | null;
  needsAttention: boolean;
  progressRatio: number;
  hasTarget: boolean;
}

function toDayNumber(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

function computeGracefulStreak(
  dates: string[],
  referenceDateStr: string
): GracefulStreakResult {
  const refDay = toDayNumber(referenceDateStr);
  const uniqueDays = Array.from(
    new Set(dates.map((dateStr) => toDayNumber(dateStr)))
  )
    .filter((day) => day <= refDay)
    .sort((a, b) => a - b);

  if (uniqueDays.length === 0) {
    return { current: 0, longest: 0, graceGap: null };
  }

  let run = 1;
  let longest = 1;

  for (let i = 1; i < uniqueDays.length; i += 1) {
    const prev = uniqueDays[i - 1];
    const curr = uniqueDays[i];
    if (prev === undefined || curr === undefined) {
      continue;
    }

    if (curr - prev <= 2) {
      run += 1;
    } else {
      run = 1;
    }

    if (run > longest) {
      longest = run;
    }
  }

  const lastDay = uniqueDays[uniqueDays.length - 1];
  if (lastDay === undefined) {
    return { current: 0, longest, graceGap: null };
  }

  const gapFromRef = refDay - lastDay;
  if (gapFromRef >= 0 && gapFromRef <= 2) {
    return { current: run, longest, graceGap: gapFromRef };
  }

  return { current: 0, longest, graceGap: null };
}

function getMomentumLabel(
  periodState: PeriodState,
  distinctDays: number,
  percent: number
): string {
  if (periodState === 'FUTURE') {
    return 'Belum mulai';
  }
  if (distinctDays === 0) {
    return 'Siap mulai';
  }
  if (percent >= 70) {
    return 'Sangat stabil';
  }
  if (percent >= 40) {
    return 'Terjaga';
  }
  if (percent >= 15) {
    return 'Mulai berjalan';
  }
  return 'Pelan tapi jalan';
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(1).replace(/\.0$/, '');
}

export default function ReviewScreen() {
  const colorScheme = useColorScheme();
  const colors = useMemo(() => getThemeColors(colorScheme), [colorScheme]);

  const initialNow = useMemo(() => new Date(), []);
  const initialMonth =
    initialNow.getFullYear() === ACTIVE_YEAR ? initialNow.getMonth() + 1 : 1;
  const initialQuarter = (
    initialNow.getFullYear() === ACTIVE_YEAR
      ? Math.floor(initialNow.getMonth() / 3) + 1
      : 1
  ) as QuarterNumber;

  const [mode, setMode] = useState<ReviewMode>('MONTH');
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);
  const [selectedQuarter, setSelectedQuarter] =
    useState<QuarterNumber>(initialQuarter);
  const [resolutions, setResolutions] = useState<Resolution[]>([]);
  const [checkIns, setCheckIns] = useState<CheckInWithResolution[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mutatingId, setMutatingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const periodInfo = useMemo(() => {
    const now = new Date();
    const todayStr = toLocalDateString(now);

    if (mode === 'MONTH') {
      const range = getMonthDateRange(ACTIVE_YEAR, selectedMonth);
      const totalDays = getDaysInMonth(ACTIVE_YEAR, selectedMonth);
      const elapsedDays = getElapsedDaysInMonth(
        ACTIVE_YEAR,
        selectedMonth,
        now
      );
      const state: PeriodState =
        elapsedDays === 0
          ? 'FUTURE'
          : elapsedDays < totalDays
            ? 'CURRENT'
            : 'PAST';
      const label = `${MONTH_LABELS[selectedMonth - 1] ?? ''} ${ACTIVE_YEAR}`;

      return {
        range,
        totalDays,
        elapsedDays,
        state,
        label,
        todayStr,
        referenceYear: now.getFullYear(),
      };
    }

    const startMonth = (selectedQuarter - 1) * 3 + 1;
    const months = [startMonth, startMonth + 1, startMonth + 2];
    const range = getQuarterDateRange(ACTIVE_YEAR, selectedQuarter);
    const totalDays = months.reduce(
      (sum, month) => sum + getDaysInMonth(ACTIVE_YEAR, month),
      0
    );
    const elapsedDays = months.reduce(
      (sum, month) => sum + getElapsedDaysInMonth(ACTIVE_YEAR, month, now),
      0
    );
    const state: PeriodState =
      elapsedDays === 0
        ? 'FUTURE'
        : elapsedDays < totalDays
          ? 'CURRENT'
          : 'PAST';
    const label = `Q${selectedQuarter} ${ACTIVE_YEAR} · ${QUARTER_RANGE_LABELS[selectedQuarter]}`;

    return {
      range,
      totalDays,
      elapsedDays,
      state,
      label,
      todayStr,
      referenceYear: now.getFullYear(),
    };
  }, [mode, selectedMonth, selectedQuarter]);

  const loadReviewData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      }

      try {
        setErrorMessage(null);
        const allResolutions = await getResolutions({ year: ACTIVE_YEAR });
        const periodCheckIns = await getCheckInsInDateRange(
          ACTIVE_YEAR,
          periodInfo.range.startDate,
          periodInfo.range.endDate
        );
        setResolutions(allResolutions);
        setCheckIns(periodCheckIns);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Gagal memuat data evaluasi.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [periodInfo.range.endDate, periodInfo.range.startDate]
  );

  useFocusEffect(
    useCallback(() => {
      void loadReviewData(false);
    }, [loadReviewData])
  );

  const visibleResolutions = useMemo(
    () => resolutions.filter((item) => item.status !== 'ARCHIVED'),
    [resolutions]
  );

  const metrics = useMemo(() => {
    const distinctDates = new Set(checkIns.map((entry) => entry.checkInDate));
    const distinctDays = distinctDates.size;
    const consistencyPercent =
      periodInfo.elapsedDays > 0
        ? Math.min(
            100,
            Math.round((distinctDays / periodInfo.elapsedDays) * 100)
          )
        : 0;
    const referenceDate =
      periodInfo.state === 'PAST'
        ? periodInfo.range.endDate
        : periodInfo.todayStr;
    const streak =
      periodInfo.state === 'FUTURE'
        ? { current: 0, longest: 0, graceGap: null }
        : computeGracefulStreak(
            checkIns.map((entry) => entry.checkInDate),
            referenceDate
          );

    const statusCounts: Record<CheckInStatus, number> = {
      ON_TRACK: 0,
      SLOWING_DOWN: 0,
      ADJUST_NEEDED: 0,
    };

    for (const entry of checkIns) {
      statusCounts[entry.status] += 1;
    }

    return {
      distinctDays,
      consistencyPercent,
      streak,
      statusCounts,
      momentumLabel: getMomentumLabel(
        periodInfo.state,
        distinctDays,
        consistencyPercent
      ),
    };
  }, [checkIns, periodInfo]);

  const categorySummaries = useMemo<CategorySummary[]>(() => {
    const result: CategorySummary[] = [];

    for (const category of CATEGORY_OPTIONS) {
      const items = visibleResolutions.filter(
        (item) => item.category === category
      );
      if (items.length === 0) {
        continue;
      }

      const measurable = items.filter(
        (item) => item.targetValue !== null && item.targetValue > 0
      );
      const avgProgress =
        measurable.length > 0
          ? Math.round(
              (measurable.reduce((acc, item) => {
                const ratio = item.currentValue / (item.targetValue as number);
                return acc + Math.min(1, Math.max(0, ratio));
              }, 0) /
                measurable.length) *
                100
            )
          : 0;

      result.push({
        category,
        totalCount: items.length,
        completedCount: items.filter((item) => item.status === 'COMPLETED')
          .length,
        checkInCount: checkIns.filter(
          (entry) => entry.resolutionCategory === category
        ).length,
        avgProgress,
        hasMeasurable: measurable.length > 0,
      });
    }

    return result;
  }, [checkIns, visibleResolutions]);

  const reviewItems = useMemo<ResolutionReviewItem[]>(() => {
    const byResolution = new Map<number, CheckInWithResolution[]>();
    for (const entry of checkIns) {
      const list = byResolution.get(entry.resolutionId);
      if (list) {
        list.push(entry);
      } else {
        byResolution.set(entry.resolutionId, [entry]);
      }
    }

    const mapped = visibleResolutions.map((resolution) => {
      const entries = byResolution.get(resolution.id) ?? [];
      const distinctDays = new Set(entries.map((entry) => entry.checkInDate))
        .size;
      const totalDelta = entries.reduce(
        (sum, entry) => sum + entry.valueDelta,
        0
      );
      const latestEntry = entries[0];
      const hasTarget =
        resolution.targetValue !== null && resolution.targetValue > 0;
      const progressRatio = hasTarget
        ? Math.min(
            1,
            Math.max(0, resolution.currentValue / (resolution.targetValue as number))
          )
        : 0;
      const needsAttention =
        periodInfo.state !== 'FUTURE' &&
        resolution.status === 'ACTIVE' &&
        distinctDays === 0;

      return {
        resolution,
        distinctDays,
        totalDelta,
        latestStatus: latestEntry ? latestEntry.status : null,
        needsAttention,
        progressRatio,
        hasTarget,
      };
    });

    const rank = (item: ResolutionReviewItem): number => {
      if (item.needsAttention) {
        return 0;
      }
      if (item.resolution.status === 'ACTIVE') {
        return 1;
      }
      if (item.resolution.status === 'PAUSED') {
        return 2;
      }
      return 3;
    };

    return mapped.sort((a, b) => rank(a) - rank(b));
  }, [checkIns, periodInfo.state, visibleResolutions]);

  const highlightNotes = useMemo(
    () =>
      checkIns.filter((entry) => entry.note.trim().length > 0).slice(0, 5),
    [checkIns]
  );

  const handleChangeStatus = useCallback(
    async (resolutionId: number, nextStatus: ResolutionStatus) => {
      if (mutatingId !== null) {
        return;
      }

      setMutatingId(resolutionId);
      try {
        setErrorMessage(null);
        await updateResolutionStatus(resolutionId, nextStatus);
        await loadReviewData(false);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Gagal memperbarui status resolusi.'
        );
      } finally {
        setMutatingId(null);
      }
    },
    [loadReviewData, mutatingId]
  );

  const openDetail = useCallback((id: number) => {
    router.push({
      pathname: '/resolution/[id]',
      params: { id: String(id) },
    });
  }, []);

  const displayedStreakValue =
    periodInfo.state === 'FUTURE'
      ? '-'
      : periodInfo.state === 'PAST'
        ? String(metrics.streak.longest)
        : String(metrics.streak.current);

  const displayedStreakLabel =
    periodInfo.state === 'PAST' ? 'Streak terbaik' : 'Graceful streak';

  const statusFillColor = (status: CheckInStatus): string => {
    if (status === 'ON_TRACK') {
      return colors.progressFill;
    }
    if (status === 'SLOWING_DOWN') {
      return colors.statusPaused;
    }
    return colors.danger;
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.flex}>
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="small" color={colors.text} />
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  void loadReviewData(true);
                }}
                tintColor={colors.text}
              />
            }
          >
            <View style={styles.headerBlock}>
              <Text style={[styles.title, { color: colors.text }]}>
                Evaluasi {ACTIVE_YEAR}
              </Text>
              <Text
                style={[styles.subtitle, { color: colors.textSecondary }]}
              >
                {periodInfo.label}
              </Text>
            </View>

            <View
              style={[
                styles.modeTrack,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
              ]}
            >
              <Pressable
                onPress={() => setMode('MONTH')}
                style={[
                  styles.modeButton,
                  {
                    backgroundColor:
                      mode === 'MONTH' ? colors.surface : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeText,
                    {
                      color:
                        mode === 'MONTH' ? colors.text : colors.textSecondary,
                      fontWeight: mode === 'MONTH' ? '700' : '500',
                    },
                  ]}
                >
                  Bulanan
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setMode('QUARTER')}
                style={[
                  styles.modeButton,
                  {
                    backgroundColor:
                      mode === 'QUARTER' ? colors.surface : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeText,
                    {
                      color:
                        mode === 'QUARTER' ? colors.text : colors.textSecondary,
                      fontWeight: mode === 'QUARTER' ? '700' : '500',
                    },
                  ]}
                >
                  Kuartalan
                </Text>
              </Pressable>
            </View>

            {mode === 'MONTH' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {MONTH_OPTIONS.map((month) => {
                  const active = selectedMonth === month;
                  return (
                    <Pressable
                      key={month}
                      onPress={() => setSelectedMonth(month)}
                      style={[
                        styles.periodChip,
                        {
                          backgroundColor: active
                            ? colors.accent
                            : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: active
                              ? colors.accentText
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {MONTH_LABELS[month - 1]}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.quarterRow}>
                {QUARTER_OPTIONS.map((quarter) => {
                  const active = selectedQuarter === quarter;
                  return (
                    <Pressable
                      key={quarter}
                      onPress={() => setSelectedQuarter(quarter)}
                      style={[
                        styles.quarterChip,
                        {
                          backgroundColor: active
                            ? colors.accent
                            : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.quarterTitle,
                          {
                            color: active
                              ? colors.accentText
                              : colors.text,
                          },
                        ]}
                      >
                        Q{quarter}
                      </Text>
                      <Text
                        style={[
                          styles.quarterSubtitle,
                          {
                            color: active
                              ? colors.accentText
                              : colors.textMuted,
                            opacity: active ? 0.8 : 1,
                          },
                        ]}
                      >
                        {QUARTER_RANGE_LABELS[quarter]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {errorMessage ? (
              <View
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.danger,
                  },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.scoreHeader}>
                <View style={styles.scoreTitleGroup}>
                  <Text
                    style={[
                      styles.sectionLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Skor Konsistensi
                  </Text>
                  <Text style={[styles.scoreValue, { color: colors.text }]}>
                    {periodInfo.state === 'FUTURE'
                      ? '-'
                      : `${metrics.consistencyPercent}%`}
                  </Text>
                </View>

                <View
                  style={[
                    styles.momentumBadge,
                    { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  <Text style={[styles.momentumText, { color: colors.text }]}>
                    {metrics.momentumLabel}
                  </Text>
                </View>
              </View>

              <ProgressBar
                progress={
                  periodInfo.state === 'FUTURE'
                    ? 0
                    : metrics.consistencyPercent / 100
                }
                colors={colors}
                height={8}
              />

              <View
                style={[
                  styles.statsStrip,
                  { borderTopColor: colors.border },
                ]}
              >
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {periodInfo.state === 'FUTURE'
                      ? '-'
                      : `${metrics.distinctDays}/${periodInfo.elapsedDays}`}
                  </Text>
                  <Text
                    style={[styles.statLabel, { color: colors.textSecondary }]}
                  >
                    Hari aktif
                  </Text>
                </View>

                <View
                  style={[
                    styles.statDivider,
                    { backgroundColor: colors.border },
                  ]}
                />

                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {displayedStreakValue}
                  </Text>
                  <Text
                    style={[styles.statLabel, { color: colors.textSecondary }]}
                  >
                    {displayedStreakLabel}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statDivider,
                    { backgroundColor: colors.border },
                  ]}
                />

                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {checkIns.length}
                  </Text>
                  <Text
                    style={[styles.statLabel, { color: colors.textSecondary }]}
                  >
                    Check-in
                  </Text>
                </View>
              </View>

              <Text style={[styles.graceHint, { color: colors.textMuted }]}>
                Aturan graceful streak: bolong 1 hari tetap menjaga streak tanpa
                menghitung hari kosong.
              </Text>

              {periodInfo.state === 'CURRENT' &&
              metrics.streak.graceGap !== null &&
              metrics.streak.graceGap >= 1 ? (
                <View
                  style={[
                    styles.graceBanner,
                    { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  <Text
                    style={[
                      styles.graceBannerText,
                      { color: colors.statusPaused },
                    ]}
                  >
                    {metrics.streak.graceGap === 1
                      ? 'Belum check-in hari ini — streak tetap aman.'
                      : 'Hari toleransi terakhir — check-in hari ini agar streak berlanjut.'}
                  </Text>
                </View>
              ) : null}

              {periodInfo.referenceYear < ACTIVE_YEAR ? (
                <View
                  style={[
                    styles.graceBanner,
                    { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  <Text
                    style={[
                      styles.graceBannerText,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Data test sebelum 1 Jan {ACTIVE_YEAR} belum masuk hitungan
                    periode evaluasi {ACTIVE_YEAR}.
                  </Text>
                </View>
              ) : null}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Sinyal Check-in
                </Text>
                <Text
                  style={[styles.sectionMeta, { color: colors.textSecondary }]}
                >
                  {checkIns.length}
                </Text>
              </View>

              {checkIns.length === 0 ? (
                <Text
                  style={[styles.emptySection, { color: colors.textMuted }]}
                >
                  Belum ada check-in pada periode {periodInfo.label}.
                </Text>
              ) : (
                <View style={styles.listGap}>
                  {CHECK_IN_STATUS_OPTIONS.map((status) => {
                    const count = metrics.statusCounts[status];
                    const ratio =
                      checkIns.length > 0 ? count / checkIns.length : 0;
                    return (
                      <View key={status} style={styles.barRow}>
                        <View style={styles.barLabelRow}>
                          <Text
                            style={[styles.barLabel, { color: colors.text }]}
                          >
                            {CHECK_IN_STATUS_LABELS[status]}
                          </Text>
                          <Text
                            style={[
                              styles.barCount,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {count} ({Math.round(ratio * 100)}%)
                          </Text>
                        </View>
                        <ProgressBar
                          progress={ratio}
                          colors={colors}
                          height={6}
                          fillColor={statusFillColor(status)}
                        />
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {categorySummaries.length > 0 ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Progres per Kategori
                </Text>

                <View style={styles.listGap}>
                  {categorySummaries.map((item) => (
                    <View key={item.category} style={styles.barRow}>
                      <View style={styles.barLabelRow}>
                        <Text
                          style={[styles.barLabel, { color: colors.text }]}
                        >
                          {CATEGORY_LABELS[item.category]}
                        </Text>
                        <Text
                          style={[
                            styles.barCount,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {item.checkInCount} check-in ·{' '}
                          {item.hasMeasurable ? `${item.avgProgress}%` : `${item.completedCount}/${item.totalCount}`}
                        </Text>
                      </View>
                      <ProgressBar
                        progress={
                          item.hasMeasurable
                            ? item.avgProgress / 100
                            : item.totalCount > 0
                              ? item.completedCount / item.totalCount
                              : 0
                        }
                        colors={colors}
                        height={6}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Tinjau Resolusi
                </Text>
                <Text
                  style={[styles.sectionMeta, { color: colors.textSecondary }]}
                >
                  {reviewItems.length}
                </Text>
              </View>

              {reviewItems.length === 0 ? (
                <Text
                  style={[styles.emptySection, { color: colors.textMuted }]}
                >
                  Belum ada resolusi aktif. Tambahkan dari halaman Home untuk
                  mulai mengevaluasi.
                </Text>
              ) : (
                <View style={styles.listGap}>
                  {reviewItems.map((item) => {
                    const { resolution } = item;
                    const busy = mutatingId === resolution.id;

                    return (
                      <View
                        key={resolution.id}
                        style={[
                          styles.reviewItemCard,
                          {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Pressable
                          onPress={() => openDetail(resolution.id)}
                          style={styles.reviewItemMain}
                        >
                          <View style={styles.reviewItemHeader}>
                            <Text
                              style={[
                                styles.reviewItemMeta,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {CATEGORY_LABELS[resolution.category]} ·{' '}
                              {STATUS_LABELS[resolution.status]}
                            </Text>

                            {item.needsAttention ? (
                              <View
                                style={[
                                  styles.attentionBadge,
                                  { backgroundColor: colors.surfaceMuted },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.attentionText,
                                    { color: colors.statusPaused },
                                  ]}
                                >
                                  Perlu perhatian
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <Text
                            numberOfLines={2}
                            style={[
                              styles.reviewItemTitle,
                              { color: colors.text },
                            ]}
                          >
                            {resolution.title}
                          </Text>

                          <Text
                            style={[
                              styles.reviewItemStats,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {item.distinctDays} hari aktif
                            {item.totalDelta > 0
                              ? ` · +${formatNumber(item.totalDelta)}${resolution.unit ? ` ${resolution.unit}` : ''}`
                              : ''}
                            {item.latestStatus
                              ? ` · ${CHECK_IN_STATUS_LABELS[item.latestStatus]}`
                              : ''}
                          </Text>

                          {item.hasTarget ? (
                            <ProgressBar
                              progress={item.progressRatio}
                              colors={colors}
                              height={5}
                              fillColor={
                                resolution.status === 'PAUSED'
                                  ? colors.statusPaused
                                  : colors.progressFill
                              }
                            />
                          ) : null}
                        </Pressable>

                        <View style={styles.triageRow}>
                          {resolution.status === 'ACTIVE' ? (
                            <>
                              <Pressable
                                disabled={busy}
                                onPress={() => {
                                  void handleChangeStatus(
                                    resolution.id,
                                    'PAUSED'
                                  );
                                }}
                                style={[
                                  styles.triageButton,
                                  {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    opacity: busy ? 0.55 : 1,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.triageText,
                                    { color: colors.statusPaused },
                                  ]}
                                >
                                  Jeda
                                </Text>
                              </Pressable>

                              <Pressable
                                disabled={busy}
                                onPress={() => {
                                  void handleChangeStatus(
                                    resolution.id,
                                    'COMPLETED'
                                  );
                                }}
                                style={[
                                  styles.triageButton,
                                  {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                    opacity: busy ? 0.55 : 1,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.triageText,
                                    { color: colors.statusCompleted },
                                  ]}
                                >
                                  Selesai
                                </Text>
                              </Pressable>
                            </>
                          ) : (
                            <Pressable
                              disabled={busy}
                              onPress={() => {
                                void handleChangeStatus(
                                  resolution.id,
                                  'ACTIVE'
                                );
                              }}
                              style={[
                                styles.triageButton,
                                {
                                  backgroundColor: colors.surface,
                                  borderColor: colors.border,
                                  opacity: busy ? 0.55 : 1,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.triageText,
                                  { color: colors.text },
                                ]}
                              >
                                Lanjutkan
                              </Text>
                            </Pressable>
                          )}

                          <Pressable
                            onPress={() => openDetail(resolution.id)}
                            style={[
                              styles.triageButton,
                              {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.triageText,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Pivot / Detail
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {highlightNotes.length > 0 ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Sorotan Catatan
                </Text>

                <View style={styles.listGap}>
                  {highlightNotes.map((entry) => (
                    <Pressable
                      key={entry.id}
                      onPress={() => openDetail(entry.resolutionId)}
                      style={[
                        styles.noteCard,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={styles.noteHeader}>
                        <Text
                          numberOfLines={1}
                          style={[styles.noteTitle, { color: colors.text }]}
                        >
                          {entry.resolutionTitle}
                        </Text>
                        <Text
                          style={[
                            styles.noteDate,
                            { color: colors.textMuted },
                          ]}
                        >
                          {formatShortDate(entry.checkInDate)}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={3}
                        style={[
                          styles.noteBody,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {entry.note}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        )}
      </View>

      <BottomNav activeTab="review" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: 14,
  },
  headerBlock: {
    gap: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
  },
  modeTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 3,
    gap: 4,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  modeText: {
    fontSize: 13,
  },
  chipRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  periodChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  quarterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  quarterChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 9,
    alignItems: 'center',
    gap: 2,
  },
  quarterTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  quarterSubtitle: {
    fontSize: 10,
    fontWeight: '500',
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 12,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
  },
  card: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 12,
  },
  scoreHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  scoreTitleGroup: {
    gap: 2,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  scoreValue: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  momentumBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  momentumText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 11,
  },
  statDivider: {
    width: 1,
    height: 28,
  },
  graceHint: {
    fontSize: 11,
    lineHeight: 16,
  },
  graceBanner: {
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  graceBannerText: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptySection: {
    fontSize: 13,
    lineHeight: 19,
  },
  listGap: {
    gap: 10,
  },
  barRow: {
    gap: 6,
  },
  barLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  barLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  barCount: {
    fontSize: 12,
  },
  reviewItemCard: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 12,
    gap: 10,
  },
  reviewItemMain: {
    gap: 6,
  },
  reviewItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  reviewItemMeta: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  attentionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  attentionText: {
    fontSize: 10,
    fontWeight: '600',
  },
  reviewItemTitle: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  reviewItemStats: {
    fontSize: 12,
  },
  triageRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  triageButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingVertical: 7,
    alignItems: 'center',
  },
  triageText: {
    fontSize: 12,
    fontWeight: '600',
  },
  noteCard: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  noteTitle: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  noteDate: {
    fontSize: 11,
  },
  noteBody: {
    fontSize: 13,
    lineHeight: 18,
  },
});