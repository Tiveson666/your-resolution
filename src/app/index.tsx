import { BottomNav } from '../components/BottomNav';
import { ACTIVE_YEAR } from '../constants/config';
import { computeAverageProgress } from '../utils/format';
import { refreshResolutionWidget } from '../widgets/updateResolutionWidget';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ResolutionCard } from '../components/ResolutionCard';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  getThemeColors,
  Radius,
  Spacing,
  STATUS_LABELS,
  TRACKER_TYPE_LABELS,
  TRACKER_TYPE_OPTIONS,
} from '../constants/theme';
import {
  addCheckIn,
  createResolution,
  deleteResolution,
  getResolutions,
  setResolutionPinned,
  updateResolutionStatus,
} from '../db/resolutionRepo';
import type {
  Resolution,
  ResolutionCategory,
  ResolutionStatus,
  TrackerType,
} from '../types/resolution';

function ListSeparator() {
  return <View style={styles.separator} />;
}

export default function HomeScreen() {
  const colorScheme = useColorScheme();
  const colors = useMemo(() => getThemeColors(colorScheme), [colorScheme]);

  const [resolutions, setResolutions] = useState<Resolution[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<
    ResolutionCategory | 'ALL' | 'ARCHIVED'
  >('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [whyInput, setWhyInput] = useState('');
  const [categoryInput, setCategoryInput] =
    useState<ResolutionCategory>('PERSONAL');
  const [trackerTypeInput, setTrackerTypeInput] =
    useState<TrackerType>('HABIT');
  const [targetInput, setTargetInput] = useState('');
  const [unitInput, setUnitInput] = useState('');
  const [milestonesInput, setMilestonesInput] = useState('');
  const [pinnedInput, setPinnedInput] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [selectedResolutionId, setSelectedResolutionId] = useState<
    number | null
  >(null);

  const loadResolutions = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }

    try {
      setErrorMessage(null);
      const data = await getResolutions({ year: ACTIVE_YEAR });
      setResolutions(data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal memuat data resolusi.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadResolutions(false);
    }, [loadResolutions])
  );

  const archivedCount = useMemo(
    () => resolutions.filter((item) => item.status === 'ARCHIVED').length,
    [resolutions]
  );

  const filteredResolutions = useMemo(() => {
    if (selectedCategory === 'ARCHIVED') {
      return resolutions.filter((item) => item.status === 'ARCHIVED');
    }
    const visible = resolutions.filter((item) => item.status !== 'ARCHIVED');
    if (selectedCategory === 'ALL') {
      return visible;
    }
    return visible.filter((item) => item.category === selectedCategory);
  }, [resolutions, selectedCategory]);

  const summary = useMemo(() => {
    const visible = resolutions.filter((item) => item.status !== 'ARCHIVED');
    const activeCount = visible.filter(
      (item) => item.status === 'ACTIVE'
    ).length;
    const completedCount = visible.filter(
      (item) => item.status === 'COMPLETED'
    ).length;
    const { avgProgress, hasMeasurable } = computeAverageProgress(visible);

    return {
      activeCount,
      completedCount,
      avgProgress,
      hasMeasurable,
    };
  }, [resolutions]);

  const selectedResolution = useMemo(() => {
    if (selectedResolutionId === null) {
      return null;
    }
    return resolutions.find((item) => item.id === selectedResolutionId) ?? null;
  }, [resolutions, selectedResolutionId]);

  const resetForm = useCallback(() => {
    setTitleInput('');
    setWhyInput('');
    setCategoryInput('PERSONAL');
    setTrackerTypeInput('HABIT');
    setTargetInput('');
    setUnitInput('');
    setMilestonesInput('');
    setPinnedInput(false);
    setFormError(null);
  }, []);

  const openAddModal = useCallback(() => {
    resetForm();
    setIsAddModalVisible(true);
  }, [resetForm]);

  const closeAddModal = useCallback(() => {
    if (saving) {
      return;
    }
    setIsAddModalVisible(false);
  }, [saving]);

  const handleCreateResolution = useCallback(async () => {
    const trimmedTitle = titleInput.trim();
    if (!trimmedTitle) {
      setFormError('Judul resolusi wajib diisi.');
      return;
    }

    let parsedTarget: number | null = null;
    if (trackerTypeInput !== 'MILESTONE' && targetInput.trim().length > 0) {
      const normalized = targetInput.trim().replace(',', '.');
      const numericTarget = Number(normalized);
      if (!Number.isFinite(numericTarget) || numericTarget <= 0) {
        setFormError('Target harus berupa angka lebih dari 0.');
        return;
      }
      parsedTarget = numericTarget;
    }

    const initialMilestones =
      trackerTypeInput === 'MILESTONE'
        ? milestonesInput
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line.length > 0)
        : [];

    setSaving(true);
    setFormError(null);

    try {
      await createResolution({
        title: trimmedTitle,
        whyReason: whyInput,
        category: categoryInput,
        trackerType: trackerTypeInput,
        targetValue: parsedTarget,
        unit: trackerTypeInput === 'MILESTONE' ? 'tahap' : unitInput,
        year: ACTIVE_YEAR,
        isPinnedToWidget: pinnedInput,
        initialMilestones,
      });

      setIsAddModalVisible(false);
      resetForm();
      await loadResolutions(false);
      void refreshResolutionWidget();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Gagal menyimpan resolusi.'
      );
    } finally {
      setSaving(false);
    }
  }, [
    categoryInput,
    loadResolutions,
    milestonesInput,
    pinnedInput,
    resetForm,
    targetInput,
    titleInput,
    trackerTypeInput,
    unitInput,
    whyInput,
  ]);

  const handleQuickCheckIn = useCallback(
    async (resolution: Resolution) => {
      if (busyId !== null) {
        return;
      }

      setBusyId(resolution.id);
      try {
        setErrorMessage(null);
        await addCheckIn({
          resolutionId: resolution.id,
          valueDelta: 1,
          status: 'ON_TRACK',
        });
        await loadResolutions(false);
        void refreshResolutionWidget();
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Gagal mencatat check-in.'
        );
      } finally {
        setBusyId(null);
      }
    },
    [busyId, loadResolutions]
  );

  const handleTogglePin = useCallback(
    async (resolution: Resolution) => {
      setBusyId(resolution.id);
      try {
        setErrorMessage(null);
        await setResolutionPinned(resolution.id, !resolution.isPinnedToWidget);
        setSelectedResolutionId(null);
        await loadResolutions(false);
        void refreshResolutionWidget();
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Gagal mengubah status pin.'
        );
      } finally {
        setBusyId(null);
      }
    },
    [loadResolutions]
  );

  const handleChangeStatus = useCallback(
    async (resolution: Resolution, nextStatus: ResolutionStatus) => {
      setBusyId(resolution.id);
      try {
        setErrorMessage(null);
        await updateResolutionStatus(resolution.id, nextStatus);
        setSelectedResolutionId(null);
        await loadResolutions(false);
        void refreshResolutionWidget();
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Gagal memperbarui status.'
        );
      } finally {
        setBusyId(null);
      }
    },
    [loadResolutions]
  );

  const handleConfirmDelete = useCallback(
    (resolution: Resolution) => {
      Alert.alert(
        'Hapus resolusi?',
        `Resolusi "${resolution.title}" beserta seluruh milestone dan check-in akan ikut terhapus.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                setBusyId(resolution.id);
                try {
                  setErrorMessage(null);
                  await deleteResolution(resolution.id);
                  setSelectedResolutionId(null);
                  await loadResolutions(false);
                  void refreshResolutionWidget();
                } catch (error) {
                  setErrorMessage(
                    error instanceof Error
                      ? error.message
                      : 'Gagal menghapus resolusi.'
                  );
                } finally {
                  setBusyId(null);
                }
              })();
            },
          },
        ]
      );
    },
    [loadResolutions]
  );

  const listHeader = (
    <View style={styles.headerContainer}>
      <View style={styles.titleRow}>
        <View>
          <Text style={[styles.brand, { color: colors.text }]}>
            yourRESOLUTION
          </Text>
          <Text style={[styles.yearLabel, { color: colors.textSecondary }]}>
            Target tahun {ACTIVE_YEAR}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.summaryRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryItem}>
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {summary.activeCount}
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Aktif
          </Text>
        </View>

        <View
          style={[styles.summaryDivider, { backgroundColor: colors.border }]}
        />

        <View style={styles.summaryItem}>
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {summary.completedCount}
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Selesai
          </Text>
        </View>

        <View
          style={[styles.summaryDivider, { backgroundColor: colors.border }]}
        />

        <View style={styles.summaryItem}>
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {summary.hasMeasurable ? `${summary.avgProgress}%` : '-'}
          </Text>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            Progres
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        <Pressable
          onPress={() => setSelectedCategory('ALL')}
          style={[
            styles.chip,
            {
              backgroundColor:
                selectedCategory === 'ALL' ? colors.accent : colors.surface,
              borderColor:
                selectedCategory === 'ALL' ? colors.accent : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              {
                color:
                  selectedCategory === 'ALL'
                    ? colors.accentText
                    : colors.textSecondary,
              },
            ]}
          >
            Semua
          </Text>
        </Pressable>

        {CATEGORY_OPTIONS.map((category) => {
          const active = selectedCategory === category;
          return (
            <Pressable
              key={category}
              onPress={() => setSelectedCategory(category)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.accent : colors.surface,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: active ? colors.accentText : colors.textSecondary,
                  },
                ]}
              >
                {CATEGORY_LABELS[category]}
              </Text>
            </Pressable>
          );
        })}

        {archivedCount > 0 || selectedCategory === 'ARCHIVED' ? (
          <Pressable
            onPress={() => setSelectedCategory('ARCHIVED')}
            style={[
              styles.chip,
              {
                backgroundColor:
                  selectedCategory === 'ARCHIVED'
                    ? colors.accent
                    : colors.surface,
                borderColor:
                  selectedCategory === 'ARCHIVED'
                    ? colors.accent
                    : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    selectedCategory === 'ARCHIVED'
                      ? colors.accentText
                      : colors.textSecondary,
                },
              ]}
            >
              Arsip ({archivedCount})
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {errorMessage ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.danger },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.danger }]}>
            {errorMessage}
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.content}>
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="small" color={colors.text} />
          </View>
        ) : (
          <FlatList
            data={filteredResolutions}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <ResolutionCard
                resolution={item}
                colors={colors}
                busy={busyId === item.id}
                onPress={(selected) => {
                  router.push({
                    pathname: '/resolution/[id]',
                    params: { id: String(selected.id) },
                  });
                }}
                onLongPress={(selected) => {
                  setSelectedResolutionId(selected.id);
                }}
                onQuickCheckIn={handleQuickCheckIn}
              />
            )}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {selectedCategory === 'ALL'
                    ? `Belum ada resolusi ${ACTIVE_YEAR}`
                    : selectedCategory === 'ARCHIVED'
                      ? 'Belum ada resolusi di arsip'
                      : `Belum ada di ${CATEGORY_LABELS[selectedCategory]}`}
                </Text>
                <Text
                  style={[styles.emptySubtitle, { color: colors.textSecondary }]}
                >
                  {selectedCategory === 'ARCHIVED'
                    ? 'Resolusi yang diarsipkan akan tersimpan di sini dan bisa diaktifkan kembali kapan saja.'
                    : 'Mulai dari satu target kecil yang paling penting untuk tahun depan.'}
                </Text>
                {selectedCategory !== 'ARCHIVED' ? (
                  <Pressable
                    onPress={openAddModal}
                    style={[
                      styles.emptyButton,
                      { backgroundColor: colors.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.emptyButtonText,
                        { color: colors.accentText },
                      ]}
                    >
                      Tambah Resolusi
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            }
            ItemSeparatorComponent={ListSeparator}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  void loadResolutions(true);
                }}
                tintColor={colors.text}
              />
            }
          />
        )}

        {!loading && resolutions.length > 0 ? (
          <Pressable
            onPress={openAddModal}
            accessibilityRole="button"
            accessibilityLabel="Tambah resolusi baru"
            style={({ pressed }) => [
              styles.fab,
              {
                backgroundColor: colors.accent,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.fabText, { color: colors.accentText }]}>
              + Resolusi
            </Text>
          </Pressable>
        ) : null}
      </View>

      <BottomNav activeTab="home" />


      <Modal
        visible={isAddModalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeAddModal}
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
                Resolusi Baru
              </Text>
              <Pressable onPress={closeAddModal} hitSlop={8}>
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

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.formContent}
            >
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>Judul</Text>
                <TextInput
                  value={titleInput}
                  onChangeText={setTitleInput}
                  placeholder="Contoh: Baca 12 buku"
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
                  value={whyInput}
                  onChangeText={setWhyInput}
                  placeholder="Tulis alasan singkat supaya tetap ingat tujuannya"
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

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>
                  Kategori
                </Text>
                <View style={styles.wrapChips}>
                  {CATEGORY_OPTIONS.map((category) => {
                    const active = categoryInput === category;
                    return (
                      <Pressable
                        key={category}
                        onPress={() => setCategoryInput(category)}
                        style={[
                          styles.formChip,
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
                          {CATEGORY_LABELS[category]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>
                  Tipe Tracker
                </Text>
                <View style={styles.segmentedRow}>
                  {TRACKER_TYPE_OPTIONS.map((type) => {
                    const active = trackerTypeInput === type;
                    return (
                      <Pressable
                        key={type}
                        onPress={() => setTrackerTypeInput(type)}
                        style={[
                          styles.segment,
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
                          {TRACKER_TYPE_LABELS[type]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {trackerTypeInput !== 'MILESTONE' ? (
                <View style={styles.twoColumnRow}>
                  <View style={[styles.field, styles.halfField]}>
                    <Text style={[styles.label, { color: colors.text }]}>
                      Target (opsional)
                    </Text>
                    <TextInput
                      value={targetInput}
                      onChangeText={setTargetInput}
                      placeholder="12"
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

                  <View style={[styles.field, styles.halfField]}>
                    <Text style={[styles.label, { color: colors.text }]}>
                      Satuan (opsional)
                    </Text>
                    <TextInput
                      value={unitInput}
                      onChangeText={setUnitInput}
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
              ) : (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.text }]}>
                    Tahap awal (1 baris per tahap)
                  </Text>
                  <TextInput
                    value={milestonesInput}
                    onChangeText={setMilestonesInput}
                    placeholder={'Riset materi\nBuat prototype\nRilis versi awal'}
                    placeholderTextColor={colors.textMuted}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    style={[
                      styles.input,
                      styles.milestonesInput,
                      {
                        color: colors.text,
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                </View>
              )}

              <View
                style={[
                  styles.switchRow,
                  { borderColor: colors.border },
                ]}
              >
                <View style={styles.switchLabelGroup}>
                  <Text style={[styles.label, { color: colors.text }]}>
                    Pin ke atas
                  </Text>
                  <Text
                    style={[styles.switchHint, { color: colors.textSecondary }]}
                  >
                    Prioritas utama untuk tampilan & widget nanti
                  </Text>
                </View>
                <Switch
                  value={pinnedInput}
                  onValueChange={setPinnedInput}
                  trackColor={{
                    false: colors.border,
                    true: colors.progressFill,
                  }}
                  thumbColor={colors.surface}
                />
              </View>

              {formError ? (
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {formError}
                </Text>
              ) : null}

              <Pressable
                disabled={saving}
                onPress={() => {
                  void handleCreateResolution();
                }}
                style={({ pressed }) => [
                  styles.submitButton,
                  {
                    backgroundColor: colors.accent,
                    opacity: saving ? 0.55 : pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.submitButtonText,
                    { color: colors.accentText },
                  ]}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Resolusi'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={selectedResolution !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedResolutionId(null)}
      >
        <Pressable
          onPress={() => setSelectedResolutionId(null)}
          style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}
        >
          {selectedResolution ? (
            <Pressable
              onPress={(event) => event.stopPropagation()}
              style={[
                styles.actionSheet,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.actionMeta, { color: colors.textSecondary }]}>
                {CATEGORY_LABELS[selectedResolution.category]} ·{' '}
                {STATUS_LABELS[selectedResolution.status]}
              </Text>
              <Text style={[styles.actionTitle, { color: colors.text }]}>
                {selectedResolution.title}
              </Text>
              {selectedResolution.whyReason.length > 0 ? (
                <Text
                  style={[
                    styles.actionWhy,
                    { color: colors.textSecondary },
                  ]}
                >
                  {selectedResolution.whyReason}
                </Text>
              ) : null}

              <View
                style={[
                  styles.actionList,
                  { borderTopColor: colors.border },
                ]}
              >
                <Pressable
                  disabled={busyId === selectedResolution.id}
                  onPress={() => {
                    void handleTogglePin(selectedResolution);
                  }}
                  style={[
                    styles.actionButton,
                    { backgroundColor: colors.background },
                  ]}
                >
                  <Text
                    style={[styles.actionButtonText, { color: colors.text }]}
                  >
                    {selectedResolution.isPinnedToWidget
                      ? 'Lepas Pin Prioritas'
                      : 'Pin sebagai Prioritas'}
                  </Text>
                </Pressable>

                {selectedResolution.status === 'ACTIVE' ? (
                  <>
                    <Pressable
                      disabled={busyId === selectedResolution.id}
                      onPress={() => {
                        void handleChangeStatus(selectedResolution, 'COMPLETED');
                      }}
                      style={[
                        styles.actionButton,
                        { backgroundColor: colors.background },
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionButtonText,
                          { color: colors.statusCompleted },
                        ]}
                      >
                        Tandai Selesai
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={busyId === selectedResolution.id}
                      onPress={() => {
                        void handleChangeStatus(selectedResolution, 'PAUSED');
                      }}
                      style={[
                        styles.actionButton,
                        { backgroundColor: colors.background },
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionButtonText,
                          { color: colors.statusPaused },
                        ]}
                      >
                        Jeda Sementara
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <Pressable
                    disabled={busyId === selectedResolution.id}
                    onPress={() => {
                      void handleChangeStatus(selectedResolution, 'ACTIVE');
                    }}
                    style={[
                      styles.actionButton,
                      { backgroundColor: colors.background },
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionButtonText,
                        { color: colors.text },
                      ]}
                    >
                      Aktifkan Kembali
                    </Text>
                  </Pressable>
                )}

                {selectedResolution.status !== 'ARCHIVED' ? (
                  <Pressable
                    disabled={busyId === selectedResolution.id}
                    onPress={() => {
                      void handleChangeStatus(selectedResolution, 'ARCHIVED');
                    }}
                    style={[
                      styles.actionButton,
                      { backgroundColor: colors.background },
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionButtonText,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Arsipkan Resolusi
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  disabled={busyId === selectedResolution.id}
                  onPress={() => handleConfirmDelete(selectedResolution)}
                  style={[
                    styles.actionButton,
                    { backgroundColor: colors.background },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      { color: colors.danger },
                    ]}
                  >
                    Hapus Resolusi
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 96,
  },
  headerContainer: {
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  yearLabel: {
    fontSize: 13,
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingVertical: 14,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  summaryLabel: {
    fontSize: 12,
  },
  summaryDivider: {
    width: 1,
    height: 28,
  },
  chipRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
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
  separator: {
    height: 12,
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 10,
    marginTop: Spacing.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: Spacing.xs,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  emptyButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.md,
    zIndex: 10,
    elevation: 4,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: Radius.pill,
  },
  fabText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '88%',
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
  formContent: {
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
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
  milestonesInput: {
    minHeight: 84,
  },
  wrapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  formChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  segment: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  twoColumnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  halfField: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
  },
  switchLabelGroup: {
    flex: 1,
    gap: 2,
  },
  switchHint: {
    fontSize: 12,
  },
  submitButton: {
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  actionSheet: {
    margin: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 8,
  },
  actionMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  actionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  actionWhy: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionList: {
    borderTopWidth: 1,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  actionButton: {
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
});