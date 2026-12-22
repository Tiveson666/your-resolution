import type { ColorSchemeName } from 'react-native';
import type {
  ResolutionCategory,
  ResolutionStatus,
  TrackerType,
} from '../types/resolution';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  progressTrack: string;
  progressFill: string;
  statusPaused: string;
  statusCompleted: string;
  danger: string;
  overlay: string;
}

const LIGHT_COLORS: ThemeColors = {
  background: '#F7F7F5',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEFEB',
  border: '#E4E4DE',
  text: '#141413',
  textSecondary: '#64645F',
  textMuted: '#8E8E88',
  accent: '#141413',
  accentText: '#FFFFFF',
  progressTrack: '#E8E8E2',
  progressFill: '#1F6F5B',
  statusPaused: '#B7791F',
  statusCompleted: '#1F6F5B',
  danger: '#C53030',
  overlay: 'rgba(0, 0, 0, 0.4)',
};

const DARK_COLORS: ThemeColors = {
  background: '#0E0E0F',
  surface: '#171719',
  surfaceMuted: '#222226',
  border: '#2A2A2F',
  text: '#F4F4F2',
  textSecondary: '#A3A39D',
  textMuted: '#6F6F6A',
  accent: '#F4F4F2',
  accentText: '#0E0E0F',
  progressTrack: '#28282D',
  progressFill: '#3BA385',
  statusPaused: '#D69E2E',
  statusCompleted: '#3BA385',
  danger: '#F06A6A',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export function getThemeColors(
  scheme: ColorSchemeName | null | undefined
): ThemeColors {
  return scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
}

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 20,
  xl: 24,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const CATEGORY_OPTIONS: readonly ResolutionCategory[] = [
  'CAREER_SKILL',
  'HEALTH',
  'FINANCE',
  'HOBBY',
  'PERSONAL',
];

export const CATEGORY_LABELS: Record<ResolutionCategory, string> = {
  CAREER_SKILL: 'Karir & Skill',
  HEALTH: 'Kesehatan',
  FINANCE: 'Finansial',
  HOBBY: 'Hobi',
  PERSONAL: 'Personal',
};

export const TRACKER_TYPE_OPTIONS: readonly TrackerType[] = [
  'HABIT',
  'NUMERIC',
  'MILESTONE',
];

export const TRACKER_TYPE_LABELS: Record<TrackerType, string> = {
  HABIT: 'Habit',
  NUMERIC: 'Angka',
  MILESTONE: 'Milestone',
};

export const STATUS_LABELS: Record<ResolutionStatus, string> = {
  ACTIVE: 'Aktif',
  PAUSED: 'Jeda',
  COMPLETED: 'Selesai',
  ARCHIVED: 'Arsip',
};