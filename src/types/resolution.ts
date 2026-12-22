export type ResolutionCategory =
  | 'CAREER_SKILL'
  | 'HEALTH'
  | 'FINANCE'
  | 'HOBBY'
  | 'PERSONAL';

export type TrackerType = 'HABIT' | 'NUMERIC' | 'MILESTONE';

export type ResolutionStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ARCHIVED';

export type CheckInStatus = 'ON_TRACK' | 'SLOWING_DOWN' | 'ADJUST_NEEDED';

export interface ResolutionRow {
  id: number;
  title: string;
  why_reason: string;
  category: ResolutionCategory;
  tracker_type: TrackerType;
  status: ResolutionStatus;
  target_value: number | null;
  current_value: number;
  unit: string;
  year: number;
  is_pinned_to_widget: number;
  sort_order: number;
  target_date_millis: number | null;
  created_at: number;
  updated_at: number;
}

export interface MilestoneRow {
  id: number;
  resolution_id: number;
  title: string;
  is_completed: number;
  sort_order: number;
  due_date_millis: number | null;
  completed_at: number | null;
}

export interface CheckInRow {
  id: number;
  resolution_id: number;
  check_in_date: string;
  value_delta: number;
  status: CheckInStatus;
  note: string;
  created_at: number;
}

export interface Resolution {
  id: number;
  title: string;
  whyReason: string;
  category: ResolutionCategory;
  trackerType: TrackerType;
  status: ResolutionStatus;
  targetValue: number | null;
  currentValue: number;
  unit: string;
  year: number;
  isPinnedToWidget: boolean;
  sortOrder: number;
  targetDateMillis: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Milestone {
  id: number;
  resolutionId: number;
  title: string;
  isCompleted: boolean;
  sortOrder: number;
  dueDateMillis: number | null;
  completedAt: number | null;
}

export interface CheckIn {
  id: number;
  resolutionId: number;
  checkInDate: string;
  valueDelta: number;
  status: CheckInStatus;
  note: string;
  createdAt: number;
}

export interface ResolutionWithDetails {
  resolution: Resolution;
  milestones: Milestone[];
  checkIns: CheckIn[];
}
export interface TimeCapsuleRow {
  id: number;
  title: string;
  message: string;
  unlock_date: string;
  year: number;
  opened_at: number | null;
  created_at: number;
}

export interface TimeCapsule {
  id: number;
  title: string;
  message: string;
  unlockDate: string;
  year: number;
  openedAt: number | null;
  createdAt: number;
}