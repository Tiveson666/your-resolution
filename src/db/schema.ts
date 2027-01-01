import { ACTIVE_YEAR } from '../constants/config';

export const DATABASE_NAME = 'your_resolution.db';
export const SCHEMA_VERSION = 2;

export const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS resolutions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  why_reason TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'PERSONAL' CHECK (category IN ('CAREER_SKILL', 'HEALTH', 'FINANCE', 'HOBBY', 'PERSONAL')),
  tracker_type TEXT NOT NULL DEFAULT 'MILESTONE' CHECK (tracker_type IN ('HABIT', 'NUMERIC', 'MILESTONE')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED')),
  target_value REAL,
  current_value REAL NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL DEFAULT ${ACTIVE_YEAR},
  is_pinned_to_widget INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned_to_widget IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  target_date_millis INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_resolutions_year_status
  ON resolutions (year, status);

CREATE INDEX IF NOT EXISTS idx_resolutions_pinned
  ON resolutions (is_pinned_to_widget);

CREATE TABLE IF NOT EXISTS milestones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resolution_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  due_date_millis INTEGER,
  completed_at INTEGER,
  FOREIGN KEY (resolution_id) REFERENCES resolutions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_milestones_resolution
  ON milestones (resolution_id);

CREATE TABLE IF NOT EXISTS check_ins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resolution_id INTEGER NOT NULL,
  check_in_date TEXT NOT NULL,
  value_delta REAL NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ON_TRACK' CHECK (status IN ('ON_TRACK', 'SLOWING_DOWN', 'ADJUST_NEEDED')),
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (resolution_id) REFERENCES resolutions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_check_ins_resolution_date
  ON check_ins (resolution_id, check_in_date);
`;

export const CREATE_TIME_CAPSULES_SQL = `
CREATE TABLE IF NOT EXISTS time_capsules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  unlock_date TEXT NOT NULL,
  year INTEGER NOT NULL DEFAULT ${ACTIVE_YEAR},
  opened_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_time_capsules_year_unlock
  ON time_capsules (year, unlock_date);
`;
