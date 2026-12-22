import { getDatabase } from './database';
import type { TimeCapsule, TimeCapsuleRow } from '../types/resolution';
import { getTodayDateString } from '../utils/date';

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

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parts = value.split('-').map(Number);
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 0;
  const day = parts[2] ?? 0;

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const checkDate = new Date(year, month - 1, day);
  return (
    checkDate.getFullYear() === year &&
    checkDate.getMonth() === month - 1 &&
    checkDate.getDate() === day
  );
}

export async function getTimeCapsules(year = 2027): Promise<TimeCapsule[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TimeCapsuleRow>(
    `SELECT * FROM time_capsules
     WHERE year = ?
     ORDER BY unlock_date ASC, created_at DESC;`,
    [year]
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
    [trimmedTitle, trimmedMessage, trimmedDate, input.year ?? 2027, now]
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

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<TimeCapsuleRow>(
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
      await db.runAsync(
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