CREATE TABLE IF NOT EXISTS import_batches (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('pending','extracted','verified','failed')),
  candidate_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS metric_defs (
  metric_code TEXT PRIMARY KEY,
  title TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lab_results (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL UNIQUE REFERENCES import_candidates(id),
  metric_code TEXT NOT NULL REFERENCES metric_defs(metric_code),
  value_raw TEXT NOT NULL,
  unit_raw TEXT NOT NULL DEFAULT '',
  occurred_at TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS import_conflicts (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES import_candidates(id),
  existing_result_id TEXT NOT NULL REFERENCES lab_results(id),
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(candidate_id, existing_result_id)
);
