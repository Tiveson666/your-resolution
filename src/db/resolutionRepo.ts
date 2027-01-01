import type { SQLiteDatabase } from 'expo-sqlite';
import { ACTIVE_YEAR } from '../constants/config';
import { getDatabase, runInTransaction } from './database';
import type {
  CheckIn,
  CheckInRow,
  CheckInStatus,
  Milestone,
  MilestoneRow,
  Resolution,
  ResolutionCategory,
  ResolutionRow,
  ResolutionStatus,
  ResolutionWithDetails,
  TrackerType,
} from '../types/resolution';
import { getTodayDateString, isValidIsoDate } from '../utils/date';

export interface ResolutionFilter {
  year?: number;
  status?: ResolutionStatus;
  category?: ResolutionCategory;
}

export interface CreateResolutionInput {
  title: string;
  whyReason?: string;
  category?: ResolutionCategory;
  trackerType?: TrackerType;
  targetValue?: number | null;
  currentValue?: number;
  unit?: string;
  year?: number;
  isPinnedToWidget?: boolean;
  sortOrder?: number;
  targetDateMillis?: number | null;
  initialMilestones?: string[];
}

export interface UpdateResolutionInput {
  id: number;
  title?: string;
  whyReason?: string;
  category?: ResolutionCategory;
  trackerType?: TrackerType;
  status?: ResolutionStatus;
  targetValue?: number | null;
  currentValue?: number;
  unit?: string;
  isPinnedToWidget?: boolean;
  sortOrder?: number;
  targetDateMillis?: number | null;
}

export interface AddCheckInInput {
  resolutionId: number;
  valueDelta?: number;
  status?: CheckInStatus;
  note?: string;
  checkInDate?: string;
}

export interface CheckInRangeStats {
  distinctDays: number;
  totalDelta: number;
  totalEntries: number;
}

function mapResolution(row: ResolutionRow): Resolution {
  return {
    id: row.id,
    title: row.title,
    whyReason: row.why_reason,
    category: row.category,
    trackerType: row.tracker_type,
    status: row.status,
    targetValue: row.target_value,
    currentValue: row.current_value,
    unit: row.unit,
    year: row.year,
    isPinnedToWidget: row.is_pinned_to_widget === 1,
    sortOrder: row.sort_order,
    targetDateMillis: row.target_date_millis,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMilestone(row: MilestoneRow): Milestone {
  return {
    id: row.id,
    resolutionId: row.resolution_id,
    title: row.title,
    isCompleted: row.is_completed === 1,
    sortOrder: row.sort_order,
    dueDateMillis: row.due_date_millis,
    completedAt: row.completed_at,
  };
}

function mapCheckIn(row: CheckInRow): CheckIn {
  return {
    id: row.id,
    resolutionId: row.resolution_id,
    checkInDate: row.check_in_date,
    valueDelta: row.value_delta,
    status: row.status,
    note: row.note,
    createdAt: row.created_at,
  };
}

async function syncMilestoneCounts(
  db: SQLiteDatabase,
  resolutionId: number,
  now: number
): Promise<void> {
  const resolution = await db.getFirstAsync<{ tracker_type: TrackerType }>(
    'SELECT tracker_type FROM resolutions WHERE id = ?;',
    [resolutionId]
  );

  if (!resolution || resolution.tracker_type !== 'MILESTONE') {
    await db.runAsync(
      'UPDATE resolutions SET updated_at = ? WHERE id = ?;',
      [now, resolutionId]
    );
    return;
  }

  const counts = await db.getFirstAsync<{
    total_count: number;
    completed_count: number;
  }>(
    `SELECT
       COUNT(*) AS total_count,
       COALESCE(SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END), 0) AS completed_count
     FROM milestones
     WHERE resolution_id = ?;`,
    [resolutionId]
  );

  const totalCount = counts?.total_count ?? 0;
  const completedCount = counts?.completed_count ?? 0;

  await db.runAsync(
    'UPDATE resolutions SET current_value = ?, target_value = ?, updated_at = ? WHERE id = ?;',
    [completedCount, totalCount > 0 ? totalCount : null, now, resolutionId]
  );
}

export async function getResolutions(
  filter: ResolutionFilter = {}
): Promise<Resolution[]> {
  const db = await getDatabase();
  const conditions: string[] = ['year = ?'];
  const params: (string | number)[] = [filter.year ?? ACTIVE_YEAR];

  if (filter.status) {
    conditions.push('status = ?');
    params.push(filter.status);
  }

  if (filter.category) {
    conditions.push('category = ?');
    params.push(filter.category);
  }

  const rows = await db.getAllAsync<ResolutionRow>(
    `SELECT * FROM resolutions
     WHERE ${conditions.join(' AND ')}
     ORDER BY is_pinned_to_widget DESC, sort_order ASC, created_at DESC;`,
    params
  );

  return rows.map(mapResolution);
}

export async function getPinnedResolutionsForWidget(
  year = ACTIVE_YEAR,
  limit = 3
): Promise<Resolution[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ResolutionRow>(
    `SELECT * FROM resolutions
     WHERE year = ? AND is_pinned_to_widget = 1 AND status = 'ACTIVE'
     ORDER BY sort_order ASC, updated_at DESC
     LIMIT ?;`,
    [year, limit]
  );

  return rows.map(mapResolution);
}

export async function getResolutionById(id: number): Promise<Resolution | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ResolutionRow>(
    'SELECT * FROM resolutions WHERE id = ? LIMIT 1;',
    [id]
  );

  return row ? mapResolution(row) : null;
}

export async function getResolutionWithDetails(
  id: number
): Promise<ResolutionWithDetails | null> {
  const db = await getDatabase();
  const resolutionRow = await db.getFirstAsync<ResolutionRow>(
    'SELECT * FROM resolutions WHERE id = ? LIMIT 1;',
    [id]
  );

  if (!resolutionRow) {
    return null;
  }

  const milestoneRows = await db.getAllAsync<MilestoneRow>(
    'SELECT * FROM milestones WHERE resolution_id = ? ORDER BY sort_order ASC, id ASC;',
    [id]
  );

  const checkInRows = await db.getAllAsync<CheckInRow>(
    'SELECT * FROM check_ins WHERE resolution_id = ? ORDER BY check_in_date DESC, created_at DESC;',
    [id]
  );

  return {
    resolution: mapResolution(resolutionRow),
    milestones: milestoneRows.map(mapMilestone),
    checkIns: checkInRows.map(mapCheckIn),
  };
}

export async function createResolution(
  input: CreateResolutionInput
): Promise<number> {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    throw new Error('Judul resolusi wajib diisi.');
  }

  const db = await getDatabase();
  const now = Date.now();
  const trackerType = input.trackerType ?? 'MILESTONE';
  const cleanedMilestones = (input.initialMilestones ?? [])
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  const targetValue =
    input.targetValue !== undefined
      ? input.targetValue
      : trackerType === 'MILESTONE' && cleanedMilestones.length > 0
        ? cleanedMilestones.length
        : null;

  let createdId = 0;

  await runInTransaction(db, async (txn) => {
    const result = await txn.runAsync(
      `INSERT INTO resolutions (
        title,
        why_reason,
        category,
        tracker_type,
        status,
        target_value,
        current_value,
        unit,
        year,
        is_pinned_to_widget,
        sort_order,
        target_date_millis,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        trimmedTitle,
        (input.whyReason ?? '').trim(),
        input.category ?? 'PERSONAL',
        trackerType,
        targetValue,
        input.currentValue ?? 0,
        (input.unit ?? '').trim(),
        input.year ?? ACTIVE_YEAR,
        input.isPinnedToWidget ? 1 : 0,
        input.sortOrder ?? 0,
        input.targetDateMillis ?? null,
        now,
        now,
      ]
    );

    createdId = result.lastInsertRowId;

    for (let index = 0; index < cleanedMilestones.length; index += 1) {
      const milestoneTitle = cleanedMilestones[index];
      if (!milestoneTitle) {
        continue;
      }
      await txn.runAsync(
        `INSERT INTO milestones (
          resolution_id,
          title,
          is_completed,
          sort_order,
          due_date_millis,
          completed_at
        ) VALUES (?, ?, 0, ?, NULL, NULL);`,
        [createdId, milestoneTitle, index]
      );
    }
  });

  return createdId;
}

export async function updateResolution(
  input: UpdateResolutionInput
): Promise<boolean> {
  const db = await getDatabase();
  const now = Date.now();
  let updated = false;

  await runInTransaction(db, async (txn) => {
    const existing = await txn.getFirstAsync<ResolutionRow>(
      'SELECT * FROM resolutions WHERE id = ? LIMIT 1;',
      [input.id]
    );

    if (!existing) {
      return;
    }

    const nextTitle =
      input.title !== undefined ? input.title.trim() : existing.title;
    if (!nextTitle) {
      throw new Error('Judul resolusi wajib diisi.');
    }

    const nextTrackerType = input.trackerType ?? existing.tracker_type;
    const nextTargetValue =
      input.targetValue !== undefined
        ? input.targetValue
        : existing.target_value;
    const nextTargetDateMillis =
      input.targetDateMillis !== undefined
        ? input.targetDateMillis
        : existing.target_date_millis;

    await txn.runAsync(
      `UPDATE resolutions SET
        title = ?,
        why_reason = ?,
        category = ?,
        tracker_type = ?,
        status = ?,
        target_value = ?,
        current_value = ?,
        unit = ?,
        is_pinned_to_widget = ?,
        sort_order = ?,
        target_date_millis = ?,
        updated_at = ?
      WHERE id = ?;`,
      [
        nextTitle,
        input.whyReason !== undefined
          ? input.whyReason.trim()
          : existing.why_reason,
        input.category ?? existing.category,
        nextTrackerType,
        input.status ?? existing.status,
        nextTargetValue,
        input.currentValue ?? existing.current_value,
        input.unit !== undefined ? input.unit.trim() : existing.unit,
        input.isPinnedToWidget !== undefined
          ? input.isPinnedToWidget
            ? 1
            : 0
          : existing.is_pinned_to_widget,
        input.sortOrder ?? existing.sort_order,
        nextTargetDateMillis,
        now,
        input.id,
      ]
    );

    if (
      nextTrackerType === 'MILESTONE' &&
      existing.tracker_type !== 'MILESTONE'
    ) {
      await syncMilestoneCounts(txn, input.id, now);
    }

    updated = true;
  });

  return updated;
}

export async function updateResolutionStatus(
  id: number,
  status: ResolutionStatus
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE resolutions SET status = ?, updated_at = ? WHERE id = ?;',
    [status, Date.now(), id]
  );
}

export async function setResolutionPinned(
  id: number,
  isPinned: boolean
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE resolutions SET is_pinned_to_widget = ?, updated_at = ? WHERE id = ?;',
    [isPinned ? 1 : 0, Date.now(), id]
  );
}

export async function deleteResolution(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM resolutions WHERE id = ?;', [id]);
}

export async function addMilestone(
  resolutionId: number,
  title: string,
  dueDateMillis: number | null = null
): Promise<number> {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    throw new Error('Judul milestone wajib diisi.');
  }

  const db = await getDatabase();
  const now = Date.now();
  let milestoneId = 0;

  await runInTransaction(db, async (txn) => {
    const orderRow = await txn.getFirstAsync<{ next_order: number }>(
      'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM milestones WHERE resolution_id = ?;',
      [resolutionId]
    );

    const result = await txn.runAsync(
      `INSERT INTO milestones (
        resolution_id,
        title,
        is_completed,
        sort_order,
        due_date_millis,
        completed_at
      ) VALUES (?, ?, 0, ?, ?, NULL);`,
      [resolutionId, trimmedTitle, orderRow?.next_order ?? 0, dueDateMillis]
    );

    milestoneId = result.lastInsertRowId;
    await syncMilestoneCounts(txn, resolutionId, now);
  });

  return milestoneId;
}

export async function toggleMilestone(
  milestoneId: number,
  isCompleted: boolean
): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();

  await runInTransaction(db, async (txn) => {
    const existing = await txn.getFirstAsync<MilestoneRow>(
      'SELECT * FROM milestones WHERE id = ? LIMIT 1;',
      [milestoneId]
    );

    if (!existing) {
      return;
    }

    await txn.runAsync(
      'UPDATE milestones SET is_completed = ?, completed_at = ? WHERE id = ?;',
      [isCompleted ? 1 : 0, isCompleted ? now : null, milestoneId]
    );

    await syncMilestoneCounts(txn, existing.resolution_id, now);
  });
}

export async function deleteMilestone(milestoneId: number): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();

  await runInTransaction(db, async (txn) => {
    const existing = await txn.getFirstAsync<MilestoneRow>(
      'SELECT * FROM milestones WHERE id = ? LIMIT 1;',
      [milestoneId]
    );

    if (!existing) {
      return;
    }

    await txn.runAsync('DELETE FROM milestones WHERE id = ?;', [milestoneId]);
    await syncMilestoneCounts(txn, existing.resolution_id, now);
  });
}

export async function addCheckIn(input: AddCheckInInput): Promise<number> {
  const checkInDate = (input.checkInDate ?? getTodayDateString()).trim();
  if (!isValidIsoDate(checkInDate)) {
    throw new Error('Format tanggal check-in harus YYYY-MM-DD yang valid.');
  }

  const db = await getDatabase();
  const now = Date.now();
  let checkInId = 0;

  await runInTransaction(db, async (txn) => {
    const resolution = await txn.getFirstAsync<ResolutionRow>(
      'SELECT * FROM resolutions WHERE id = ? LIMIT 1;',
      [input.resolutionId]
    );

    if (!resolution) {
      throw new Error('Resolusi tidak ditemukan.');
    }

    const delta =
      input.valueDelta ?? (resolution.tracker_type === 'MILESTONE' ? 0 : 1);

    const result = await txn.runAsync(
      `INSERT INTO check_ins (
        resolution_id,
        check_in_date,
        value_delta,
        status,
        note,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?);`,
      [
        input.resolutionId,
        checkInDate,
        delta,
        input.status ?? 'ON_TRACK',
        (input.note ?? '').trim(),
        now,
      ]
    );

    checkInId = result.lastInsertRowId;

    if (resolution.tracker_type !== 'MILESTONE' && delta !== 0) {
      const nextValue = Math.max(0, resolution.current_value + delta);
      await txn.runAsync(
        'UPDATE resolutions SET current_value = ?, updated_at = ? WHERE id = ?;',
        [nextValue, now, input.resolutionId]
      );
    } else {
      await txn.runAsync(
        'UPDATE resolutions SET updated_at = ? WHERE id = ?;',
        [now, input.resolutionId]
      );
    }
  });

  return checkInId;
}

export async function deleteCheckIn(checkInId: number): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();

  await runInTransaction(db, async (txn) => {
    const existing = await txn.getFirstAsync<CheckInRow>(
      'SELECT * FROM check_ins WHERE id = ? LIMIT 1;',
      [checkInId]
    );

    if (!existing) {
      return;
    }

    await txn.runAsync('DELETE FROM check_ins WHERE id = ?;', [checkInId]);

    const resolution = await txn.getFirstAsync<ResolutionRow>(
      'SELECT * FROM resolutions WHERE id = ? LIMIT 1;',
      [existing.resolution_id]
    );

    if (!resolution) {
      return;
    }

    if (resolution.tracker_type !== 'MILESTONE' && existing.value_delta !== 0) {
      const nextValue = Math.max(0, resolution.current_value - existing.value_delta);
      await txn.runAsync(
        'UPDATE resolutions SET current_value = ?, updated_at = ? WHERE id = ?;',
        [nextValue, now, existing.resolution_id]
      );
    } else {
      await txn.runAsync(
        'UPDATE resolutions SET updated_at = ? WHERE id = ?;',
        [now, existing.resolution_id]
      );
    }
  });
}

export async function getCheckInStatsInRange(
  resolutionId: number,
  startDate: string,
  endDate: string
): Promise<CheckInRangeStats> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    distinct_days: number;
    total_delta: number;
    total_entries: number;
  }>(
    `SELECT
       COUNT(DISTINCT check_in_date) AS distinct_days,
       COALESCE(SUM(value_delta), 0) AS total_delta,
       COUNT(*) AS total_entries
     FROM check_ins
     WHERE resolution_id = ? AND check_in_date BETWEEN ? AND ?;`,
    [resolutionId, startDate, endDate]
  );

  return {
    distinctDays: row?.distinct_days ?? 0,
    totalDelta: row?.total_delta ?? 0,
    totalEntries: row?.total_entries ?? 0,
  };
}
export interface CheckInWithResolution extends CheckIn {
  resolutionTitle: string;
  resolutionCategory: ResolutionCategory;
}

interface CheckInWithResolutionRow extends CheckInRow {
  resolution_title: string;
  resolution_category: ResolutionCategory;
}

export async function getCheckInsInDateRange(
  year: number,
  startDate: string,
  endDate: string
): Promise<CheckInWithResolution[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<CheckInWithResolutionRow>(
    `SELECT
       c.id,
       c.resolution_id,
       c.check_in_date,
       c.value_delta,
       c.status,
       c.note,
       c.created_at,
       r.title AS resolution_title,
       r.category AS resolution_category
     FROM check_ins c
     INNER JOIN resolutions r ON r.id = c.resolution_id
     WHERE r.year = ? AND c.check_in_date BETWEEN ? AND ?
     ORDER BY c.check_in_date DESC, c.created_at DESC;`,
    [year, startDate, endDate]
  );

  return rows.map((row) => ({
    ...mapCheckIn(row),
    resolutionTitle: row.resolution_title,
    resolutionCategory: row.resolution_category,
  }));
}

export async function getCheckInDatesUpTo(
  year: number,
  endDate: string
): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ check_in_date: string }>(
    `SELECT DISTINCT c.check_in_date
     FROM check_ins c
     INNER JOIN resolutions r ON r.id = c.resolution_id
     WHERE r.year = ? AND c.check_in_date <= ?
     ORDER BY c.check_in_date ASC;`,
    [year, endDate]
  );

  return rows.map((row) => row.check_in_date);
}