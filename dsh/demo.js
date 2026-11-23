/**
 * 小毛宝 HairyPal · 毛细胞白血病（HCL · NCCN #27）演示档案播种
 *
 * 档案 A（赵国栋 · 初治三系减低与巨脾，克拉屈滨诱导缓解）
 * 档案 B（孙桂琴 · 嘌呤类似物治疗后复发，维罗非尼靶向联合治疗长程随访）
 *
 * 严守红线：
 *   1. is_demo=1 显式标记，只读种子，不可删、不被覆盖；
 *   2. 真实档案 is_demo=0 与演示档案物理并存；
 *   3. 私密感受（feelings）is_private=1 绝对隔离于三大外部出口。
 */

export const HCL_METRIC_DEFS = [
  { key: 'ANC_10E9_L', title: '中性粒细胞绝对值', category: 'blood_counts', unit: '×10⁹/L', dec: 2, cat_type: 'lab', band_low: 1.5, band_high: 7.0, color: '#39745d', sort_order: 1 },
  { key: 'PLT_10E9_L', title: '血小板计数', category: 'blood_counts', unit: '×10⁹/L', dec: 0, cat_type: 'lab', band_low: 100, band_high: 300, color: '#2b5c8f', sort_order: 2 },
  { key: 'HGB_G_L', title: '血红蛋白', category: 'anemia_mono', unit: 'g/L', dec: 0, cat_type: 'lab', band_low: 115, band_high: 150, color: '#c56b45', sort_order: 3 },
  { key: 'MONO_10E9_L', title: '单核细胞绝对值', category: 'anemia_mono', unit: '×10⁹/L', dec: 2, cat_type: 'lab', band_low: 0.1, band_high: 0.6, color: '#8c5383', sort_order: 4 },
  { key: 'SPLEEN_CM', title: '脾脏肋下触及', category: 'spleen_genetics', unit: 'cm', dec: 1, cat_type: 'exam', band_low: 0, band_high: 0, color: '#d97736', sort_order: 5 },
  { key: 'BRAF_V600E_PCT', title: 'BRAF V600E突变丰度', category: 'spleen_genetics', unit: '%', dec: 1, cat_type: 'gene', band_low: 0, band_high: 0, color: '#b91c1c', sort_order: 6 },
  { key: 'FATIGUE_SCORE', title: '疲劳乏力评分(NRS)', category: 'self_symptoms', unit: '分', dec: 0, cat_type: 'self', band_low: 0, band_high: 3, color: '#854d0e', sort_order: 7 },
  { key: 'FEVER_INFECTION_DAYS', title: '发热感染天数', category: 'self_symptoms', unit: '天/月', dec: 0, cat_type: 'self', band_low: 0, band_high: 0, color: '#be123c', sort_order: 8 }
];

export const METRIC_DEFS_SEED = HCL_METRIC_DEFS;

export const HCL_METRIC_GROUPS = [
  { category: 'blood_counts', title: '造血三系（外周造血与感染防线）', sort_order: 1 },
  { category: 'anemia_mono', title: '贫血与特征性单核缺如', sort_order: 2 },
  { category: 'spleen_genetics', title: '脏器负荷与分子残留（脾脏/BRAF）', sort_order: 3 },
  { category: 'self_symptoms', title: '患者自评与感染预警（离散记录）', sort_order: 4 }
];

export const METRIC_GROUPS_SEED = HCL_METRIC_GROUPS;

export const DEMO_SUBJECT_A = {
  profile_key: 'zhao-guodong',
  name: '赵国栋',
  age: 52,
  meta: '初治典型 · 全血细胞减少伴巨脾 · 克拉屈滨单药诱导完全缓解',
  headline: '2025-03 确诊经典型 HCL（BRAF V600E+），经克拉屈滨 5 日静脉化疗，外周血三系完全恢复，脾脏回缩',
  action_plan: '定期复查血常规（重点监测 ANC 与单核细胞）；每 3–6 个月腹部超声监测脾脏；注意避免呼吸道与皮肤感染',
  dash_keys: 'ANC_10E9_L,PLT_10E9_L,HGB_G_L,MONO_10E9_L,SPLEEN_CM,BRAF_V600E_PCT,FATIGUE_SCORE,FEVER_INFECTION_DAYS',
  created_on: '2025-03-01T08:30:00.000Z',
  is_demo: 1
};

export const DEMO_SUBJECT_B = {
  profile_key: 'sun-guiqin',
  name: '孙桂琴',
  age: 64,
  meta: '复发难治 · 嘌呤类似物治疗 7 年后复发 · 维罗非尼联合利妥昔单抗靶向长程维持',
  headline: '克拉屈滨缓解 7 年后血象再次下降伴脾肿大；口服维罗非尼 240mg bid 联合利妥昔单抗，8 季度平稳随访',
  action_plan: '每日规律口服维罗非尼；定期监测肝功能与皮肤皮疹情况；每季度随访外周血 BRAF V600E 突变丰度',
  dash_keys: 'ANC_10E9_L,PLT_10E9_L,HGB_G_L,MONO_10E9_L,SPLEEN_CM,BRAF_V600E_PCT,FATIGUE_SCORE,FEVER_INFECTION_DAYS',
  created_on: '2024-01-10T09:00:00.000Z',
  is_demo: 1
};

export const DEMO_LABS_A = [
  { metric_key: 'ANC_10E9_L', measured_on: '2025-03-05', numeric_value: 0.62, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2025-03-05', numeric_value: 55, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2025-03-05', numeric_value: 88, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2025-03-05', numeric_value: 0.01, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2025-03-05', numeric_value: 5.2, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2025-03-05', numeric_value: 38.5, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2025-03-05', numeric_value: 7, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2025-03-05', numeric_value: 4, unit: '天/月', ref_low: 0, ref_high: 0 },

  { metric_key: 'ANC_10E9_L', measured_on: '2025-04-10', numeric_value: 0.45, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2025-04-10', numeric_value: 68, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2025-04-10', numeric_value: 92, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2025-04-10', numeric_value: 0.02, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2025-04-10', numeric_value: 3.5, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2025-04-10', numeric_value: 22.0, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2025-04-10', numeric_value: 5, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2025-04-10', numeric_value: 2, unit: '天/月', ref_low: 0, ref_high: 0 },

  { metric_key: 'ANC_10E9_L', measured_on: '2025-06-15', numeric_value: 1.65, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2025-06-15', numeric_value: 135, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2025-06-15', numeric_value: 122, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2025-06-15', numeric_value: 0.18, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2025-06-15', numeric_value: 1.0, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2025-06-15', numeric_value: 4.8, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2025-06-15', numeric_value: 2, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2025-06-15', numeric_value: 0, unit: '天/月', ref_low: 0, ref_high: 0 },

  { metric_key: 'ANC_10E9_L', measured_on: '2025-09-20', numeric_value: 2.38, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2025-09-20', numeric_value: 178, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2025-09-20', numeric_value: 142, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2025-09-20', numeric_value: 0.32, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2025-09-20', numeric_value: 0.0, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2025-09-20', numeric_value: 0.3, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2025-09-20', numeric_value: 1, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2025-09-20', numeric_value: 0, unit: '天/月', ref_low: 0, ref_high: 0 }
];

export const DEMO_LABS_B = [
  { metric_key: 'ANC_10E9_L', measured_on: '2024-01-15', numeric_value: 0.78, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2024-01-15', numeric_value: 42, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2024-01-15', numeric_value: 78, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2024-01-15', numeric_value: 0.02, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2024-01-15', numeric_value: 4.0, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2024-01-15', numeric_value: 45.0, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2024-01-15', numeric_value: 8, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2024-01-15', numeric_value: 5, unit: '天/月', ref_low: 0, ref_high: 0 },

  { metric_key: 'ANC_10E9_L', measured_on: '2024-04-18', numeric_value: 1.12, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2024-04-18', numeric_value: 85, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2024-04-18', numeric_value: 98, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2024-04-18', numeric_value: 0.08, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2024-04-18', numeric_value: 2.2, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2024-04-18', numeric_value: 18.2, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2024-04-18', numeric_value: 4, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2024-04-18', numeric_value: 1, unit: '天/月', ref_low: 0, ref_high: 0 },

  { metric_key: 'ANC_10E9_L', measured_on: '2024-07-22', numeric_value: 1.80, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2024-07-22', numeric_value: 142, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2024-07-22', numeric_value: 125, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2024-07-22', numeric_value: 0.22, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2024-07-22', numeric_value: 0.5, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2024-07-22', numeric_value: 3.1, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2024-07-22', numeric_value: 2, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2024-07-22', numeric_value: 0, unit: '天/月', ref_low: 0, ref_high: 0 },

  { metric_key: 'ANC_10E9_L', measured_on: '2024-10-25', numeric_value: 2.15, unit: '×10⁹/L', ref_low: 1.5, ref_high: 7.0 },
  { metric_key: 'PLT_10E9_L', measured_on: '2024-10-25', numeric_value: 165, unit: '×10⁹/L', ref_low: 100, ref_high: 300 },
  { metric_key: 'HGB_G_L', measured_on: '2024-10-25', numeric_value: 132, unit: 'g/L', ref_low: 115, ref_high: 150 },
  { metric_key: 'MONO_10E9_L', measured_on: '2024-10-25', numeric_value: 0.28, unit: '×10⁹/L', ref_low: 0.1, ref_high: 0.6 },
  { metric_key: 'SPLEEN_CM', measured_on: '2024-10-25', numeric_value: 0.0, unit: 'cm', ref_low: 0, ref_high: 0 },
  { metric_key: 'BRAF_V600E_PCT', measured_on: '2024-10-25', numeric_value: 0.8, unit: '%', ref_low: 0, ref_high: 0 },
  { metric_key: 'FATIGUE_SCORE', measured_on: '2024-10-25', numeric_value: 1, unit: '分', ref_low: 0, ref_high: 3 },
  { metric_key: 'FEVER_INFECTION_DAYS', measured_on: '2024-10-25', numeric_value: 0, unit: '天/月', ref_low: 0, ref_high: 0 }
];

export const DEMO_FEELINGS_A = [
  { feeling_id: 'feel-a-1', profile_key: 'zhao-guodong', logged_date: '2025-03-08', symptom_note: '刚确诊白血病非常恐慌，担心自己撑不过去，夜里反复失眠发汗。', energy_rating: 2, is_private: 1 },
  { feeling_id: 'feel-a-2', profile_key: 'zhao-guodong', logged_date: '2025-03-25', symptom_note: '克拉屈滨化疗后粒缺发热，住在层流病房很焦虑，怕肺部严重感染。', energy_rating: 3, is_private: 1 }
];

export const DEMO_FEELINGS_B = [
  { feeling_id: 'feel-b-1', profile_key: 'sun-guiqin', logged_date: '2024-01-18', symptom_note: '7 年后脾脏又肿大复发，觉得万念俱灰，不想给儿女增添沉重负担。', energy_rating: 2, is_private: 1 },
  { feeling_id: 'feel-b-2', profile_key: 'sun-guiqin', logged_date: '2024-03-02', symptom_note: '吃维罗非尼脸上长皮疹很痒，关节酸胀，但想到能控制病情还在咬牙坚持。', energy_rating: 4, is_private: 1 },
  { feeling_id: 'feel-b-3', profile_key: 'sun-guiqin', logged_date: '2024-08-10', symptom_note: '脾脏摸不到了，血象也恢复了，心情大好，第一次敢跟老姐妹去公园散步。', energy_rating: 7, is_private: 1 }
];

export function hasDemoData(db) {
  const row = db.prepare('SELECT COUNT(*) AS c FROM subjects WHERE is_demo = 1').get();
  return Number(row?.c ?? 0) > 0;
}

export function seedDemoData(db) {
  const insMetric = db.prepare(`INSERT OR IGNORE INTO metric_defs
    (key, title, category, unit, dec, cat_type, band_low, band_high, color, sort_order)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  for (const m of HCL_METRIC_DEFS) {
    insMetric.run(m.key, m.title, m.category, m.unit, m.dec, m.cat_type, m.band_low, m.band_high, m.color, m.sort_order);
  }

  const insGroup = db.prepare(`INSERT OR IGNORE INTO metric_group_titles (category, title, sort_order) VALUES (?,?,?)`);
  for (const g of HCL_METRIC_GROUPS) {
    insGroup.run(g.category, g.title, g.sort_order);
  }

  if (hasDemoData(db)) return { skipped: true, profiles: 0 };

  db.exec('BEGIN');
  try {
    const insSub = db.prepare(`INSERT INTO subjects
      (profile_key, name, age, meta, headline, action_plan, dash_keys, created_on, is_demo)
      VALUES (?,?,?,?,?,?,?,?,1)`);
    const insSec = db.prepare(`INSERT INTO section_titles (profile_key, key, title, ord) VALUES (?,?,?,?)`);
    const insLab = db.prepare(`INSERT INTO lab_results
      (result_id, profile_key, metric_key, measured_on, numeric_value, unit, ref_low, ref_high, recorded_method, testing_facility, report_code, is_private, created_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const insBm = db.prepare(`INSERT INTO hcl_bone_marrow
      (record_id, profile_key, biopsy_date, dry_tap_flag, fibrosis_score, leukemic_infiltrate_pct, fried_egg_pattern_present, trap_stain_result, source_facility, report_doc_id)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    const insFlow = db.prepare(`INSERT INTO hcl_flow_cytometry
      (flow_id, profile_key, test_date, cd20_result, cd22_result, cd11c_result, cd25_result, cd103_result, cd123_result, annexin_a1_result, source_facility, report_doc_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
    const insBraf = db.prepare(`INSERT INTO hcl_braf_genetics
      (gene_record_id, profile_key, tested_on, mutation_present, test_technique, vaf_percent, sample_source, source_facility)
      VALUES (?,?,?,?,?,?,?,?)`);
    const insSpleen = db.prepare(`INSERT INTO hcl_spleen_exams
      (exam_id, profile_key, exam_date, palpation_below_costal_cm, ultrasound_thickness_mm, ultrasound_length_mm, splenic_infarction_flag, examiner_or_facility, notes)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    const insPurine = db.prepare(`INSERT INTO hcl_purine_therapies
      (therapy_id, profile_key, drug_name, start_date, end_date, total_dose_mg_m2, admin_route, cycle_number, hospital_name, notes)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    const insTarget = db.prepare(`INSERT INTO hcl_targeted_therapies
      (target_id, profile_key, drug_name, start_date, end_date, daily_dose_mg, combo_rituximab_flag, adverse_effects, hospital_name)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    const insInf = db.prepare(`INSERT INTO hcl_infection_events
      (event_id, profile_key, event_date, body_temp_celsius, infection_site, pathogen_identified, antibiotic_name, hospitalization_days, notes)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    const insProph = db.prepare(`INSERT INTO hcl_prophylaxis_logs
      (log_id, profile_key, log_date, smz_tmp_active, acyclovir_active, g_csf_dose_ug, notes)
      VALUES (?,?,?,?,?,?,?)`);
    const insFeel = db.prepare(`INSERT INTO feelings_logs
      (feeling_id, profile_key, logged_date, symptom_note, energy_rating, is_private, created_on)
      VALUES (?,?,?,?,?,?,?)`);
    const insQ = db.prepare(`INSERT INTO visit_prep_questions
      (question_id, profile_key, created_date, question_text, target_doctor, answered_flag, answer_notes, is_private)
      VALUES (?,?,?,?,?,?,?,?)`);
    const insNote = db.prepare(`INSERT INTO clinical_notes
      (note_id, profile_key, note_date, visit_facility, doctor_title, clinical_summary, instructions, is_private)
      VALUES (?,?,?,?,?,?,?,?)`);
    const insSaveTrial = db.prepare(`INSERT INTO saved_trials
      (save_id, profile_key, nct_id, saved_on, notes, title)
      VALUES (?,?,?,?,?,?)`);

    // 播种档案 A：赵国栋
    insSub.run(DEMO_SUBJECT_A.profile_key, DEMO_SUBJECT_A.name, DEMO_SUBJECT_A.age, DEMO_SUBJECT_A.meta, DEMO_SUBJECT_A.headline, DEMO_SUBJECT_A.action_plan, DEMO_SUBJECT_A.dash_keys, DEMO_SUBJECT_A.created_on);
    insSec.run(DEMO_SUBJECT_A.profile_key, 'blood_counts', '造血三系（外周造血与感染防线）', 1);
    insSec.run(DEMO_SUBJECT_A.profile_key, 'anemia_mono', '贫血与特征性单核缺如', 2);
    insSec.run(DEMO_SUBJECT_A.profile_key, 'spleen_genetics', '脏器负荷与分子残留（脾脏/BRAF）', 3);
    insSec.run(DEMO_SUBJECT_A.profile_key, 'self_symptoms', '患者自评与感染预警（离散记录）', 4);

    DEMO_LABS_A.forEach((l, idx) => {
      insLab.run(`lab-a-${idx + 1}`, DEMO_SUBJECT_A.profile_key, l.metric_key, l.measured_on, l.numeric_value, l.unit, l.ref_low, l.ref_high, '全自动血液分析仪', '省血液病专科医院', null, 0, l.measured_on);
    });

    insBm.run('bm-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-03-04', 1, 'MF-1', 85.0, 1, '阳性 (+)', '省血液病专科医院', 'doc-bm-zhao');
    insFlow.run('flow-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-03-04', '强阳性', '阳性', '强阳性', '强阳性', '阳性', '阳性', '阳性', '省血液病专科医院', 'doc-flow-zhao');
    insBraf.run('braf-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-03-05', 1, 'ddPCR数字PCR', 38.5, '外周血', '分子医学实验室');
    insSpleen.run('spl-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-03-05', 5.2, 58.0, 175.0, 0, '超声科', '脾脏弥漫性增大，肋下触及5.2cm');
    insPurine.run('purine-zhao-1', DEMO_SUBJECT_A.profile_key, '克拉屈滨 (2-CdA)', '2025-03-12', '2025-03-16', 0.7, '连续静脉滴注 (0.14mg/kg/d × 5d)', 1, '省血液病专科医院', '诱导化疗5天，期间辅以粒细胞集落刺激因子及抗感染对症治疗');
    insInf.run('inf-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-03-24', 38.9, '上呼吸道伴粒缺发热', '未检出致病菌', '哌拉西林他唑巴坦', 7, '粒缺期中性粒细胞0.45，经验性升级广谱抗生素治疗后体温恢复平稳');
    insProph.run('proph-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-03-12', 1, 1, 300.0, '化疗期及骨髓抑制期卡氏肺孢子虫与带状疱疹预防');

    DEMO_FEELINGS_A.forEach((f) => {
      insFeel.run(f.feeling_id, f.profile_key, f.logged_date, f.symptom_note, f.energy_rating, f.is_private, f.logged_date);
    });

    insQ.run('vp-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-04-05', '目前粒细胞已经开始回升，日常饮食和防护还要维持层流病房的标准吗？', '主治医师', 1, '可出层流室，但需严格注意熟食、勤洗手、外出戴N95口罩', 0);
    insQ.run('vp-zhao-2', DEMO_SUBJECT_A.profile_key, '2025-06-10', '血象全部恢复正常后，骨髓穿刺活检大约什么时候需要复查确认完全缓解？', '主任医师', 0, null, 0);

    insNote.run('cn-zhao-1', DEMO_SUBJECT_A.profile_key, '2025-03-05', '省血液病专科医院', '主任医师', '52岁男性，乏力伴左上腹胀痛2月。全血细胞减少，骨髓穿刺干抽，骨髓活检示典型网状纤维增生伴煎蛋样浸润，TRAP染色阳性，BRAF V600E丰度38.5%，脾脏肋下5.2cm。确诊经典型毛细胞白血病。拟行克拉屈滨单疗程诱导。', '住院化疗，监测血象，预防感染', 0);
    insSaveTrial.run('st-zhao-1', DEMO_SUBJECT_A.profile_key, 'NCT03072381', '2025-03-10', 'BRAF突变毛细胞白血病靶向联合临床研究', 'Study of Vemurafenib and Obinutuzumab in Patients With Previously Untreated or Relapsed/Refractory HCL');

    // 播种档案 B：孙桂琴
    insSub.run(DEMO_SUBJECT_B.profile_key, DEMO_SUBJECT_B.name, DEMO_SUBJECT_B.age, DEMO_SUBJECT_B.meta, DEMO_SUBJECT_B.headline, DEMO_SUBJECT_B.action_plan, DEMO_SUBJECT_B.dash_keys, DEMO_SUBJECT_B.created_on);
    insSec.run(DEMO_SUBJECT_B.profile_key, 'blood_counts', '造血三系（外周造血与感染防线）', 1);
    insSec.run(DEMO_SUBJECT_B.profile_key, 'anemia_mono', '贫血与特征性单核缺如', 2);
    insSec.run(DEMO_SUBJECT_B.profile_key, 'spleen_genetics', '脏器负荷与分子残留（脾脏/BRAF）', 3);
    insSec.run(DEMO_SUBJECT_B.profile_key, 'self_symptoms', '患者自评与感染预警（离散记录）', 4);

    DEMO_LABS_B.forEach((l, idx) => {
      insLab.run(`lab-b-${idx + 1}`, DEMO_SUBJECT_B.profile_key, l.metric_key, l.measured_on, l.numeric_value, l.unit, l.ref_low, l.ref_high, '全自动血液分析仪', '国家血液医学中心', null, 0, l.measured_on);
    });

    insBm.run('bm-sun-1', DEMO_SUBJECT_B.profile_key, '2024-01-12', 1, 'MF-2', 70.0, 1, '阳性 (+)', '国家血液医学中心', 'doc-bm-sun');
    insFlow.run('flow-sun-1', DEMO_SUBJECT_B.profile_key, '2024-01-12', '阳性', '阳性', '强阳性', '强阳性', '阳性', '阳性', '阳性', '国家血液医学中心', 'doc-flow-sun');
    insBraf.run('braf-sun-1', DEMO_SUBJECT_B.profile_key, '2024-01-15', 1, 'NGS二代测序', 45.0, '外周血', '国家血液医学中心');
    insSpleen.run('spl-sun-1', DEMO_SUBJECT_B.profile_key, '2024-01-15', 4.0, 52.0, 160.0, 0, '特诊超声', '复发伴脾脏中重度增大');
    insTarget.run('targ-sun-1', DEMO_SUBJECT_B.profile_key, '维罗非尼 (Vemurafenib)', '2024-01-20', null, 480.0, 1, '轻度光敏皮疹，已予外用激素药膏对症缓解', '国家血液医学中心');
    insProph.run('proph-sun-1', DEMO_SUBJECT_B.profile_key, '2024-01-20', 1, 1, 0.0, '长期口服SMZ预防卡肺');

    DEMO_FEELINGS_B.forEach((f) => {
      insFeel.run(f.feeling_id, f.profile_key, f.logged_date, f.symptom_note, f.energy_rating, f.is_private, f.logged_date);
    });

    insQ.run('vp-sun-1', DEMO_SUBJECT_B.profile_key, '2024-03-01', '口服维罗非尼期间手臂长红疹脱皮，需要停药还是减量？', '血液科副主任医师', 1, '为1-2级常见光敏不良反应，暂不停药，加强防晒，加用保湿霜与弱效地奈德乳膏', 0);
    insNote.run('cn-sun-1', DEMO_SUBJECT_B.profile_key, '2024-01-15', '国家血液医学中心', '主任医师', '64岁女性，HCL初治克拉屈滨缓解7年，近期血小板再次降至42×10^9/L，脾脏肿大。流式残留明确，BRAF V600E丰度45.0%。属于晚期复发。评估后采用口服BRAF抑制剂维罗非尼单药联合利妥昔单抗方案。', '规律口服维罗非尼240mg bid，监测皮疹与肝肾功', 0);

    db.exec('COMMIT');
    return { skipped: false, profiles: 2 };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
