import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProgressBar } from '../../components/ProgressBar';
import {
  CATEGORY_LABELS,
  getThemeColors,
  Radius,
  Spacing,
  STATUS_LABELS,
  TRACKER_TYPE_LABELS,
} from '../../constants/theme';
import {
  addCheckIn,
  addMilestone,
  type CheckInRangeStats,
  deleteCheckIn,
  deleteMilestone,
  deleteResolution,
  getCheckInStatsInRange,
  getResolutionWithDetails,
  setResolutionPinned,
  toggleMilestone,
  updateResolution,
  updateResolutionStatus,
} from '../../db/resolutionRepo';
import { refreshResolutionWidget } from '../../widgets/updateResolutionWidget';
import type {
  CheckIn,
  CheckInStatus,
  Milestone,
  ResolutionStatus,
  ResolutionWithDetails,
} from '../../types/resolution';
import { formatShortDate, getMonthDateRange } from '../../utils/date';
import {
  CHECK_IN_STATUS_LABELS,
  CHECK_IN_STATUS_OPTIONS,
  formatNumber,
  getProgressLabel,
  getProgressRatio,
} from '../../utils/format';

const QUICK_STATUS_OPTIONS: readonly ResolutionStatus[] = [
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
];

export default function ResolutionDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const colorScheme = useColorScheme();
  const colors = useMemo(() => getThemeColors(colorScheme), [colorScheme]);

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const resolutionId = useMemo(() => {
    if (!rawId) {
      return null;
    }
    const parsed = Number(rawId);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [rawId]);

  const [details, setDetails] = useState<ResolutionWithDetails | null>(null);
  const [monthStats, setMonthStats] = useState<CheckInRangeStats>({
    distinctDays: 0,
    totalDelta: 0,
    totalEntries: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [milestoneInput, setMilestoneInput] = useState('');
  const [deltaInput, setDeltaInput] = useState('1');
  const [checkInStatus, setCheckInStatus] = useState<CheckInStatus>('ON_TRACK');
  const [noteInput, setNoteInput] = useState('');

  const [isEditVisible, setIsEditVisible] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editWhy, setEditWhy] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const loadDetails = useCallback(
    async (isRefresh = false) => {
      if (resolutionId === null) {
        setDetails(null);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      }

      try {
        setErrorMessage(null);
        const now = new Date();
        const range = getMonthDateRange(now.getFullYear(), now.getMonth() + 1);
        const data = await getResolutionWithDetails(resolutionId);
        setDetails(data);

        if (data) {
          const stats = await getCheckInStatsInRange(
            resolutionId,
            range.startDate,
            range.endDate
          );
          setMonthStats(stats);
        }
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Gagal memuat detail resolusi.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [resolutionId]
  );

  useFocusEffect(
    useCallback(() => {
      void loadDetails(false);
    }, [loadDetails])
  );

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, []);

  const handleTogglePin = useCallback(async () => {
    if (!details || mutating) {
      return;
    }

    setMutating(true);
    try {
      setErrorMessage(null);
      await setResolutionPinned(
        details.resolution.id,
        !details.resolution.isPinnedToWidget
      );
      await loadDetails(false);
      void refreshResolutionWidget();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal mengubah pin.'
      );
    } finally {
      setMutating(false);
    }
  }, [details, loadDetails, mutating]);

  const handleChangeStatus = useCallback(
    async (nextStatus: ResolutionStatus) => {
      if (!details || mutating || details.resolution.status === nextStatus) {
        return;
      }

      setMutating(true);
      try {
        setErrorMessage(null);
        await updateResolutionStatus(details.resolution.id, nextStatus);
        await loadDetails(false);
        void refreshResolutionWidget();
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Gagal mengubah status.'
        );
      } finally {
        setMutating(false);
      }
    },
    [details, loadDetails, mutating]
  );

  const handleAddMilestone = useCallback(async () => {
    if (!details || mutating) {
      return;
    }

    const trimmed = milestoneInput.trim();
    if (!trimmed) {
      setErrorMessage('Tulis nama tahap sebelum menambahkan.');
      return;
    }

    setMutating(true);
    try {
      setErrorMessage(null);
      await addMilestone(details.resolution.id, trimmed);
      setMilestoneInput('');
      await loadDetails(false);
      void refreshResolutionWidget();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal menambahkan tahap.'
      );
    } finally {
      setMutating(false);
    }
  }, [details, loadDetails, milestoneInput, mutating]);

  const handleToggleMilestone = useCallback(
    async (milestone: Milestone) => {
      if (mutating) {
        return;
      }

      setMutating(true);
      try {
        setErrorMessage(null);
        await toggleMilestone(milestone.id, !milestone.isCompleted);
        await loadDetails(false);
        void refreshResolutionWidget();
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Gagal memperbarui tahap.'
        );
      } finally {
        setMutating(false);
      }
    },
    [loadDetails, mutating]
  );

  const handleDeleteMilestone = useCallback(
    (milestone: Milestone) => {
      if (mutating) {
        return;
      }

      Alert.alert('Hapus tahap?', `Hapus "${milestone.title}" dari daftar?`, [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setMutating(true);
              try {
                setErrorMessage(null);
                await deleteMilestone(milestone.id);
                await loadDetails(false);
                void refreshResolutionWidget();
              } catch (error) {
                setErrorMessage(
                  error instanceof Error
                    ? error.message
                    : 'Gagal menghapus tahap.'
                );
              } finally {
                setMutating(false);
              }
            })();
          },
        },
      ]);
    },
    [loadDetails, mutating]
  );

  const handleAddCheckIn = useCallback(async () => {
    if (!details || mutating) {
      return;
    }

    const isMilestoneType = details.resolution.trackerType === 'MILESTONE';
    let valueDelta = 0;

    if (!isMilestoneType) {
      const trimmedDelta = deltaInput.trim().replace(',', '.');
      if (trimmedDelta.length > 0) {
        const parsedDelta = Number(trimmedDelta);
        if (!Number.isFinite(parsedDelta) || parsedDelta < 0) {
          setErrorMessage('Nilai tambah harus berupa angka 0 atau lebih.');
          return;
        }
        valueDelta = parsedDelta;
      } else {
        valueDelta = 1;
      }
    }

    if (isMilestoneType && noteInput.trim().length === 0) {
      setErrorMessage('Tulis catatan singkat untuk check-in milestone.');
      return;
    }

    setMutating(true);
    try {
      setErrorMessage(null);
      await addCheckIn({
        resolutionId: details.resolution.id,
        valueDelta,
        status: checkInStatus,
        note: noteInput,
      });
      setNoteInput('');
      if (!isMilestoneType) {
        setDeltaInput('1');
      }
      setCheckInStatus('ON_TRACK');
      await loadDetails(false);
      void refreshResolutionWidget();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal menyimpan check-in.'
      );
    } finally {
      setMutating(false);
    }
  }, [checkInStatus, deltaInput, details, loadDetails, mutating, noteInput]);

  const handleDeleteCheckIn = useCallback(
    (entry: CheckIn) => {
      if (mutating) {
        return;
      }

      Alert.alert(
        'Hapus riwayat check-in?',
        `Catatan tanggal ${formatShortDate(entry.checkInDate)} akan dihapus.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                setMutating(true);
                try {
                  setErrorMessage(null);
                  await deleteCheckIn(entry.id);
                  await loadDetails(false);
                  void refreshResolutionWidget();
                } catch (error) {
                  setErrorMessage(
                    error instanceof Error
                      ? error.message
                      : 'Gagal menghapus check-in.'
                  );
                } finally {
                  setMutating(false);
                }
              })();
            },
          },
        ]
      );
    },
    [loadDetails, mutating]
  );

  const openEditModal = useCallback(() => {
    if (!details) {
      return;
    }
    setEditTitle(details.resolution.title);
    setEditWhy(details.resolution.whyReason);
    setEditTarget(
      details.resolution.targetValue !== null
        ? String(details.resolution.targetValue)
        : ''
    );
    setEditUnit(details.resolution.unit);
    setEditError(null);
    setIsEditVisible(true);
  }, [details]);

  const handleSaveEdit = useCallback(async () => {
    if (!details || mutating) {
      return;
    }

    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditError('Judul resolusi wajib diisi.');
      return;
    }

    const isMilestoneType = details.resolution.trackerType === 'MILESTONE';
    let nextTarget: number | null | undefined = undefined;

    if (!isMilestoneType) {
      const trimmedTarget = editTarget.trim().replace(',', '.');
      if (trimmedTarget.length === 0) {
        nextTarget = null;
      } else {
        const parsedTarget = Number(trimmedTarget);
        if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
          setEditError('Target harus berupa angka lebih dari 0.');
          return;
        }
        nextTarget = parsedTarget;
      }
    }

    setMutating(true);
    setEditError(null);
    try {
      await updateResolution({
        id: details.resolution.id,
        title: trimmedTitle,
        whyReason: editWhy,
        targetValue: nextTarget,
        unit: isMilestoneType ? details.resolution.unit : editUnit,
      });
      setIsEditVisible(false);
      await loadDetails(false);
      void refreshResolutionWidget();
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : 'Gagal memperbarui resolusi.'
      );
    } finally {
      setMutating(false);
    }
  }, [details, editTarget, editTitle, editUnit, editWhy, loadDetails, mutating]);

  const handleDeleteResolution = useCallback(() => {
    if (!details || mutating) {
      return;
    }

    Alert.alert(
      'Hapus resolusi?',
      `Resolusi "${details.resolution.title}" beserta seluruh milestone dan check-in akan ikut terhapus.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setMutating(true);
              try {
                await deleteResolution(details.resolution.id);
                void refreshResolutionWidget();
                router.replace('/');
              } catch (error) {
                setErrorMessage(
                  error instanceof Error
                    ? error.message
                    : 'Gagal menghapus resolusi.'
                );
                setMutating(false);
              }
            })();
          },
        },
      ]
    );
  }, [details, mutating]);

  if (loading) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={colors.text} />
        </View>
      </SafeAreaView>
    );
  }

  if (!details) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.centerState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Resolusi tidak ditemukan
          </Text>
          <Pressable
            onPress={handleGoBack}
            style={[styles.primaryButton, { backgroundColor: colors.accent }]}
          >
            <Text
              style={[styles.primaryButtonText, { color: colors.accentText }]}
            >
              Kembali ke Home
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const { resolution, milestones, checkIns } = details;
  const { hasTarget, ratio, percent } = getProgressRatio(resolution);
  const completedMilestones = milestones.filter((item) => item.isCompleted).length;
  const isMilestoneType = resolution.trackerType === 'MILESTONE';

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View
        style={[styles.topBar, { borderBottomColor: colors.border }]}
      >
        <Pressable
          onPress={handleGoBack}
          hitSlop={8}
          style={[
            styles.navButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.navButtonText, { color: colors.text }]}>
            Kembali
          </Text>
        </Pressable>

        <View style={styles.topBarActions}>
          <Pressable
            disabled={mutating}
            onPress={() => {
              void handleTogglePin();
            }}
            style={[
              styles.navButton,
              {
                backgroundColor: resolution.isPinnedToWidget
                  ? colors.accent
                  : colors.surface,
                borderColor: resolution.isPinnedToWidget
                  ? colors.accent
                  : colors.border,
                opacity: mutating ? 0.6 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.navButtonText,
                {
                  color: resolution.isPinnedToWidget
                    ? colors.accentText
                    : colors.text,
                },
              ]}
            >
              {resolution.isPinnedToWidget ? 'Dipin' : 'Pin'}
            </Text>
          </Pressable>

          <Pressable
            disabled={mutating}
            onPress={openEditModal}
            style={[
              styles.navButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: mutating ? 0.6 : 1,
              },
            ]}
          >
            <Text style={[styles.navButtonText, { color: colors.text }]}>
              Edit
            </Text>
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void loadDetails(true);
              }}
              tintColor={colors.text}
            />
          }
        >
          {errorMessage ? (
            <View
              style={[
                styles.errorBanner,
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
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              {CATEGORY_LABELS[resolution.category]} ·{' '}
              {TRACKER_TYPE_LABELS[resolution.trackerType]} · {resolution.year}
            </Text>
            <Text style={[styles.title, { color: colors.text }]}>
              {resolution.title}
            </Text>

            <View
              style={[
                styles.whyBox,
                { backgroundColor: colors.background },
              ]}
            >
              <Text style={[styles.whyLabel, { color: colors.textMuted }]}>
                Kenapa ini penting
              </Text>
              <Text style={[styles.whyText, { color: colors.textSecondary }]}>
                {resolution.whyReason.length > 0
                  ? resolution.whyReason
                  : 'Belum ada alasan yang ditulis. Ketuk Edit untuk menambahkannya.'}
              </Text>
            </View>

            <View style={styles.progressSection}>
              <View style={styles.progressHeader}>
                <Text
                  style={[styles.progressLabel, { color: colors.textSecondary }]}
                >
                  {getProgressLabel(resolution)}
                </Text>
                {hasTarget ? (
                  <Text style={[styles.percentText, { color: colors.text }]}>
                    {percent}%
                  </Text>
                ) : null}
              </View>

              {hasTarget ? (
                <ProgressBar
                  progress={ratio}
                  colors={colors}
                  height={8}
                  fillColor={
                    resolution.status === 'PAUSED'
                      ? colors.statusPaused
                      : colors.progressFill
                  }
                />
              ) : null}
            </View>

            <View style={styles.statusRow}>
              {QUICK_STATUS_OPTIONS.map((statusOption) => {
                const active = resolution.status === statusOption;
                return (
                  <Pressable
                    key={statusOption}
                    disabled={mutating}
                    onPress={() => {
                      void handleChangeStatus(statusOption);
                    }}
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: active
                          ? colors.accent
                          : colors.background,
                        borderColor: active ? colors.accent : colors.border,
                        opacity: mutating ? 0.6 : 1,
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
                      {STATUS_LABELS[statusOption]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View
            style={[
              styles.statsCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {monthStats.distinctDays}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Hari bulan ini
              </Text>
            </View>

            <View
              style={[styles.statDivider, { backgroundColor: colors.border }]}
            />

            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {monthStats.totalEntries}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Check-in
              </Text>
            </View>

            <View
              style={[styles.statDivider, { backgroundColor: colors.border }]}
            />

            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {isMilestoneType
                  ? `${completedMilestones}/${milestones.length}`
                  : `+${formatNumber(monthStats.totalDelta)}`}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                {isMilestoneType ? 'Tahap beres' : 'Bulan ini'}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Milestone
              </Text>
              <Text style={[styles.sectionMeta, { color: colors.textSecondary }]}>
                {completedMilestones}/{milestones.length}
              </Text>
            </View>

            {isMilestoneType ? (
              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                Mencentang tahap otomatis memperbarui progres utama.
              </Text>
            ) : null}

            <View style={styles.inlineInputRow}>
              <TextInput
                value={milestoneInput}
                onChangeText={setMilestoneInput}
                placeholder="Tambah tahap kecil..."
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                onSubmitEditing={() => {
                  void handleAddMilestone();
                }}
                style={[
                  styles.input,
                  styles.inlineInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
              <Pressable
                disabled={mutating}
                onPress={() => {
                  void handleAddMilestone();
                }}
                style={[
                  styles.inlineButton,
                  {
                    backgroundColor: colors.accent,
                    opacity: mutating ? 0.6 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.inlineButtonText,
                    { color: colors.accentText },
                  ]}
                >
                  Tambah
                </Text>
              </Pressable>
            </View>

            {milestones.length === 0 ? (
              <Text style={[styles.emptySection, { color: colors.textMuted }]}>
                Belum ada tahap. Pecah target besar jadi langkah kecil biar
                lebih ringan dijalankan.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {milestones.map((milestone) => (
                  <View
                    key={milestone.id}
                    style={[
                      styles.milestoneRow,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Pressable
                      disabled={mutating}
                      onPress={() => {
                        void handleToggleMilestone(milestone);
                      }}
                      style={styles.milestoneMain}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          {
                            borderColor: milestone.isCompleted
                              ? colors.progressFill
                              : colors.border,
                            backgroundColor: milestone.isCompleted
                              ? colors.progressFill
                              : colors.surface,
                          },
                        ]}
                      >
                        {milestone.isCompleted ? (
                          <Text style={styles.checkmark}>✓</Text>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.milestoneTitle,
                          {
                            color: milestone.isCompleted
                              ? colors.textMuted
                              : colors.text,
                            textDecorationLine: milestone.isCompleted
                              ? 'line-through'
                              : 'none',
                          },
                        ]}
                      >
                        {milestone.title}
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={mutating}
                      hitSlop={8}
                      onPress={() => handleDeleteMilestone(milestone)}
                      style={styles.deleteMiniButton}
                    >
                      <Text
                        style={[styles.deleteMiniText, { color: colors.textMuted }]}
                      >
                        Hapus
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Catat Check-in
            </Text>

            <View style={styles.statusRow}>
              {CHECK_IN_STATUS_OPTIONS.map((option) => {
                const active = checkInStatus === option;
                return (
                  <Pressable
                    key={option}
                    disabled={mutating}
                    onPress={() => setCheckInStatus(option)}
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: active
                          ? colors.accent
                          : colors.background,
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
                      {CHECK_IN_STATUS_LABELS[option]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {!isMilestoneType ? (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Tambahan progres{resolution.unit ? ` (${resolution.unit})` : ''}
                </Text>
                <TextInput
                  value={deltaInput}
                  onChangeText={setDeltaInput}
                  placeholder="1"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                {isMilestoneType
                  ? 'Catatan singkat'
                  : 'Catatan mikro (opsional)'}
              </Text>
              <TextInput
                value={noteInput}
                onChangeText={setNoteInput}
                placeholder="Apa progres kecil atau kendala hari ini?"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                style={[
                  styles.input,
                  styles.multilineInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <Pressable
              disabled={mutating}
              onPress={() => {
                void handleAddCheckIn();
              }}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: colors.accent,
                  opacity: mutating ? 0.55 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[styles.primaryButtonText, { color: colors.accentText }]}
              >
                {mutating ? 'Menyimpan...' : 'Simpan Check-in'}
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Riwayat Check-in
              </Text>
              <Text style={[styles.sectionMeta, { color: colors.textSecondary }]}>
                {checkIns.length}
              </Text>
            </View>

            {checkIns.length === 0 ? (
              <Text style={[styles.emptySection, { color: colors.textMuted }]}>
                Belum ada riwayat check-in untuk resolusi ini.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {checkIns.map((entry) => (
                  <View
                    key={entry.id}
                    style={[
                      styles.checkInRow,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.checkInHeader}>
                      <View style={styles.checkInMetaGroup}>
                        <Text
                          style={[styles.checkInDate, { color: colors.text }]}
                        >
                          {formatShortDate(entry.checkInDate)}
                        </Text>
                        <View
                          style={[
                            styles.badge,
                            { backgroundColor: colors.surfaceMuted },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {CHECK_IN_STATUS_LABELS[entry.status]}
                          </Text>
                        </View>
                        {entry.valueDelta !== 0 ? (
                          <Text
                            style={[
                              styles.deltaBadgeText,
                              { color: colors.progressFill },
                            ]}
                          >
                            +{formatNumber(entry.valueDelta)}
                            {resolution.unit ? ` ${resolution.unit}` : ''}
                          </Text>
                        ) : null}
                      </View>

                      <Pressable
                        disabled={mutating}
                        hitSlop={8}
                        onPress={() => handleDeleteCheckIn(entry)}
                      >
                        <Text
                          style={[
                            styles.deleteMiniText,
                            { color: colors.textMuted },
                          ]}
                        >
                          Hapus
                        </Text>
                      </Pressable>
                    </View>

                    {entry.note.length > 0 ? (
                      <Text
                        style={[
                          styles.checkInNote,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {entry.note}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.footerActions}>
            <Pressable
              disabled={mutating}
              onPress={() => {
                void handleChangeStatus(
                  resolution.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED'
                );
              }}
              style={[
                styles.archiveButton,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  opacity: mutating ? 0.55 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.archiveButtonText,
                  { color: colors.textSecondary },
                ]}
              >
                {resolution.status === 'ARCHIVED'
                  ? 'Pulihkan dari Arsip'
                  : 'Arsipkan Resolusi'}
              </Text>
            </Pressable>

            <Pressable
              disabled={mutating}
              onPress={handleDeleteResolution}
              style={[
                styles.dangerButton,
                {
                  borderColor: colors.danger,
                  backgroundColor: colors.surface,
                  opacity: mutating ? 0.55 : 1,
                },
              ]}
            >
              <Text style={[styles.dangerButtonText, { color: colors.danger }]}>
                Hapus Resolusi
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={isEditVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!mutating) {
            setIsEditVisible(false);
          }
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Edit / Pivot Target
              </Text>
              <Pressable
                disabled={mutating}
                onPress={() => setIsEditVisible(false)}
                hitSlop={8}
              >
                <Text
                  style={[
                    styles.modalCloseText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Tutup
                </Text>
              </Pressable>
            </View>

            <View style={styles.formGap}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Judul</Text>
                <TextInput
                  value={editTitle}
                  onChangeText={setEditTitle}
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>
                  Kenapa ini penting?
                </Text>
                <TextInput
                  value={editWhy}
                  onChangeText={setEditWhy}
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    styles.multilineInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              {!isMilestoneType ? (
                <View style={styles.twoColumnRow}>
                  <View style={[styles.field, styles.flex]}>
                    <Text style={[styles.label, { color: colors.text }]}>
                      Target
                    </Text>
                    <TextInput
                      value={editTarget}
                      onChangeText={setEditTarget}
                      placeholder="Opsional"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        {
                          color: colors.text,
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                  </View>

                  <View style={[styles.field, styles.flex]}>
                    <Text style={[styles.label, { color: colors.text }]}>
                      Satuan
                    </Text>
                    <TextInput
                      value={editUnit}
                      onChangeText={setEditUnit}
                      placeholder="buku / sesi"
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.input,
                        {
                          color: colors.text,
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                  </View>
                </View>
              ) : null}

              {editError ? (
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {editError}
                </Text>
              ) : null}

              <Pressable
                disabled={mutating}
                onPress={() => {
                  void handleSaveEdit();
                }}
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: colors.accent,
                    opacity: mutating ? 0.55 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.primaryButtonText,
                    { color: colors.accentText },
                  ]}
                >
                  {mutating ? 'Menyimpan...' : 'Simpan Perubahan'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    gap: Spacing.md,
    padding: Spacing.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  topBarActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  navButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  navButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  scrollContent: {
    padding: Spacing.md,
    gap: 14,
    paddingBottom: Spacing.xl,
  },
  errorBanner: {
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
  metaText: {
    fontSize: 12,
    fontWeight: '500',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 28,
  },
  whyBox: {
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
  whyLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  whyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  progressSection: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  percentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  statusChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingVertical: 14,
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
  helperText: {
    fontSize: 12,
    marginTop: -6,
  },
  inlineInputRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  inlineInput: {
    flex: 1,
  },
  inlineButton: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.md,
  },
  inlineButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listGap: {
    gap: Spacing.sm,
  },
  emptySection: {
    fontSize: 13,
    lineHeight: 19,
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  milestoneMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  milestoneTitle: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
  },
  deleteMiniButton: {
    paddingVertical: 2,
  },
  deleteMiniText: {
    fontSize: 12,
    fontWeight: '500',
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 68,
  },
  primaryButton: {
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  checkInRow: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 12,
    gap: 6,
  },
  checkInHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  checkInMetaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flexShrink: 1,
  },
  checkInDate: {
    fontSize: 13,
    fontWeight: '600',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  deltaBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  checkInNote: {
    fontSize: 13,
    lineHeight: 18,
  },
  footerActions: {
    gap: Spacing.sm,
  },
  archiveButton: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  archiveButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  dangerButton: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalCloseText: {
    fontSize: 14,
    fontWeight: '500',
  },
  formGap: {
    gap: Spacing.md,
  },
  twoColumnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});