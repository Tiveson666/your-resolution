import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatShortDate,
  getDaysInMonth,
  getDaysUntil,
  getElapsedDaysInMonth,
  getMonthDateRange,
  getQuarterDateRange,
  isValidIsoDate,
  toDayNumber,
} from '../src/utils/date';
import {
  computeAverageProgress,
  formatNumber,
  formatWidgetProgress,
  getProgressLabel,
  getProgressRatio,
} from '../src/utils/format';
import { computeGracefulStreak } from '../src/utils/streak';
import type { Resolution } from '../src/types/resolution';

function makeResolution(overrides: Partial<Resolution> = {}): Resolution {
  return {
    id: 1,
    title: 'Baca 12 buku',
    whyReason: 'Tambah wawasan',
    category: 'PERSONAL',
    trackerType: 'NUMERIC',
    status: 'ACTIVE',
    targetValue: 12,
    currentValue: 3,
    unit: 'buku',
    year: 2027,
    isPinnedToWidget: false,
    sortOrder: 0,
    targetDateMillis: null,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

describe('date utils', () => {
  it('validates ISO dates accurately including leap years', () => {
    assert.equal(isValidIsoDate('2027-01-01'), true);
    assert.equal(isValidIsoDate('2028-02-29'), true);
    assert.equal(isValidIsoDate('2027-02-29'), false);
    assert.equal(isValidIsoDate('2027-13-01'), false);
    assert.equal(isValidIsoDate('2027-00-10'), false);
    assert.equal(isValidIsoDate('01-01-2027'), false);
    assert.equal(isValidIsoDate('2027-04-31'), false);
  });

  it('computes day numbers and remaining days', () => {
    assert.equal(toDayNumber('2027-01-02') - toDayNumber('2027-01-01'), 1);
    assert.equal(getDaysUntil('2027-01-10', '2027-01-01'), 9);
    assert.equal(getDaysUntil('2027-01-01', '2027-01-10'), 0);
  });

  it('computes month/quarter ranges and elapsed days', () => {
    assert.equal(getDaysInMonth(2027, 2), 28);
    assert.deepEqual(getMonthDateRange(2027, 1), {
      startDate: '2027-01-01',
      endDate: '2027-01-31',
    });
    assert.deepEqual(getQuarterDateRange(2027, 2), {
      startDate: '2027-04-01',
      endDate: '2027-06-30',
    });
    assert.equal(getElapsedDaysInMonth(2027, 1, new Date(2027, 0, 15)), 15);
    assert.equal(getElapsedDaysInMonth(2027, 2, new Date(2027, 0, 15)), 0);
    assert.equal(getElapsedDaysInMonth(2026, 12, new Date(2027, 0, 15)), 31);
  });

  it('formats short Indonesian date labels', () => {
    assert.equal(formatShortDate('2027-08-17'), '17 Agu 2027');
  });
});

describe('format utils', () => {
  it('formats integers and decimals cleanly', () => {
    assert.equal(formatNumber(5), '5');
    assert.equal(formatNumber(5.0), '5');
    assert.equal(formatNumber(2.75), '2.8');
  });

  it('computes progress ratio, labels, and averages', () => {
    const r1 = makeResolution({ currentValue: 3, targetValue: 12, unit: 'buku' });
    const r2 = makeResolution({ currentValue: 15, targetValue: 10, unit: 'sesi' });
    const r3 = makeResolution({ targetValue: null, trackerType: 'MILESTONE', currentValue: 2 });

    assert.deepEqual(getProgressRatio(r1), { hasTarget: true, ratio: 0.25, percent: 25 });
    assert.equal(getProgressLabel(r1), '3 / 12 buku');
    assert.equal(formatWidgetProgress(r1), '3/12 buku · 25%');
    assert.equal(getProgressLabel(r3), '2 tahap selesai');
    assert.deepEqual(computeAverageProgress([r1, r2, r3]), {
      avgProgress: 63,
      hasMeasurable: true,
    });
    assert.deepEqual(computeAverageProgress([r3]), {
      avgProgress: 0,
      hasMeasurable: false,
    });
  });
});

describe('computeGracefulStreak', () => {
  it('preserves streak across 1 skipped day and across month boundaries', () => {
    const result = computeGracefulStreak(
      ['2027-01-29', '2027-01-31', '2027-02-01'],
      '2027-02-01'
    );
    assert.deepEqual(result, { current: 3, longest: 3, graceGap: 0 });
  });

  it('keeps streak alive during grace gap of 1 or 2 days', () => {
    assert.deepEqual(computeGracefulStreak(['2027-01-01', '2027-01-02'], '2027-01-03'), {
      current: 2,
      longest: 2,
      graceGap: 1,
    });
    assert.deepEqual(computeGracefulStreak(['2027-01-01', '2027-01-02'], '2027-01-04'), {
      current: 2,
      longest: 2,
      graceGap: 2,
    });
  });

  it('resets current streak after gap > 2 days while retaining longest', () => {
    const result = computeGracefulStreak(
      ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-10'],
      '2027-01-14'
    );
    assert.deepEqual(result, { current: 0, longest: 3, graceGap: null });
  });
});
