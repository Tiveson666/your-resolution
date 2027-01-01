import type { CheckInStatus, Resolution } from '../types/resolution';

export const CHECK_IN_STATUS_OPTIONS: readonly CheckInStatus[] = [
  'ON_TRACK',
  'SLOWING_DOWN',
  'ADJUST_NEEDED',
];

export const CHECK_IN_STATUS_LABELS: Record<CheckInStatus, string> = {
  ON_TRACK: 'On Track',
  SLOWING_DOWN: 'Melambat',
  ADJUST_NEEDED: 'Sesuaikan',
};

export function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(1).replace(/\.0$/, '');
}

export function getProgressRatio(resolution: Resolution): {
  hasTarget: boolean;
  ratio: number;
  percent: number;
} {
  const hasTarget =
    resolution.targetValue !== null && resolution.targetValue > 0;
  const ratio = hasTarget
    ? resolution.currentValue / (resolution.targetValue as number)
    : 0;
  const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return { hasTarget, ratio, percent };
}

export function getProgressLabel(resolution: Resolution): string {
  const unitSuffix = resolution.unit ? ` ${resolution.unit}` : '';
  const currentText = formatNumber(resolution.currentValue);

  if (resolution.targetValue !== null && resolution.targetValue > 0) {
    return `${currentText} / ${formatNumber(resolution.targetValue)}${unitSuffix}`;
  }

  if (resolution.trackerType === 'MILESTONE') {
    return `${currentText} tahap selesai`;
  }

  return `${currentText}${unitSuffix || ' kali'}`;
}

export function formatWidgetProgress(resolution: Resolution): string {
  const unitSuffix = resolution.unit ? ` ${resolution.unit}` : '';
  const currentText = formatNumber(resolution.currentValue);
  const { hasTarget, percent } = getProgressRatio(resolution);

  if (hasTarget) {
    return `${currentText}/${formatNumber(resolution.targetValue as number)}${unitSuffix} · ${percent}%`;
  }

  if (resolution.trackerType === 'MILESTONE') {
    return `${currentText} tahap selesai`;
  }

  return `${currentText}${unitSuffix || ' kali'}`;
}

export function computeAverageProgress(resolutions: Resolution[]): {
  avgProgress: number;
  hasMeasurable: boolean;
} {
  const measurable = resolutions.filter(
    (item) => item.targetValue !== null && item.targetValue > 0
  );

  if (measurable.length === 0) {
    return { avgProgress: 0, hasMeasurable: false };
  }

  const totalRatio = measurable.reduce((acc, item) => {
    const ratio = item.currentValue / (item.targetValue as number);
    return acc + Math.min(1, Math.max(0, ratio));
  }, 0);

  return {
    avgProgress: Math.round((totalRatio / measurable.length) * 100),
    hasMeasurable: true,
  };
}
