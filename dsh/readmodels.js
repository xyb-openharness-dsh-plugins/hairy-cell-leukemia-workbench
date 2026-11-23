/**
 * 小毛宝 HairyPal · 毛细胞白血病（HCL · NCCN #27）读模型与三出口绝对隔离
 *
 * 出口 1：看板摘要（buildDashboardSummary）
 * 出口 2：就医/复诊导出（buildExportBundle）
 * 出口 3：AI 提示词草稿上下文（buildAgentContext）
 *
 * 绝对隔离契约：
 *   所有 is_private=1 / private=true 的自评、感受日志绝不越界流向三出口；
 *   复诊导出与 AI 出口必须明确声明已自动隔离的私密记录条数。
 */

export const SNAPSHOT_TODAY = '2026-11-23';

export function filterNonPrivate(records) {
  if (!Array.isArray(records)) return [];
  return records.filter((item) => !(item && (item.is_private === 1 || item.isPrivate === true || item.private === true)));
}

export function readMetricDefs(db) {
  return db.prepare('SELECT * FROM metric_defs ORDER BY sort_order, rowid').all();
}

export function readMetricGroupTitles(db) {
  return db.prepare('SELECT * FROM metric_group_titles ORDER BY sort_order, rowid').all();
}

export function readSectionTitles(db, profileKey) {
  return db.prepare('SELECT * FROM section_titles WHERE profile_key = ? ORDER BY ord, rowid').all(profileKey);
}

export function readSubject(db, pr) {
  const key = pr.profile_key;
  const metricDefs = readMetricDefs(db);
  const metricMap = Object.fromEntries(metricDefs.map((m) => [m.key, m]));
  const metricGroups = readMetricGroupTitles(db);

  const boneMarrow = db.prepare('SELECT * FROM hcl_bone_marrow WHERE profile_key = ? ORDER BY biopsy_date DESC, rowid DESC').all(key).map((m) => ({
    id: m.record_id,
    recordId: m.record_id,
    biopsyDate: m.biopsy_date,
    dryTapFlag: m.dry_tap_flag === 1,
    fibrosisScore: m.fibrosis_score || '',
    leukemicInfiltratePct: m.leukemic_infiltrate_pct,
    friedEggPatternPresent: m.fried_egg_pattern_present === 1,
    trapStainResult: m.trap_stain_result || '',
    sourceFacility: m.source_facility || '',
    reportDocId: m.report_doc_id || '',
  }));

  const flowCytometry = db.prepare('SELECT * FROM hcl_flow_cytometry WHERE profile_key = ? ORDER BY test_date DESC, rowid DESC').all(key).map((f) => ({
    id: f.flow_id,
    flowId: f.flow_id,
    testDate: f.test_date,
    cd20Result: f.cd20_result || '',
    cd22Result: f.cd22_result || '',
    cd11cResult: f.cd11c_result || '',
    cd25Result: f.cd25_result || '',
    cd103Result: f.cd103_result || '',
    cd123Result: f.cd123_result || '',
    annexinA1Result: f.annexin_a1_result || '',
    sourceFacility: f.source_facility || '',
    reportDocId: f.report_doc_id || '',
  }));

  const brafGenetics = db.prepare('SELECT * FROM hcl_braf_genetics WHERE profile_key = ? ORDER BY tested_on DESC, rowid DESC').all(key).map((g) => ({
    id: g.gene_record_id,
    geneRecordId: g.gene_record_id,
    testedOn: g.tested_on,
    mutationPresent: g.mutation_present === 1,
    testTechnique: g.test_technique || '',
    vafPercent: g.vaf_percent,
    sampleSource: g.sample_source || '',
    sourceFacility: g.source_facility || '',
  }));

  const spleenExams = db.prepare('SELECT * FROM hcl_spleen_exams WHERE profile_key = ? ORDER BY exam_date DESC, rowid DESC').all(key).map((s) => ({
    id: s.exam_id,
    examId: s.exam_id,
    examDate: s.exam_date,
    palpationBelowCostalCm: s.palpation_below_costal_cm,
    ultrasoundThicknessMm: s.ultrasound_thickness_mm,
    ultrasoundLengthMm: s.ultrasound_length_mm,
    splenicInfarctionFlag: s.splenic_infarction_flag === 1,
    examinerOrFacility: s.examiner_or_facility || '',
    notes: s.notes || '',
  }));

  const purineTherapies = db.prepare('SELECT * FROM hcl_purine_therapies WHERE profile_key = ? ORDER BY start_date DESC, rowid DESC').all(key).map((p) => ({
    id: p.therapy_id,
    therapyId: p.therapy_id,
    drugName: p.drug_name,
    startDate: p.start_date,
    endDate: p.end_date || null,
    totalDoseMgM2: p.total_dose_mg_m2,
    adminRoute: p.admin_route || '',
    cycleNumber: p.cycle_number,
    hospitalName: p.hospital_name || '',
    notes: p.notes || '',
  }));

  const targetedTherapies = db.prepare('SELECT * FROM hcl_targeted_therapies WHERE profile_key = ? ORDER BY start_date DESC, rowid DESC').all(key).map((t) => ({
    id: t.target_id,
    targetId: t.target_id,
    drugName: t.drug_name,
    startDate: t.start_date,
    endDate: t.end_date || null,
    dailyDoseMg: t.daily_dose_mg,
    comboRituximabFlag: t.combo_rituximab_flag === 1,
    adverseEffects: t.adverse_effects || '',
    hospitalName: t.hospital_name || '',
  }));

  const infectionEvents = db.prepare('SELECT * FROM hcl_infection_events WHERE profile_key = ? ORDER BY event_date DESC, rowid DESC').all(key).map((i) => ({
    id: i.event_id,
    eventId: i.event_id,
    eventDate: i.event_date,
    bodyTempCelsius: i.body_temp_celsius,
    infectionSite: i.infection_site || '',
    pathogenIdentified: i.pathogen_identified || '',
    antibioticName: i.antibiotic_name || '',
    hospitalizationDays: i.hospitalization_days,
    notes: i.notes || '',
  }));

  const prophylaxisLogs = db.prepare('SELECT * FROM hcl_prophylaxis_logs WHERE profile_key = ? ORDER BY log_date DESC, rowid DESC').all(key).map((p) => ({
    id: p.log_id,
    logId: p.log_id,
    logDate: p.log_date,
    smzTmpActive: p.smz_tmp_active === 1,
    acyclovirActive: p.acyclovir_active === 1,
    gCsfDoseUg: p.g_csf_dose_ug,
    notes: p.notes || '',
  }));

  const labs = db.prepare('SELECT * FROM lab_results WHERE profile_key = ? ORDER BY measured_on, rowid').all(key).map((l) => ({
    id: l.result_id,
    resultId: l.result_id,
    metricKey: l.metric_key,
    metric: metricMap[l.metric_key]?.title || l.metric_key,
    date: l.measured_on ?? null,
    value: l.numeric_value,
    numericValue: l.numeric_value,
    unit: l.unit || metricMap[l.metric_key]?.unit || '',
    refLow: l.ref_low,
    refHigh: l.ref_high,
    method: l.recorded_method || '',
    org: l.testing_facility || '',
    reportId: l.report_code ?? null,
    is_private: l.is_private ? 1 : 0,
    private: !!l.is_private,
  }));

  const feelings = db.prepare('SELECT * FROM feelings_logs WHERE profile_key = ? ORDER BY logged_date DESC, rowid DESC').all(key).map((f) => ({
    id: f.feeling_id,
    feelingId: f.feeling_id,
    date: f.logged_date,
    topic: '随感自述',
    body: f.symptom_note,
    energyRating: f.energy_rating,
    is_private: f.is_private ? 1 : 0,
    private: !!f.is_private,
  }));

  const visitPrepQuestions = db.prepare('SELECT * FROM visit_prep_questions WHERE profile_key = ? ORDER BY created_date DESC, rowid DESC').all(key).map((q) => ({
    id: q.question_id,
    questionId: q.question_id,
    createdDate: q.created_date,
    questionText: q.question_text,
    targetDoctor: q.target_doctor || '',
    answeredFlag: q.answered_flag === 1,
    answerNotes: q.answer_notes || '',
    is_private: q.is_private ? 1 : 0,
    private: !!q.is_private,
  }));

  const clinicalNotes = db.prepare('SELECT * FROM clinical_notes WHERE profile_key = ? ORDER BY note_date DESC, rowid DESC').all(key).map((n) => ({
    id: n.note_id,
    noteId: n.note_id,
    noteDate: n.note_date,
    visitFacility: n.visit_facility || '',
    doctorTitle: n.doctor_title || '',
    clinicalSummary: n.clinical_summary,
    instructions: n.instructions || '',
    is_private: n.is_private ? 1 : 0,
    private: !!n.is_private,
  }));

  const savedTrials = db.prepare('SELECT * FROM saved_trials WHERE profile_key = ? ORDER BY rowid').all(key).map((t) => ({
    id: t.save_id,
    saveId: t.save_id,
    nctId: t.nct_id,
    savedOn: t.saved_on,
    notes: t.notes || '',
    title: t.title || '',
  }));

  let dashKeys = ['ANC_10E9_L', 'PLT_10E9_L', 'HGB_G_L', 'MONO_10E9_L', 'SPLEEN_CM', 'BRAF_V600E_PCT', 'FATIGUE_SCORE', 'FEVER_INFECTION_DAYS'];
  try {
    const parsed = (pr.dash_keys || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (parsed.length) dashKeys = parsed;
  } catch { /* fallback */ }

  return {
    id: key,
    profileKey: key,
    name: pr.name || '',
    age: pr.age ?? null,
    meta: pr.meta || '',
    tag: pr.meta || '',
    headline: pr.headline || '',
    actionPlan: pr.action_plan ?? null,
    dashKeys,
    createdOn: pr.created_on ?? null,
    isDemo: !!pr.is_demo,
    metricDefs,
    metricGroups,
    boneMarrow,
    flowCytometry,
    brafGenetics,
    spleenExams,
    purineTherapies,
    targetedTherapies,
    infectionEvents,
    prophylaxisLogs,
    labs,
    feelings,
    visitPrepQuestions,
    clinicalNotes,
    savedTrials,
  };
}

export function readBootstrap(db) {
  const rows = db.prepare('SELECT * FROM subjects ORDER BY rowid').all();
  return {
    TODAY: SNAPSHOT_TODAY,
    metricDefs: readMetricDefs(db),
    profiles: rows.map((pr) => readSubject(db, pr)),
  };
}

export function readDerivedStatus(db, profileKey) {
  const subject = db.prepare('SELECT * FROM subjects WHERE profile_key = ?').get(profileKey);
  if (!subject) return null;
  return readSubject(db, subject);
}

/** 出口 1：看板摘要（严格剔除 is_private = 1 记录，包括私密随感与私密自评） */
export function buildDashboardSummary(profile) {
  const publicLabs = filterNonPrivate(profile.labs || []);
  const publicFeelings = filterNonPrivate(profile.feelings || []);
  const publicQuestions = filterNonPrivate(profile.visitPrepQuestions || []);
  const publicNotes = filterNonPrivate(profile.clinicalNotes || []);

  const latestByKey = (k) => {
    const arr = publicLabs.filter((l) => l.metricKey === k);
    return arr.length ? arr[arr.length - 1] : null;
  };

  const hiddenCount =
    (profile.feelings?.length || 0) - publicFeelings.length +
    (profile.labs?.length || 0) - publicLabs.length +
    (profile.visitPrepQuestions?.length || 0) - publicQuestions.length +
    (profile.clinicalNotes?.length || 0) - publicNotes.length;

  return {
    profileKey: profile.profileKey,
    name: profile.name,
    age: profile.age,
    meta: profile.meta,
    headline: profile.headline,
    isDemo: profile.isDemo,
    latestLabs: {
      ANC_10E9_L: latestByKey('ANC_10E9_L'),
      PLT_10E9_L: latestByKey('PLT_10E9_L'),
      HGB_G_L: latestByKey('HGB_G_L'),
      MONO_10E9_L: latestByKey('MONO_10E9_L'),
      SPLEEN_CM: latestByKey('SPLEEN_CM'),
      BRAF_V600E_PCT: latestByKey('BRAF_V600E_PCT'),
      FATIGUE_SCORE: latestByKey('FATIGUE_SCORE'),
      FEVER_INFECTION_DAYS: latestByKey('FEVER_INFECTION_DAYS'),
    },
    latestBoneMarrow: (profile.boneMarrow || [])[0] || null,
    latestFlow: (profile.flowCytometry || [])[0] || null,
    latestBraf: (profile.brafGenetics || [])[0] || null,
    latestSpleen: (profile.spleenExams || [])[0] || null,
    latestPurine: (profile.purineTherapies || [])[0] || null,
    latestTarget: (profile.targetedTherapies || [])[0] || null,
    savedTrialsCount: profile.savedTrials?.length || 0,
    privacyNotice: `已物理隔离 ${hiddenCount} 条私密自述记录，外部出口零外泄`,
    hiddenCount,
  };
}

/** 出口 2：就医/复诊导出（结构化就医沟通包，严格剥离私密记录） */
export function buildExportBundle(profile) {
  const publicLabs = filterNonPrivate(profile.labs || []);
  const publicFeelings = filterNonPrivate(profile.feelings || []);
  const publicQuestions = filterNonPrivate(profile.visitPrepQuestions || []);
  const publicNotes = filterNonPrivate(profile.clinicalNotes || []);

  const isolatedCount =
    (profile.feelings?.length || 0) - publicFeelings.length +
    (profile.labs?.length || 0) - publicLabs.length +
    (profile.visitPrepQuestions?.length || 0) - publicQuestions.length +
    (profile.clinicalNotes?.length || 0) - publicNotes.length;

  return {
    exportDate: SNAPSHOT_TODAY,
    patient: {
      name: profile.name,
      age: profile.age,
      headline: profile.headline,
      actionPlan: profile.actionPlan,
    },
    boneMarrow: profile.boneMarrow || [],
    flowCytometry: profile.flowCytometry || [],
    brafGenetics: profile.brafGenetics || [],
    spleenExams: profile.spleenExams || [],
    purineTherapies: profile.purineTherapies || [],
    targetedTherapies: profile.targetedTherapies || [],
    infectionEvents: profile.infectionEvents || [],
    prophylaxisLogs: profile.prophylaxisLogs || [],
    labs: publicLabs,
    clinicalNotes: publicNotes,
    questionsForDoctor: publicQuestions,
    publicFeelings,
    privacyStatement: `就诊导出已自动执行物理隔离，共屏蔽 ${isolatedCount} 条患者私密日志。`,
    isolatedCount,
  };
}

/** 出口 3：AI 提示词草稿上下文（严格剥离私密日记） */
export function buildAgentContext(profile) {
  const sum = buildDashboardSummary(profile);
  const lines = [
    `【患者病程资料摘要 · 毛细胞白血病工作台】`,
    `姓名：${profile.name} | 年龄：${profile.age ?? '未提供'} | 档案：${profile.profileKey} (${profile.isDemo ? '演示档案' : '真实档案'})`,
    `诊断概要：${profile.headline || '无'}`,
    `行动指引：${profile.actionPlan || '定期复诊监测'}`,
  ];

  if (sum.latestLabs.ANC_10E9_L) {
    lines.push(`最新中性粒细胞 (ANC)：${sum.latestLabs.ANC_10E9_L.value} ${sum.latestLabs.ANC_10E9_L.unit} (${sum.latestLabs.ANC_10E9_L.date})`);
  }
  if (sum.latestLabs.PLT_10E9_L) {
    lines.push(`最新血小板计数 (PLT)：${sum.latestLabs.PLT_10E9_L.value} ${sum.latestLabs.PLT_10E9_L.unit} (${sum.latestLabs.PLT_10E9_L.date})`);
  }
  if (sum.latestLabs.HGB_G_L) {
    lines.push(`最新血红蛋白 (HGB)：${sum.latestLabs.HGB_G_L.value} ${sum.latestLabs.HGB_G_L.unit} (${sum.latestLabs.HGB_G_L.date})`);
  }
  if (sum.latestLabs.MONO_10E9_L) {
    lines.push(`最新单核细胞 (MONO)：${sum.latestLabs.MONO_10E9_L.value} ${sum.latestLabs.MONO_10E9_L.unit} (${sum.latestLabs.MONO_10E9_L.date})`);
  }
  if (sum.latestBraf) {
    lines.push(`BRAF V600E 突变：${sum.latestBraf.mutationPresent ? '阳性 (丰度 ' + sum.latestBraf.vafPercent + '%)' : '阴性'} (${sum.latestBraf.testedOn})`);
  }
  if (sum.latestSpleen) {
    lines.push(`脾脏触诊：肋下 ${sum.latestSpleen.palpationBelowCostalCm} cm (${sum.latestSpleen.examDate})`);
  }
  if (sum.latestPurine) {
    lines.push(`嘌呤类似物方案：${sum.latestPurine.drugName} (${sum.latestPurine.startDate} ~ ${sum.latestPurine.endDate || '进行中'})`);
  }
  if (sum.latestTarget) {
    lines.push(`靶向治疗：${sum.latestTarget.drugName} ${sum.latestTarget.dailyDoseMg}mg/d (${sum.latestTarget.startDate} ~ ${sum.latestTarget.endDate || '维持中'})`);
  }

  lines.push(`【隐私安全隔离】：已物理过滤 ${sum.hiddenCount} 条私密自述记录，本对话上下文零隐私泄露。`);
  return lines.join('\n');
}

export function bootstrapForExit(db, exit = 'full') {
  const full = readBootstrap(db);
  if (exit === 'full') return full;
  if (exit === 'dashboard') {
    return {
      TODAY: full.TODAY,
      profiles: full.profiles.map((p) => buildDashboardSummary(p)),
    };
  }
  if (exit === 'visit') {
    return {
      TODAY: full.TODAY,
      profiles: full.profiles.map((p) => buildExportBundle(p)),
    };
  }
  if (exit === 'agent') {
    return {
      TODAY: full.TODAY,
      contexts: Object.fromEntries(full.profiles.map((p) => [p.profileKey, buildAgentContext(p)])),
    };
  }
  return full;
}
