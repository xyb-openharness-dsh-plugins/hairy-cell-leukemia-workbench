CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_setting (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  is_demo INTEGER NOT NULL CHECK (is_demo IN (0,1)),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('symptom','lab','diagnosis','treatment','visit','question','note','document')),
  occurred_at TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  source_ref TEXT NOT NULL DEFAULT '',
  review_state TEXT NOT NULL DEFAULT 'unreviewed' CHECK (review_state IN ('unreviewed','confirmed','conflict')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS records_subject_time ON records(subject_id, occurred_at);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  relative_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  original_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(subject_id, sha256)
);
CREATE TABLE IF NOT EXISTS trial_snapshots (
  id TEXT PRIMARY KEY,
  disease TEXT NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('READY','FAILED','NEEDS_SETUP')),
  snapshot_date TEXT NOT NULL,
  manifest_count INTEGER NOT NULL DEFAULT 0,
  relevant_count INTEGER NOT NULL DEFAULT 0,
  source_hash TEXT NOT NULL,
  honesty_note TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trials (
  id TEXT PRIMARY KEY,
  snapshot_id TEXT NOT NULL REFERENCES trial_snapshots(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL,
  phase TEXT NOT NULL DEFAULT '',
  conditions TEXT NOT NULL DEFAULT '',
  locations TEXT NOT NULL DEFAULT '',
  criteria TEXT NOT NULL DEFAULT '',
  UNIQUE(snapshot_id, source_id)
);
CREATE TABLE IF NOT EXISTS saved_trial (
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  trial_id TEXT NOT NULL REFERENCES trials(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(subject_id, trial_id)
);
CREATE TABLE IF NOT EXISTS import_candidates (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  candidate_value TEXT NOT NULL,
  source_excerpt TEXT NOT NULL DEFAULT '',
  in_use INTEGER NOT NULL DEFAULT 0 CHECK (in_use IN (0,1)),
  state TEXT NOT NULL DEFAULT 'candidate' CHECK (state IN ('candidate','confirmed','conflict','rejected')),
  created_at TEXT NOT NULL
);
