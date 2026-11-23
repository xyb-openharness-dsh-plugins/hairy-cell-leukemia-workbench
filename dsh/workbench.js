/**
 * 领域服务（小毛宝 HairyPal · 毛细胞白血病工作台）：
 * 数据根管理 → SQLite 持久化开库/迁移 → 合成档案播种 → CRUD 写入 → 临床试验 249 条真实快照检索与四档匹配 → MinerU 六部件。
 */
import { join, dirname } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openStore, closeStore, migrate } from './store.js';
import {
  resolveMineruToken, saveMineruToken, MINERU_TOKEN_URL, defaultTokenFile,
  importFiles, toCandidates, parseLocalText, extractWithMineru, describeMineruFailure,
} from './mineru.js';
import { extractObservationCandidates } from './extract.js';
import { seedDemoData, HCL_METRIC_GROUPS } from './demo.js';
import { readBootstrap, bootstrapForExit, readDerivedStatus } from './readmodels.js';
import { DB_FILE } from '../lib/identity.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const TRIALS_SNAPSHOT_PATH = join(HERE, '..', 'research', 'trials-snapshot.json');

let _cachedTrials = null;
function loadTrialsSnapshot() {
  if (_cachedTrials) return _cachedTrials;
  if (!existsSync(TRIALS_SNAPSHOT_PATH)) return { snapshotDate: '2026-11-23', stats: { recordCount: 0 }, studies: [] };
  try {
    _cachedTrials = JSON.parse(readFileSync(TRIALS_SNAPSHOT_PATH, 'utf8'));
    return _cachedTrials;
  } catch {
    return { snapshotDate: '2026-11-23', stats: { recordCount: 0 }, studies: [] };
  }
}

export class Workbench {
  constructor({ root, seedDemo = true, tokenFile = null } = {}) {
    if (typeof root !== 'string' || root.trim() === '') throw new Error('Workbench 需要 root（用户资料目录）');
    this.root = root;
    this.dbFile = join(root, DB_FILE);
    this.db = null;
    this.seedDemo = seedDemo;
    this.tokenFile = tokenFile;
  }

  open() {
    if (this.db) return this;
    this.db = openStore(this.dbFile);
    this.migrations = migrate(this.db);
    if (!this._rootApplied) {
      this._rootApplied = true;
      try {
        const row = this.db.prepare("SELECT value FROM app_setting WHERE key='data_root'").get();
        if (row?.value && row.value !== this.root && existsSync(row.value)) {
          closeStore(this.db);
          this.root = row.value;
          this.dbFile = join(this.root, DB_FILE);
          this.db = openStore(this.dbFile);
          this.migrations = migrate(this.db);
        }
      } catch { /* ignore */ }
    }
    this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 };
    return this;
  }

  close() {
    if (this.db) {
      closeStore(this.db);
      this.db = null;
    }
  }

  get dataRoot() { return this.root; }

  setDataRoot(nextRoot) {
    this.open();
    const dir = String(nextRoot || '').trim();
    if (!dir || dir === this.root) return this.root;
    const prevRoot = this.root;
    const prevFile = this.dbFile;
    closeStore(this.db);
    this.db = null;
    try {
      this.dbFile = join(dir, DB_FILE);
      this.db = openStore(this.dbFile);
      this.migrations = migrate(this.db);
      this.root = dir;
      this.db.prepare("INSERT INTO app_setting(key,value,updated_at) VALUES('data_root',?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").run(dir);
      this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 };
      return this.root;
    } catch (error) {
      this.root = prevRoot;
      this.dbFile = prevFile;
      try { this.db = openStore(this.dbFile); } catch { this.db = null; }
      throw error;
    }
  }

  bootstrap(exit = 'full') {
    this.open();
    return exit === 'full' ? readBootstrap(this.db) : bootstrapForExit(this.db, exit);
  }

  derivedStatus(profileKey) {
    this.open();
    return readDerivedStatus(this.db, profileKey);
  }

  listSubjects() {
    this.open();
    return this.db.prepare('SELECT profile_key, name, age, meta, is_demo, created_on FROM subjects ORDER BY rowid DESC').all()
      .map((r) => ({ profileKey: r.profile_key, name: r.name, age: r.age, meta: r.meta, isDemo: !!r.is_demo, createdOn: r.created_on }));
  }

  createSubject({ name, age = null, meta = '', headline = '' } = {}) {
    this.open();
    const clean = String(name || '').trim();
    if (!clean) throw new Error('请填写档案名（可以是昵称）');
    if (clean.length > 40) throw new Error('档案名太长（≤40 字）');
    const key = 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    const today = new Date().toISOString().slice(0, 10);
    const dashKeys = 'ANC_10E9_L,PLT_10E9_L,HGB_G_L,MONO_10E9_L,SPLEEN_CM,BRAF_V600E_PCT,FATIGUE_SCORE,FEVER_INFECTION_DAYS';
    this.db.prepare('INSERT INTO subjects (profile_key, name, age, meta, headline, dash_keys, created_on, is_demo) VALUES (?,?,?,?,?,?,?,0)')
      .run(key, clean, age != null ? Number(age) : null, String(meta || '').trim() || '新建真实档案 · 待补充诊断与治疗记录', String(headline || '').trim() || '新建档案，尚未录入化验与专护记录', dashKeys, today);
    const insGroup = this.db.prepare('INSERT OR IGNORE INTO metric_group_titles (category, title, sort_order) VALUES (?,?,?)');
    for (const g of HCL_METRIC_GROUPS) insGroup.run(g.category, g.title, g.sort_order);
    return { profileKey: key, name: clean, isDemo: false, records: this.listSubjects() };
  }

  deleteSubject(profileKey) {
    this.open();
    const key = String(profileKey || '').trim();
    const sub = this.db.prepare('SELECT is_demo FROM subjects WHERE profile_key = ?').get(key);
    if (!sub || sub.is_demo === 1) {
      return { deleted: null, reason: '不存在或演示档案不可删除', records: this.listSubjects() };
    }
    const tables = [
      'lab_results', 'hcl_bone_marrow', 'hcl_flow_cytometry', 'hcl_braf_genetics',
      'hcl_spleen_exams', 'hcl_purine_therapies', 'hcl_targeted_therapies', 'hcl_infection_events',
      'hcl_prophylaxis_logs', 'feelings_logs', 'visit_prep_questions', 'clinical_notes',
      'external_documents', 'saved_trials', 'import_batches', 'import_candidates', 'section_titles',
    ];
    this.db.exec('BEGIN');
    try {
      for (const t of tables) this.db.prepare(`DELETE FROM ${t} WHERE profile_key = ?`).run(key);
      const info = this.db.prepare('DELETE FROM subjects WHERE profile_key = ? AND is_demo = 0').run(key);
      this.db.exec('COMMIT');
      const changed = Number(info?.changes ?? 0);
      return { deleted: changed > 0 ? key : null, records: this.listSubjects() };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  addRecord({ kind, profileKey, payload = {}, private: isPrivate } = {}) {
    this.open();
    const cleanKey = String(profileKey || '').trim();
    if (!cleanKey) throw new Error('缺少 profileKey');
    const sub = this.db.prepare('SELECT profile_key FROM subjects WHERE profile_key = ?').get(cleanKey);
    if (!sub) throw new Error('档案不存在：' + cleanKey);
    const P = payload || {};
    const privDefault = (kind === 'feel' || kind === 'feelings') ? 1 : 0;
    const priv = isPrivate === undefined ? privDefault : (isPrivate ? 1 : 0);
    const today = new Date().toISOString().slice(0, 10);
    let info;

    if (kind === 'lab') {
      if (!P.date || P.value == null) throw new Error('化验日期与结果为必填项');
      const mdef = this.db.prepare('SELECT key, unit FROM metric_defs WHERE key = ? OR title = ?').get(String(P.metricKey || P.metric || ''), String(P.metric || P.metricKey || ''));
      if (!mdef) throw new Error('未知指标：' + (P.metricKey || P.metric));
      const resId = 'lab-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
      info = this.db.prepare(`INSERT INTO lab_results
        (result_id, profile_key, metric_key, measured_on, numeric_value, unit, ref_low, ref_high, recorded_method, testing_facility, report_code, is_private, created_on)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(resId, cleanKey, mdef.key, P.date, Number(P.value), P.unit || mdef.unit || '',
          P.refLow != null ? Number(P.refLow) : null, P.refHigh != null ? Number(P.refHigh) : null,
          P.method || '手工录入', P.org || '自录', P.reportCode || null, priv, today);
    } else if (kind === 'bone_marrow') {
      const recId = 'bm-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_bone_marrow
        (record_id, profile_key, biopsy_date, dry_tap_flag, fibrosis_score, leukemic_infiltrate_pct, fried_egg_pattern_present, trap_stain_result, source_facility, report_doc_id)
        VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .run(recId, cleanKey, P.biopsyDate || today, P.dryTapFlag ? 1 : 0, P.fibrosisScore || '',
          P.leukemicInfiltratePct != null ? Number(P.leukemicInfiltratePct) : null,
          P.friedEggPatternPresent ? 1 : 0, P.trapStainResult || '', P.sourceFacility || '', P.reportDocId || null);
    } else if (kind === 'flow') {
      const flowId = 'flow-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_flow_cytometry
        (flow_id, profile_key, test_date, cd20_result, cd22_result, cd11c_result, cd25_result, cd103_result, cd123_result, annexin_a1_result, source_facility, report_doc_id)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(flowId, cleanKey, P.testDate || today, P.cd20Result || '', P.cd22Result || '',
          P.cd11cResult || '', P.cd25Result || '', P.cd103Result || '', P.cd123Result || '',
          P.annexinA1Result || '', P.sourceFacility || '', P.reportDocId || null);
    } else if (kind === 'braf') {
      const gId = 'braf-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_braf_genetics
        (gene_record_id, profile_key, tested_on, mutation_present, test_technique, vaf_percent, sample_source, source_facility)
        VALUES (?,?,?,?,?,?,?,?)`)
        .run(gId, cleanKey, P.testedOn || today, P.mutationPresent ? 1 : 0, P.testTechnique || 'ddPCR',
          P.vafPercent != null ? Number(P.vafPercent) : null, P.sampleSource || '外周血', P.sourceFacility || '');
    } else if (kind === 'spleen') {
      const sId = 'spl-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_spleen_exams
        (exam_id, profile_key, exam_date, palpation_below_costal_cm, ultrasound_thickness_mm, ultrasound_length_mm, splenic_infarction_flag, examiner_or_facility, notes)
        VALUES (?,?,?,?,?,?,?,?,?)`)
        .run(sId, cleanKey, P.examDate || today, P.palpationBelowCostalCm != null ? Number(P.palpationBelowCostalCm) : 0,
          P.ultrasoundThicknessMm != null ? Number(P.ultrasoundThicknessMm) : null,
          P.ultrasoundLengthMm != null ? Number(P.ultrasoundLengthMm) : null,
          P.splenicInfarctionFlag ? 1 : 0, P.examinerOrFacility || '', P.notes || '');
    } else if (kind === 'purine') {
      if (!P.drugName) throw new Error('嘌呤类似物药物名称为必填项');
      const tId = 'purine-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_purine_therapies
        (therapy_id, profile_key, drug_name, start_date, end_date, total_dose_mg_m2, admin_route, cycle_number, hospital_name, notes)
        VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .run(tId, cleanKey, P.drugName, P.startDate || today, P.endDate || null,
          P.totalDoseMgM2 != null ? Number(P.totalDoseMgM2) : null, P.adminRoute || '',
          P.cycleNumber != null ? Number(P.cycleNumber) : 1, P.hospitalName || '', P.notes || '');
    } else if (kind === 'targeted') {
      if (!P.drugName) throw new Error('靶向药物名称为必填项');
      const tId = 'targ-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_targeted_therapies
        (target_id, profile_key, drug_name, start_date, end_date, daily_dose_mg, combo_rituximab_flag, adverse_effects, hospital_name)
        VALUES (?,?,?,?,?,?,?,?,?)`)
        .run(tId, cleanKey, P.drugName, P.startDate || today, P.endDate || null,
          P.dailyDoseMg != null ? Number(P.dailyDoseMg) : null, P.comboRituximabFlag ? 1 : 0,
          P.adverseEffects || '', P.hospitalName || '');
    } else if (kind === 'infection') {
      const eId = 'inf-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_infection_events
        (event_id, profile_key, event_date, body_temp_celsius, infection_site, pathogen_identified, antibiotic_name, hospitalization_days, notes)
        VALUES (?,?,?,?,?,?,?,?,?)`)
        .run(eId, cleanKey, P.eventDate || today, P.bodyTempCelsius != null ? Number(P.bodyTempCelsius) : null,
          P.infectionSite || '', P.pathogenIdentified || '', P.antibioticName || '',
          P.hospitalizationDays != null ? Number(P.hospitalizationDays) : 0, P.notes || '');
    } else if (kind === 'prophylaxis') {
      const pId = 'proph-' + Date.now().toString(36);
      info = this.db.prepare(`INSERT INTO hcl_prophylaxis_logs
        (log_id, profile_key, log_date, smz_tmp_active, acyclovir_active, g_csf_dose_ug, notes)
        VALUES (?,?,?,?,?,?,?)`)
        .run(pId, cleanKey, P.logDate || today, P.smzTmpActive ? 1 : 0, P.acyclovirActive ? 1 : 0,
          P.gCsfDoseUg != null ? Number(P.gCsfDoseUg) : 0, P.notes || '');
    } else if (kind === 'feel' || kind === 'feelings') {
      if (!P.body && !P.symptomNote && !P.noteBody) throw new Error('记录内容为必填项');
      const fId = 'feel-' + Date.now().toString(36);
      info = this.db.prepare('INSERT INTO feelings_logs (feeling_id, profile_key, logged_date, symptom_note, energy_rating, is_private, created_on) VALUES (?,?,?,?,?,?,?)')
        .run(fId, cleanKey, P.loggedDate || P.date || today, P.symptomNote || P.body || P.noteBody, P.energyRating != null ? Number(P.energyRating) : null, priv, today);
    } else if (kind === 'q' || kind === 'visit_prep') {
      if (!P.questionText && !P.question) throw new Error('复诊问题内容为必填项');
      const qId = 'vp-' + Date.now().toString(36);
      info = this.db.prepare('INSERT INTO visit_prep_questions (question_id, profile_key, created_date, question_text, target_doctor, answered_flag, answer_notes, is_private) VALUES (?,?,?,?,?,?,?,?)')
        .run(qId, cleanKey, P.createdDate || today, P.questionText || P.question, P.targetDoctor || '', P.answeredFlag ? 1 : 0, P.answerNotes || '', priv);
    } else if (kind === 'clinical_note') {
      if (!P.clinicalSummary) throw new Error('病历小结为必填项');
      const nId = 'cn-' + Date.now().toString(36);
      info = this.db.prepare('INSERT INTO clinical_notes (note_id, profile_key, note_date, visit_facility, doctor_title, clinical_summary, instructions, is_private) VALUES (?,?,?,?,?,?,?,?)')
        .run(nId, cleanKey, P.noteDate || today, P.visitFacility || '', P.doctorTitle || '', P.clinicalSummary, P.instructions || '', priv);
    } else if (kind === 'trial_save') {
      if (!P.nctId && !P.recordId) throw new Error('试验编号为必填项');
      const nct = P.nctId || P.recordId;
      const sId = 'save-' + Date.now().toString(36);
      info = this.db.prepare('INSERT INTO saved_trials (save_id, profile_key, nct_id, saved_on, notes, title) VALUES (?,?,?,?,?,?) ON CONFLICT(profile_key, nct_id) DO UPDATE SET saved_on=excluded.saved_on, notes=excluded.notes')
        .run(sId, cleanKey, nct, today, P.notes || '用户收藏', P.title || '');
    } else {
      throw new Error('不支持的记录类型：' + kind);
    }
    return { ok: true, id: info.lastInsertRowid, kind };
  }

  /** 35 号临床试验检索与四档分层匹配（接入 research/trials-snapshot.json 249 条真实快照） */
  trialMatch(keyword = '', { status = 'all', chinaOnly = false, studyType = 'all', limit = 40 } = {}) {
    const snap = loadTrialsSnapshot();
    const q = String(keyword || '').trim().toLowerCase();
    const all = Array.isArray(snap.studies) ? snap.studies : (Array.isArray(snap.trials) ? snap.trials : []);
    const filtered = all.filter((t) => {
      if (chinaOnly && !t.hasChinaSite) return false;
      if (status === 'recruiting' && !/^(RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION)$/i.test(t.status || t.overallStatus || '')) return false;
      if (studyType !== 'all' && String(t.studyType || '').toUpperCase() !== studyType.toUpperCase()) return false;
      if (!q) return true;
      const hay = [t.nctId, t.briefTitle || t.title, ...(t.conditions || []), ...(t.interventions || []).map((x) => (typeof x === 'string' ? x : x.name || ''))].join(' ').toLowerCase();
      return hay.includes(q);
    });

    const rows = filtered.slice(0, limit).map((t) => {
      const title = t.briefTitle || t.title || '';
      const conds = (t.conditions || []).join(' ');
      const relevant = /hairy cell|hcl|leukemic reticuloendotheliosis|毛细胞白血病|cladribine|pentostatin|vemurafenib|moxetumomab/i.test(`${title} ${conds}`);
      const recruiting = /^(RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION)$/i.test(t.status || t.overallStatus || '');

      const evidence = [
        { item: '疾病诊断', status: relevant ? '符合' : '无法自动匹配', note: '根据登记适应症与入排标准核对；条目无法结构化需人工核对' },
        { item: '就诊地区', status: t.hasChinaSite ? '符合' : '待确认', note: '国内中心分布需与主治医生核实' },
        { item: '招募状态', status: recruiting ? '符合' : '待确认', note: '登记状态，未核实，以研究中心实时答复为准' },
      ];
      const compared = evidence.filter((e) => e.status === '符合' || e.status === '无法自动匹配').length;
      const matched = evidence.filter((e) => e.status === '符合').length;
      const waiting = evidence.filter((e) => e.status === '待确认').length;
      const pct = compared >= 2 ? Math.round((matched / compared) * 100) : null;

      let band = '需补充信息';
      let tier = '需补充信息';
      if (!relevant) {
        band = '硬性条件不满足';
        tier = '暂不匹配';
      } else if (pct === 100) {
        band = '字段都对得上';
        tier = '优先核对';
      } else if (pct != null && pct > 0) {
        band = '部分对得上';
        tier = '可讨论';
      }

      return {
        recordId: t.nctId,
        nctId: t.nctId,
        id: t.nctId,
        title: title,
        overallStatus: t.status || t.overallStatus || 'UNKNOWN',
        status: t.status || t.overallStatus || 'UNKNOWN',
        studyType: t.studyType || '',
        phase: t.phase || '',
        hasChinaSite: !!t.hasChinaSite,
        url: t.url || `https://clinicaltrials.gov/study/${t.nctId}`,
        rankTier: band,
        tier: tier,
        band: band,
        matched: matched,
        compared: compared,
        waiting: waiting,
        denominator: compared,
        pct: pct,
        disclaimer: '这不是入组资格，也不代表效果；登记状态，未核实；登记 ≠ 有效 ≠ 安全 ≠ 可入组',
        evidence: evidence,
      };
    });

    return {
      snapshotDate: snap.meta?.snapshotDate || snap.snapshotDate || '2026-11-23',
      totalInSnapshot: all.length,
      matchedCount: filtered.length,
      records: rows,
      note: '检索基于 ClinicalTrials.gov API v2 真实快照（249条）；待确认项按 0 计；这不是入组资格，也不代表效果。',
    };
  }

  mineruStatus() {
    const resolved = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile });
    return {
      tokenUrl: MINERU_TOKEN_URL,
      configured: !!resolved,
      source: resolved?.source ?? null,
      masked: resolved ? '****' + String(resolved.token).slice(-4) : null,
      tokenFile: resolved?.source === 'file' ? (this.tokenFile || defaultTokenFile()) : null,
      note: resolved
        ? (resolved.source === 'file'
          ? '已从本机密钥文件读取（0600 权限）；只显示后 4 位'
          : '来自环境变量 MINERU_TOKEN（兜底来源）；建议在设置页保存到本机密钥文件')
        : '未配置：设置页可手工填入并保存到本机密钥文件（.gitignore 已忽略）',
    };
  }

  saveMineruToken(input = {}) {
    const token = String(input?.token ?? input ?? '').trim();
    const result = saveMineruToken(token, { tokenFile: this.tokenFile });
    if (!result.saved) return { ok: false, error: result.reason === 'empty-token' ? 'Token 为空，未保存' : 'Token 过长，未保存' };
    const after = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile });
    return { ok: true, path: result.path, masked: after ? '****' + String(after.token).slice(-4) : null, note: '已保存到本机密钥文件（0600）' };
  }

  mineruImport({ profileKey, files } = {}) {
    this.open();
    const key = String(profileKey || '').trim();
    if (!key) throw new Error('缺少 profileKey');
    if (!this.db.prepare('SELECT 1 FROM subjects WHERE profile_key = ?').get(key)) throw new Error('档案不存在：' + key);
    const list = Array.isArray(files) ? files : [];
    const result = importFiles(list);
    const batchId = 'batch-' + Date.now().toString(36);
    this.db.prepare('INSERT INTO import_batches (batch_id, profile_key, imported_on, source_kind, file_name, row_count) VALUES (?,?,?,?,?,?)')
      .run(batchId, key, new Date().toISOString().slice(0, 10), 'user_upload', `上传 ${list.length} 个文件`, list.length);
    return { ok: true, batchId, batchRowId: batchId, accepted: result.accepted, rejected: result.rejected };
  }

  mineruExtractLocal({ batchId, batchRowId, profileKey, text, name, dateHint } = {}) {
    this.open();
    const bId = batchId || batchRowId;
    if (!bId) throw new Error('缺少批次（先导入登记）');
    const pKey = String(profileKey || 'zhao-guodong').trim();
    const source = String(text || '');
    if (!source.trim()) throw new Error('文本为空，不抽取');
    const cands = extractObservationCandidates(source, dateHint ?? null);
    const ins = this.db.prepare('INSERT INTO import_candidates (candidate_id, batch_id, profile_key, metric_key, measured_on, extracted_val, unit, in_use, created_on) VALUES (?,?,?,?,?,?,?,0,?)');
    const out = [];
    const today = new Date().toISOString().slice(0, 10);
    for (const c of cands) {
      const cid = 'cand-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
      const mKey = c.payload.metricCode;
      const dt = c.payload.date || today;
      const val = c.payload.value;
      const unit = c.payload.unit || '';
      ins.run(cid, bId, pKey, mKey, dt, val, unit, today);
      out.push({ candidateId: cid, batchId: bId, metricKey: mKey, date: dt, value: val, confidence: c.confidence });
    }
    return { ok: true, batchId: bId, batchRowId: bId, candidatesCount: out.length, candidates: out };
  }

  async mineruCloudExtract({ batchId, filePath } = {}) {
    this.open();
    const tokenInfo = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile });
    if (!tokenInfo) {
      return { ok: false, error: 'needsSetup', message: '未配置 MinerU Token：请在设置页保存 Token 或设置 MINERU_TOKEN 环境变量' };
    }
    try {
      const result = await extractWithMineru({ filePath, token: tokenInfo.token });
      return { ok: true, result };
    } catch (err) {
      return { ok: false, error: 'extractFailed', message: describeMineruFailure(err) };
    }
  }

  mineruVerify({ candidateId, inUse, edits = {} } = {}) {
    this.open();
    const cid = String(candidateId);
    const row = this.db.prepare('SELECT * FROM import_candidates WHERE candidate_id = ?').get(cid);
    if (!row) throw new Error('候选不存在：' + cid);
    const updatedVal = edits.extractedVal != null ? Number(edits.extractedVal) : row.extracted_val;
    this.db.prepare('UPDATE import_candidates SET in_use = ?, extracted_val = ? WHERE candidate_id = ?')
      .run(inUse ? 1 : 0, updatedVal, cid);

    // 核对入库冲突：若存在相同日期、相同指标但不同数值的已有结果，记录到 import_conflicts
    const existing = this.db.prepare('SELECT * FROM lab_results WHERE profile_key = ? AND metric_key = ? AND measured_on = ?')
      .get(row.profile_key, row.metric_key, row.measured_on);
    if (existing && Math.abs(existing.numeric_value - updatedVal) > 1e-4) {
      const confId = 'conf-' + Date.now().toString(36);
      this.db.prepare('INSERT INTO import_conflicts (conflict_id, candidate_id, conflict_kind, existing_val, candidate_val, resolved_flag) VALUES (?,?,?,?,?,0)')
        .run(confId, cid, 'value_mismatch', existing.numeric_value, updatedVal);
    }

    return { ok: true, candidateId: cid, inUse: !!inUse, extractedVal: updatedVal };
  }
}
