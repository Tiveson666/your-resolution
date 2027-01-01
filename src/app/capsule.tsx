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
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomNav } from '../components/BottomNav';
import { ACTIVE_YEAR } from '../constants/config';
import { getThemeColors, Radius, Spacing } from '../constants/theme';
import {
  createTimeCapsule,
  deleteTimeCapsule,
  getTimeCapsules,
  isValidIsoDate,
  openTimeCapsule,
} from '../db/capsuleRepo';
import type { TimeCapsule } from '../types/resolution';
import {
  formatShortDate,
  getDaysUntil,
  getTodayDateString,
  toLocalDateString,
} from '../utils/date';

type UnlockPreset = 'Q1' | 'MID_YEAR' | 'YEAR_END' | 'CUSTOM';
type CapsuleState = 'LOCKED' | 'READY' | 'OPENED';

interface PresetOption {
  key: UnlockPreset;
  label: string;
  dateValue: string | null;
}

const PRESET_OPTIONS: readonly PresetOption[] = [
  { key: 'Q1', label: 'Akhir Q1', dateValue: `${ACTIVE_YEAR}-03-31` },
  { key: 'MID_YEAR', label: 'Tengah Tahun', dateValue: `${ACTIVE_YEAR}-06-30` },
  { key: 'YEAR_END', label: `Akhir ${ACTIVE_YEAR}`, dateValue: `${ACTIVE_YEAR}-12-31` },
  { key: 'CUSTOM', label: 'Custom', dateValue: null },
];

const STATE_LABELS: Record<CapsuleState, string> = {
  LOCKED: 'Terkunci',
  READY: 'Siap Dibuka',
  OPENED: 'Terbuka',
};

function getCapsuleState(capsule: TimeCapsule, todayStr: string): CapsuleState {
  if (todayStr < capsule.unlockDate) {
    return 'LOCKED';
  }
  if (capsule.openedAt === null) {
    return 'READY';
  }
  return 'OPENED';
}

function formatCreatedTimestamp(millis: number): string {
  return formatShortDate(toLocalDateString(new Date(millis)));
}

export default function CapsuleScreen() {
  const colorScheme = useColorScheme();
  const colors = useMemo(() => getThemeColors(colorScheme), [colorScheme]);

  const [capsules, setCapsules] = useState<TimeCapsule[]>([]);
  const [todayStr, setTodayStr] = useState<string>(() => getTodayDateString());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [preset, setPreset] = useState<UnlockPreset>('YEAR_END');
  const [customDateInput, setCustomDateInput] = useState(`${ACTIVE_YEAR}-06-30`);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [activeCapsule, setActiveCapsule] = useState<TimeCapsule | null>(null);

  const loadCapsules = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }

    try {
      setErrorMessage(null);
      setTodayStr(getTodayDateString());
      const rows = await getTimeCapsules();
      setCapsules(rows);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal memuat kapsul waktu.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCapsules(false);
    }, [loadCapsules])
  );

  const sections = useMemo(() => {
    const ready: TimeCapsule[] = [];
    const locked: TimeCapsule[] = [];
    const opened: TimeCapsule[] = [];

    for (const capsule of capsules) {
      const state = getCapsuleState(capsule, todayStr);
      if (state === 'READY') {
        ready.push(capsule);
      } else if (state === 'LOCKED') {
        locked.push(capsule);
      } else {
        opened.push(capsule);
      }
    }

    return { ready, locked, opened };
  }, [capsules, todayStr]);

  const selectedUnlockDate = useMemo(() => {
    const match = PRESET_OPTIONS.find((item) => item.key === preset);
    if (match && match.dateValue) {
      return match.dateValue;
    }
    return customDateInput.trim();
  }, [customDateInput, preset]);

  const resetForm = useCallback(() => {
    setTitleInput('');
    setMessageInput('');
    setPreset('YEAR_END');
    setCustomDateInput(`${ACTIVE_YEAR}-06-30`);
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

  const handleSaveCapsule = useCallback(async () => {
    const trimmedTitle = titleInput.trim();
    const trimmedMessage = messageInput.trim();

    if (!trimmedTitle) {
      setFormError('Judul kapsul wajib diisi.');
      return;
    }

    if (!trimmedMessage) {
      setFormError('Tulis pesan untuk dirimu di masa depan.');
      return;
    }

    if (!isValidIsoDate(selectedUnlockDate)) {
      setFormError('Format tanggal buka harus YYYY-MM-DD yang valid.');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const parsedYear = Number(selectedUnlockDate.slice(0, 4)) || ACTIVE_YEAR;
      await createTimeCapsule({
        title: trimmedTitle,
        message: trimmedMessage,
        unlockDate: selectedUnlockDate,
        year: parsedYear,
      });
      setIsAddModalVisible(false);
      resetForm();
      await loadCapsules(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Gagal menyimpan kapsul.'
      );
    } finally {
      setSaving(false);
    }
  }, [
    loadCapsules,
    messageInput,
    resetForm,
    selectedUnlockDate,
    titleInput,
  ]);

  const handleOpenCapsule = useCallback(
    async (capsule: TimeCapsule) => {
      if (busyId !== null) {
        return;
      }

      setBusyId(capsule.id);
      try {
        setErrorMessage(null);
        const currentToday = getTodayDateString();
        setTodayStr(currentToday);
        const unlocked = await openTimeCapsule(capsule.id, currentToday);
        setActiveCapsule(unlocked);
        await loadCapsules(false);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'Kapsul belum bisa dibuka.'
        );
      } finally {
        setBusyId(null);
      }
    },
    [busyId, loadCapsules]
  );

  const handleConfirmDelete = useCallback(
    (capsule: TimeCapsule) => {
      if (busyId !== null) {
        return;
      }

      Alert.alert(
        'Hapus kapsul waktu?',
        `Kapsul "${capsule.title}" akan dihapus permanen beserta pesannya.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                setBusyId(capsule.id);
                try {
                  setErrorMessage(null);
                  await deleteTimeCapsule(capsule.id);
                  setActiveCapsule((prev) =>
                    prev?.id === capsule.id ? null : prev
                  );
                  await loadCapsules(false);
                } catch (error) {
                  setErrorMessage(
                    error instanceof Error
                      ? error.message
                      : 'Gagal menghapus kapsul.'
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
    [busyId, loadCapsules]
  );

  const renderCapsuleCard = (capsule: TimeCapsule) => {
    const state = getCapsuleState(capsule, todayStr);
    const daysLeft = getDaysUntil(capsule.unlockDate, todayStr);
    const busy = busyId === capsule.id;
    const badgeColor =
      state === 'READY'
        ? colors.progressFill
        : state === 'LOCKED'
          ? colors.statusPaused
          : colors.textSecondary;

    return (
      <View
        key={capsule.id}
        style={[
          styles.capsuleCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.capsuleTopRow}>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: badgeColor }]}>
              {STATE_LABELS[state]}
            </Text>
          </View>

          <Pressable
            disabled={busy}
            hitSlop={8}
            onPress={() => handleConfirmDelete(capsule)}
          >
            <Text style={[styles.deleteLink, { color: colors.textMuted }]}>
              Hapus
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.capsuleTitle, { color: colors.text }]}>
          {capsule.title}
        </Text>

        {state === 'LOCKED' ? (
          <Text
            style={[
              styles.capsuleLockedText,
              { color: colors.textSecondary },
            ]}
          >
            Pesan terkunci hingga {formatShortDate(capsule.unlockDate)} (
            {daysLeft === 0 ? 'sebentar lagi' : `${daysLeft} hari lagi`}).
          </Text>
        ) : (
          <Text
            style={[
              styles.capsuleLockedText,
              { color: colors.textSecondary },
            ]}
          >
            {state === 'READY'
              ? `Tanggal buka tercapai (${formatShortDate(capsule.unlockDate)}). Pesanmu sudah bisa dibaca.`
              : `Dibuka pada ${formatCreatedTimestamp(capsule.openedAt ?? capsule.createdAt)}.`}
          </Text>
        )}

        <Text style={[styles.capsuleMeta, { color: colors.textMuted }]}>
          Ditulis {formatCreatedTimestamp(capsule.createdAt)}
        </Text>

        {state !== 'LOCKED' ? (
          <Pressable
            disabled={busy}
            onPress={() => {
              void handleOpenCapsule(capsule);
            }}
            style={({ pressed }) => [
              styles.actionButton,
              {
                backgroundColor:
                  state === 'READY' ? colors.accent : colors.background,
                borderColor:
                  state === 'READY' ? colors.accent : colors.border,
                opacity: busy ? 0.55 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.actionButtonText,
                {
                  color:
                    state === 'READY' ? colors.accentText : colors.text,
                },
              ]}
            >
              {busy
                ? 'Membuka...'
                : state === 'READY'
                  ? 'Buka Kapsul'
                  : 'Baca Pesan'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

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
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  void loadCapsules(true);
                }}
                tintColor={colors.text}
              />
            }
          >
            <View style={styles.headerBlock}>
              <Text style={[styles.title, { color: colors.text }]}>
                Time Capsule
              </Text>
              <Text
                style={[styles.subtitle, { color: colors.textSecondary }]}
              >
                Pesan terkunci untuk dirimu di {ACTIVE_YEAR}
              </Text>
            </View>

            <View
              style={[
                styles.summaryRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {sections.ready.length}
                </Text>
                <Text
                  style={[
                    styles.summaryLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  Siap buka
                </Text>
              </View>

              <View
                style={[
                  styles.summaryDivider,
                  { backgroundColor: colors.border },
                ]}
              />

              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {sections.locked.length}
                </Text>
                <Text
                  style={[
                    styles.summaryLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  Terkunci
                </Text>
              </View>

              <View
                style={[
                  styles.summaryDivider,
                  { backgroundColor: colors.border },
                ]}
              />

              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {sections.opened.length}
                </Text>
                <Text
                  style={[
                    styles.summaryLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  Terbuka
                </Text>
              </View>
            </View>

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

            {capsules.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  Belum ada kapsul waktu
                </Text>
                <Text
                  style={[
                    styles.emptySubtitle,
                    { color: colors.textSecondary },
                  ]}
                >
                  Tulis harapan, pesan jujur, atau pengingat singkat yang baru
                  bisa dibuka di pertengahan atau akhir {ACTIVE_YEAR}.
                </Text>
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
                    Tulis Kapsul Pertama
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                {sections.ready.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <View style={styles.sectionHeader}>
                      <Text
                        style={[styles.sectionTitle, { color: colors.text }]}
                      >
                        Siap Dibuka
                      </Text>
                      <Text
                        style={[
                          styles.sectionCount,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {sections.ready.length}
                      </Text>
                    </View>
                    <View style={styles.listGap}>
                      {sections.ready.map(renderCapsuleCard)}
                    </View>
                  </View>
                ) : null}

                {sections.locked.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <View style={styles.sectionHeader}>
                      <Text
                        style={[styles.sectionTitle, { color: colors.text }]}
                      >
                        Masih Terkunci
                      </Text>
                      <Text
                        style={[
                          styles.sectionCount,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {sections.locked.length}
                      </Text>
                    </View>
                    <View style={styles.listGap}>
                      {sections.locked.map(renderCapsuleCard)}
                    </View>
                  </View>
                ) : null}

                {sections.opened.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <View style={styles.sectionHeader}>
                      <Text
                        style={[styles.sectionTitle, { color: colors.text }]}
                      >
                        Sudah Dibuka
                      </Text>
                      <Text
                        style={[
                          styles.sectionCount,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {sections.opened.length}
                      </Text>
                    </View>
                    <View style={styles.listGap}>
                      {sections.opened.map(renderCapsuleCard)}
                    </View>
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        )}

        {!loading && capsules.length > 0 ? (
          <Pressable
            onPress={openAddModal}
            accessibilityRole="button"
            accessibilityLabel="Tulis kapsul waktu baru"
            style={({ pressed }) => [
              styles.fab,
              {
                backgroundColor: colors.accent,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.fabText, { color: colors.accentText }]}>
              + Kapsul
            </Text>
          </Pressable>
        ) : null}
      </View>

      <BottomNav activeTab="capsule" />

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
                Tulis Kapsul Waktu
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
                  placeholder={`Contoh: Untuk gua di akhir ${ACTIVE_YEAR}`}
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
                  Pesan Rahasia
                </Text>
                <TextInput
                  value={messageInput}
                  onChangeText={setMessageInput}
                  placeholder="Tulis pesan yang ingin kamu baca ulang nanti..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    styles.messageInput,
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
                  Tanggal Buka
                </Text>
                <View style={styles.presetRow}>
                  {PRESET_OPTIONS.map((item) => {
                    const active = preset === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => setPreset(item.key)}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: active
                              ? colors.accent
                              : colors.background,
                            borderColor: active
                              ? colors.accent
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            {
                              color: active
                                ? colors.accentText
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {preset === 'CUSTOM' ? (
                  <>
                    <TextInput
                      value={customDateInput}
                      onChangeText={setCustomDateInput}
                      placeholder={`YYYY-MM-DD (contoh: ${ACTIVE_YEAR}-08-17)`}
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[
                        styles.input,
                        {
                          color: colors.text,
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                        },
                      ]}
                    />
                    {isValidIsoDate(selectedUnlockDate) &&
                    selectedUnlockDate <= todayStr ? (
                      <Text
                        style={[
                          styles.helperText,
                          { color: colors.statusPaused },
                        ]}
                      >
                        Tanggal ini sudah tiba atau lewat — kapsul akan langsung
                        siap dibuka setelah disimpan.
                      </Text>
                    ) : null}
                  </>
                ) : (
                  <Text
                    style={[styles.helperText, { color: colors.textSecondary }]}
                  >
                    Akan terkunci otomatis hingga{' '}
                    {isValidIsoDate(selectedUnlockDate)
                      ? formatShortDate(selectedUnlockDate)
                      : selectedUnlockDate}
                    .
                  </Text>
                )}
              </View>

              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                Setelah disimpan, isi pesan tidak bisa dilihat atau diedit
                hingga tanggal buka tercapai.
              </Text>

              {formError ? (
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {formError}
                </Text>
              ) : null}

              <Pressable
                disabled={saving}
                onPress={() => {
                  void handleSaveCapsule();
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
                  {saving ? 'Mengunci...' : 'Kunci & Simpan Kapsul'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={activeCapsule !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveCapsule(null)}
      >
        <Pressable
          onPress={() => setActiveCapsule(null)}
          style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}
        >
          {activeCapsule ? (
            <Pressable
              onPress={(event) => event.stopPropagation()}
              style={[
                styles.readCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.readMeta, { color: colors.progressFill }]}>
                Kapsul Terbuka
              </Text>
              <Text style={[styles.readTitle, { color: colors.text }]}>
                {activeCapsule.title}
              </Text>
              <Text
                style={[styles.readDateInfo, { color: colors.textMuted }]}
              >
                Ditulis {formatCreatedTimestamp(activeCapsule.createdAt)} ·
                Jadwal buka {formatShortDate(activeCapsule.unlockDate)}
              </Text>

              <View
                style={[
                  styles.readDivider,
                  { backgroundColor: colors.border },
                ]}
              />

              <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.readScroll}
              >
                <Text
                  style={[styles.readMessage, { color: colors.text }]}
                >
                  {activeCapsule.message}
                </Text>
              </ScrollView>

              <Pressable
                onPress={() => setActiveCapsule(null)}
                style={[
                  styles.submitButton,
                  { backgroundColor: colors.accent },
                ]}
              >
                <Text
                  style={[
                    styles.submitButtonText,
                    { color: colors.accentText },
                  ]}
                >
                  Tutup
                </Text>
              </Pressable>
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
  content: {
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
    paddingBottom: 96,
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
  errorBanner: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 12,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 10,
    marginTop: Spacing.xs,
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
  sectionBlock: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  listGap: {
    gap: 10,
  },
  capsuleCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 8,
  },
  capsuleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  deleteLink: {
    fontSize: 12,
    fontWeight: '500',
  },
  capsuleTitle: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  capsuleLockedText: {
    fontSize: 13,
    lineHeight: 19,
  },
  capsuleMeta: {
    fontSize: 11,
  },
  actionButton: {
    marginTop: 4,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '700',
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
    gap: 8,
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
  messageInput: {
    minHeight: 120,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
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
  readCard: {
    margin: Spacing.md,
    maxHeight: '78%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 8,
  },
  readMeta: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  readTitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
  },
  readDateInfo: {
    fontSize: 12,
  },
  readDivider: {
    height: 1,
    marginVertical: 4,
  },
  readScroll: {
    maxHeight: 280,
    marginBottom: Spacing.sm,
  },
  readMessage: {
    fontSize: 15,
    lineHeight: 23,
  },
});