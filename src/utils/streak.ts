import { toDayNumber } from './date';

export interface GracefulStreakResult {
  current: number;
  longest: number;
  graceGap: number | null;
}

/**
 * Computes graceful streak where skipping 1 day (gap <= 2 days between check-ins)
 * preserves the streak without counting missed days.
 */
export function computeGracefulStreak(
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
