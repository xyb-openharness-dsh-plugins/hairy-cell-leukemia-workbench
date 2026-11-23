/* 小毛宝 HairyPal · 毛细胞白血病（HCL · NCCN #27）数据模型（schema/0001_initial.sql，冻结）
 *
 * 核心设计：
 *   1. 零判读列：不设自动推断字段；血液三系、单核缺如、骨髓特征、BRAF 突变、脾脏大小原文照录；
 *   2. 显式 NULL ≠ 0：未测单核细胞、未测突变丰度一律 NULL；
 *   3. 更正只新增版本（ver/superseded_by），保留历史行；
 *   4. 事实四层不合并：文档 / 导入候选 / 客观记录 / 指标分表分开；
 *   5. 私密记录默认隔离：feelings_logs 缺省 is_private=1；三出口统一过滤。
 */

PRAGMA foreign_keys = ON;

/* ---------- 1. 档案与骨架（2） ---------- */
CREATE TABLE subjects (
  profile_key   TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  age           INTEGER,
  meta          TEXT,
  headline      TEXT,
  action_plan   TEXT,
  dash_keys     TEXT,
  created_on    TEXT,
  is_demo       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE section_titles (
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  key           TEXT NOT NULL,
  title         TEXT NOT NULL,
  ord           INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, key)
);

/* ---------- 2. 核心指标定义与化验（3） ---------- */
/* 4 组 8 项：blood_counts / anemia_mono / spleen_genetics / self_symptoms */
CREATE TABLE metric_defs (
  key           TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,
  unit          TEXT,
  dec           INTEGER DEFAULT 0,
  cat_type      TEXT NOT NULL,
  band_low      REAL,
  band_high     REAL,
  color         TEXT NOT NULL,
  sort_order    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE metric_group_titles (
  category      TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  sort_order    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE lab_results (
  result_id     TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  metric_key    TEXT NOT NULL REFERENCES metric_defs(key),
  measured_on   TEXT NOT NULL,
  numeric_value REAL NOT NULL,
  unit          TEXT NOT NULL,
  ref_low       REAL,
  ref_high      REAL,
  recorded_method TEXT,
  testing_facility TEXT,
  report_code   TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  created_on    TEXT NOT NULL
);

/* ---------- 3. 毛细胞白血病专护（8） ---------- */
CREATE TABLE hcl_bone_marrow (
  record_id     TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  biopsy_date   TEXT NOT NULL,
  dry_tap_flag  INTEGER,
  fibrosis_score TEXT,
  leukemic_infiltrate_pct REAL,
  fried_egg_pattern_present INTEGER,
  trap_stain_result TEXT,
  source_facility TEXT,
  report_doc_id TEXT
);

CREATE TABLE hcl_flow_cytometry (
  flow_id       TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  test_date     TEXT NOT NULL,
  cd20_result   TEXT,
  cd22_result   TEXT,
  cd11c_result  TEXT,
  cd25_result   TEXT,
  cd103_result  TEXT,
  cd123_result  TEXT,
  annexin_a1_result TEXT,
  source_facility TEXT,
  report_doc_id TEXT
);

CREATE TABLE hcl_braf_genetics (
  gene_record_id TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  tested_on     TEXT NOT NULL,
  mutation_present INTEGER,
  test_technique TEXT,
  vaf_percent   REAL,
  sample_source TEXT,
  source_facility TEXT
);

CREATE TABLE hcl_spleen_exams (
  exam_id       TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  exam_date     TEXT NOT NULL,
  palpation_below_costal_cm REAL,
  ultrasound_thickness_mm REAL,
  ultrasound_length_mm REAL,
  splenic_infarction_flag INTEGER,
  examiner_or_facility TEXT,
  notes         TEXT
);

CREATE TABLE hcl_purine_therapies (
  therapy_id    TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  drug_name     TEXT NOT NULL,
  start_date    TEXT NOT NULL,
  end_date      TEXT,
  total_dose_mg_m2 REAL,
  admin_route   TEXT,
  cycle_number  INTEGER,
  hospital_name TEXT,
  notes         TEXT
);

CREATE TABLE hcl_targeted_therapies (
  target_id     TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  drug_name     TEXT NOT NULL,
  start_date    TEXT NOT NULL,
  end_date      TEXT,
  daily_dose_mg REAL,
  combo_rituximab_flag INTEGER,
  adverse_effects TEXT,
  hospital_name TEXT
);

CREATE TABLE hcl_infection_events (
  event_id      TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  event_date    TEXT NOT NULL,
  body_temp_celsius REAL,
  infection_site TEXT,
  pathogen_identified TEXT,
  antibiotic_name TEXT,
  hospitalization_days INTEGER,
  notes         TEXT
);

CREATE TABLE hcl_prophylaxis_logs (
  log_id        TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  log_date      TEXT NOT NULL,
  smz_tmp_active INTEGER,
  acyclovir_active INTEGER,
  g_csf_dose_ug REAL,
  notes         TEXT
);

/* ---------- 4. 真实患者记录与私密随感（5） ---------- */
CREATE TABLE feelings_logs (
  feeling_id    TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_date   TEXT NOT NULL,
  symptom_note  TEXT NOT NULL,
  energy_rating INTEGER,
  is_private    INTEGER NOT NULL DEFAULT 1,
  created_on    TEXT NOT NULL
);

CREATE TABLE visit_prep_questions (
  question_id   TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  created_date  TEXT NOT NULL,
  question_text TEXT NOT NULL,
  target_doctor TEXT,
  answered_flag INTEGER NOT NULL DEFAULT 0,
  answer_notes  TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE clinical_notes (
  note_id       TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  note_date     TEXT NOT NULL,
  visit_facility TEXT,
  doctor_title  TEXT,
  clinical_summary TEXT NOT NULL,
  instructions  TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE external_documents (
  doc_id        TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  upload_date   TEXT NOT NULL,
  doc_type      TEXT NOT NULL,
  original_name TEXT NOT NULL,
  file_hash     TEXT NOT NULL,
  summary       TEXT
);

CREATE TABLE saved_trials (
  save_id       TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  nct_id        TEXT NOT NULL,
  saved_on      TEXT NOT NULL,
  notes         TEXT,
  title         TEXT,
  UNIQUE(profile_key, nct_id)
);

/* ---------- 5. 导入流水与候选池（4） ---------- */
CREATE TABLE import_batches (
  batch_id      TEXT PRIMARY KEY,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  imported_on   TEXT NOT NULL,
  source_kind   TEXT NOT NULL,
  file_name     TEXT NOT NULL,
  row_count     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE import_candidates (
  candidate_id  TEXT PRIMARY KEY,
  batch_id      TEXT NOT NULL REFERENCES import_batches(batch_id),
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  metric_key    TEXT NOT NULL,
  measured_on   TEXT NOT NULL,
  extracted_val REAL NOT NULL,
  unit          TEXT NOT NULL,
  source_snippet TEXT,
  in_use        INTEGER NOT NULL DEFAULT 0,
  created_on    TEXT NOT NULL
);

CREATE TABLE import_conflicts (
  conflict_id   TEXT PRIMARY KEY,
  candidate_id  TEXT NOT NULL REFERENCES import_candidates(candidate_id),
  conflict_kind TEXT NOT NULL,
  existing_val  REAL,
  candidate_val REAL,
  resolved_flag INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE raw_documents (
  doc_id        TEXT PRIMARY KEY,
  batch_id      TEXT NOT NULL REFERENCES import_batches(batch_id),
  full_content  TEXT NOT NULL,
  hash_val      TEXT NOT NULL
);
/* 0002_app_setting.sql — 应用级键值设置（本机偏好、数据目录指针等；不存任何病情事实） */
CREATE TABLE app_setting (
  key           TEXT PRIMARY KEY,
  value         TEXT,
  updated_at    TEXT
);
