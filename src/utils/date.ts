export interface DateRange {
  startDate: string;
  endDate: string;
}

const MONTH_NAMES_SHORT = [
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
] as const;

function pad(value: number): string {
  return String(value).padStart(2, '0');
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

export function toDayNumber(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

export function getDaysUntil(targetDateStr: string, todayStr: string): number {
  return Math.max(0, toDayNumber(targetDateStr) - toDayNumber(todayStr));
}

export function toLocalDateString(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getTodayDateString(): string {
  return toLocalDateString(new Date());
}

export function parseLocalDateString(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(year, month - 1, day);
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getMonthDateRange(year: number, month: number): DateRange {
  return {
    startDate: toLocalDateString(new Date(year, month - 1, 1)),
    endDate: toLocalDateString(new Date(year, month, 0)),
  };
}

export function getQuarterDateRange(
  year: number,
  quarter: 1 | 2 | 3 | 4
): DateRange {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  return {
    startDate: toLocalDateString(new Date(year, startMonth - 1, 1)),
    endDate: toLocalDateString(new Date(year, endMonth, 0)),
  };
}

export function formatShortDate(dateStr: string): string {
  const date = parseLocalDateString(dateStr);
  const monthLabel = MONTH_NAMES_SHORT[date.getMonth()] ?? '';
  return `${date.getDate()} ${monthLabel} ${date.getFullYear()}`;
}

export function getElapsedDaysInMonth(
  year: number,
  month: number,
  referenceDate: Date = new Date()
): number {
  const totalDays = getDaysInMonth(year, month);
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;

  if (year < refYear || (year === refYear && month < refMonth)) {
    return totalDays;
  }
  if (year > refYear || (year === refYear && month > refMonth)) {
    return 0;
  }
  return Math.min(referenceDate.getDate(), totalDays);
}
