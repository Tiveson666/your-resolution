import { ACTIVE_YEAR } from '../constants/config';
import { getDatabase, runInTransaction } from './database';
import type { TimeCapsule, TimeCapsuleRow } from '../types/resolution';
import { getTodayDateString, isValidIsoDate } from '../utils/date';

export { isValidIsoDate };

export interface CreateTimeCapsuleInput {
  title: string;
  message: string;
  unlockDate: string;
  year?: number;
}

function mapTimeCapsule(row: TimeCapsuleRow): TimeCapsule {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    unlockDate: row.unlock_date,
    year: row.year,
    openedAt: row.opened_at,
    createdAt: row.created_at,
  };
}

export async function getTimeCapsules(year?: number): Promise<TimeCapsule[]> {
  const db = await getDatabase();

  if (year !== undefined) {
    const rows = await db.getAllAsync<TimeCapsuleRow>(
      `SELECT * FROM time_capsules
       WHERE year = ?
       ORDER BY unlock_date ASC, created_at DESC;`,
      [year]
    );
    return rows.map(mapTimeCapsule);
  }

  const rows = await db.getAllAsync<TimeCapsuleRow>(
    `SELECT * FROM time_capsules
     ORDER BY unlock_date ASC, created_at DESC;`
  );

  return rows.map(mapTimeCapsule);
}

export async function createTimeCapsule(
  input: CreateTimeCapsuleInput
): Promise<number> {
  const trimmedTitle = input.title.trim();
  const trimmedMessage = input.message.trim();
  const trimmedDate = input.unlockDate.trim();

  if (!trimmedTitle) {
    throw new Error('Judul kapsul wajib diisi.');
  }

  if (!trimmedMessage) {
    throw new Error('Isi pesan wajib ditulis.');
  }

  if (!isValidIsoDate(trimmedDate)) {
    throw new Error('Format tanggal buka harus YYYY-MM-DD yang valid.');
  }

  const derivedYear = Number(trimmedDate.slice(0, 4)) || ACTIVE_YEAR;
  const db = await getDatabase();
  const now = Date.now();

  const result = await db.runAsync(
    `INSERT INTO time_capsules (
      title,
      message,
      unlock_date,
      year,
      opened_at,
      created_at
    ) VALUES (?, ?, ?, ?, NULL, ?);`,
    [trimmedTitle, trimmedMessage, trimmedDate, input.year ?? derivedYear, now]
  );

  return result.lastInsertRowId;
}

export async function openTimeCapsule(
  id: number,
  todayDate: string = getTodayDateString()
): Promise<TimeCapsule> {
  const db = await getDatabase();
  const now = Date.now();
  let openedCapsule: TimeCapsule | null = null;

  await runInTransaction(db, async (txn) => {
    const existing = await txn.getFirstAsync<TimeCapsuleRow>(
      'SELECT * FROM time_capsules WHERE id = ? LIMIT 1;',
      [id]
    );

    if (!existing) {
      throw new Error('Kapsul tidak ditemukan.');
    }

    if (todayDate < existing.unlock_date) {
      throw new Error('Kapsul masih terkunci hingga tanggal buka.');
    }

    if (existing.opened_at === null) {
      await txn.runAsync(
        'UPDATE time_capsules SET opened_at = COALESCE(opened_at, ?) WHERE id = ?;',
        [now, id]
      );
      openedCapsule = mapTimeCapsule({ ...existing, opened_at: now });
      return;
    }

    openedCapsule = mapTimeCapsule(existing);
  });

  if (!openedCapsule) {
    throw new Error('Gagal membuka kapsul.');
  }

  return openedCapsule;
}

export async function deleteTimeCapsule(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM time_capsules WHERE id = ?;', [id]);
}
