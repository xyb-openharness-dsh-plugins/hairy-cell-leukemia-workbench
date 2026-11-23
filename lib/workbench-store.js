import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, realpathSync, statSync, readFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, normalize, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

const FORBIDDEN = [homedir(), join(homedir(), 'Desktop'), join(homedir(), 'Downloads'), tmpdir()]
const clean = (value) => normalize(resolve(String(value || '')))

export function validateDataRoot(candidate) {
  if (typeof candidate !== 'string' || !candidate.trim() || !isAbsolute(candidate)) throw new Error('资料目录必须是绝对路径')
  const root = clean(candidate)
  const resolvedForbidden = FORBIDDEN.map((p) => clean(p))
  if (resolvedForbidden.includes(root) || root === '/') throw new Error('主目录、桌面、下载目录和临时目录不能作为资料目录')
  let real
  try { real = realpathSync(root) } catch { throw new Error('所选资料目录不存在或不可访问') }
  if (!statSync(real).isDirectory()) throw new Error('所选路径不是目录')
  if (resolvedForbidden.includes(clean(real))) throw new Error('主目录、桌面、下载目录和临时目录不能作为资料目录')
  return real
}

function openDb(file) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);')
  const applied = db.prepare('SELECT 1 FROM schema_migrations WHERE version=1').get()
  if (!applied) {
    const sql = readFileSync(new URL('../schema/0001_initial.sql', import.meta.url), 'utf8')
    db.exec('BEGIN IMMEDIATE;')
    try {
      db.exec(sql)
      db.prepare('INSERT INTO schema_migrations(version,applied_at) VALUES(1,?)').run(new Date().toISOString())
      db.exec('COMMIT;')
    } catch (error) { db.exec('ROLLBACK;'); db.close(); throw error }
  }
  return db
}

export function createWorkbenchStore(configRoot) {
  if (!configRoot) throw new Error('工作台 config.root 未设置')
  const stateFile = join(configRoot, 'workbench-state.sqlite')
  openDb(stateFile).close()
  const initialRoot = resolve(configRoot, 'data')
  const dataRoot = () => {
    const state = openDb(stateFile)
    let configured
    try { configured = state.prepare('SELECT value FROM app_setting WHERE key=?').get('data_root')?.value }
    finally { state.close() }
    if (!configured) mkdirSync(initialRoot, { recursive: true, mode: 0o700 })
    return validateDataRoot(configured || initialRoot)
  }
  const db = () => openDb(join(dataRoot(), 'hairy-cell-leukemia.sqlite'))

  function setDataRoot(candidate) {
    const root = validateDataRoot(candidate)
    const state = openDb(stateFile)
    try {
      state.prepare(`INSERT INTO app_setting(key,value,updated_at) VALUES(?,?,?)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`).run('data_root', root, new Date().toISOString())
    } finally { state.close() }
    return root
  }
  function listSubjects() {
    const conn = db()
    try {
      conn.exec(`CREATE TABLE IF NOT EXISTS subjects (id TEXT PRIMARY KEY, display_name TEXT NOT NULL, is_demo INTEGER NOT NULL CHECK(is_demo IN (0,1)), created_at TEXT NOT NULL)`)
      conn.prepare('INSERT OR IGNORE INTO subjects(id,display_name,is_demo,created_at) VALUES(?,?,1,?)').run('hcl-demo-record', '合成示例档案', new Date(0).toISOString())
      return conn.prepare('SELECT id,display_name,is_demo,created_at FROM subjects ORDER BY is_demo DESC,created_at').all()
    } finally { conn.close() }
  }
  function createSubject(displayName = '') {
    const name = String(displayName || '').trim() || '我的档案'
    if (name.length > 80) throw new Error('档案名称不能超过 80 个字符')
    const conn = db()
    try {
      conn.exec(`CREATE TABLE IF NOT EXISTS subjects (id TEXT PRIMARY KEY, display_name TEXT NOT NULL, is_demo INTEGER NOT NULL CHECK(is_demo IN (0,1)), created_at TEXT NOT NULL)`)
      const row = { id: randomUUID(), display_name: name, is_demo: 0, created_at: new Date().toISOString() }
      conn.prepare('INSERT INTO subjects(id,display_name,is_demo,created_at) VALUES(?,?,0,?)').run(row.id, row.display_name, row.created_at)
      return row
    } finally { conn.close() }
  }
  function listRecords(subjectId) {
    if (!subjectId) throw new Error('subject_id is required')
    const conn = db()
    try { return conn.prepare('SELECT * FROM records WHERE subject_id=? ORDER BY occurred_at DESC,created_at DESC').all(subjectId) }
    finally { conn.close() }
  }
  function setRecordReview(id, state) {
    if (!['unreviewed','confirmed','conflict'].includes(state)) throw new Error('invalid_review_state')
    const conn = db()
    try {
      const row = conn.prepare('SELECT subject_id FROM records WHERE id=?').get(id)
      if (!row) throw new Error('record_not_found')
      const subject = conn.prepare('SELECT is_demo FROM subjects WHERE id=?').get(row.subject_id)
      if (!subject || subject.is_demo) throw new Error('demo_subject_read_only')
      conn.prepare('UPDATE records SET review_state=? WHERE id=?').run(state,id)
      return conn.prepare('SELECT * FROM records WHERE id=?').get(id)
    } finally { conn.close() }
  }
  function createRecord(input = {}) {
    const allowedKinds = new Set(['symptom','lab','diagnosis','treatment','visit','question','note','document'])
    const subjectId = String(input.subject_id || '')
    const kind = String(input.kind || '')
    const title = String(input.title || '').trim()
    const content = String(input.content || '')
    if (!subjectId || !allowedKinds.has(kind) || !title) throw new Error('subject_id、有效 kind 与 title 为必填字段')
    if (title.length > 160 || content.length > 20000) throw new Error('记录字段超过长度限制')
    const conn = db()
    try {
      const subject = conn.prepare('SELECT id,is_demo FROM subjects WHERE id=?').get(subjectId)
      if (!subject) throw new Error('subject_not_found')
      if (subject.is_demo) throw new Error('demo_subject_read_only')
      const row = { id: randomUUID(), subject_id: subjectId, kind, occurred_at: input.occurred_at || null, title, content, source_ref: String(input.source_ref || ''), review_state: 'unreviewed', created_at: new Date().toISOString() }
      conn.prepare('INSERT INTO records(id,subject_id,kind,occurred_at,title,content,source_ref,review_state,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(row.id,row.subject_id,row.kind,row.occurred_at,row.title,row.content,row.source_ref,row.review_state,row.created_at)
      return row
    } finally { conn.close() }
  }
  function listTrials(filters = {}) {
    const conn = db()
    try {
      const where = []
      const values = []
      for (const [key, column] of [['keyword', "(title || ' ' || conditions || ' ' || criteria)"], ['status', 'status'], ['phase', 'phase'], ['region', 'locations']]) {
        const value = String(filters[key] || '').trim()
        if (!value) continue
        where.push(key === 'keyword' || key === 'region' ? `${column} LIKE ?` : `${column} = ?`)
        values.push(key === 'keyword' || key === 'region' ? `%${value}%` : value)
      }
      const rows = conn.prepare(`SELECT id,source_id,title,status,phase,conditions,locations,criteria,snapshot_id FROM trials ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY title`).all(...values)
      const total = Number(conn.prepare('SELECT COUNT(*) AS n FROM trials').get().n)
      return { rows, total }
    } finally { conn.close() }
  }
  function listSavedTrials(subjectId) {
    if (!subjectId) throw new Error('subject_id is required')
    const conn = db()
    try { return conn.prepare(`SELECT t.*, s.created_at AS saved_at FROM saved_trial s JOIN trials t ON t.id=s.trial_id WHERE s.subject_id=? ORDER BY s.created_at DESC`).all(subjectId) }
    finally { conn.close() }
  }
  function saveTrial(subjectId, trialId) {
    const conn = db()
    try {
      const subject = conn.prepare('SELECT is_demo FROM subjects WHERE id=?').get(subjectId)
      if (!subject) throw new Error('subject_not_found')
      if (subject.is_demo) throw new Error('demo_subject_read_only')
      if (!conn.prepare('SELECT 1 FROM trials WHERE id=?').get(trialId)) throw new Error('trial_not_found')
      conn.prepare('INSERT OR IGNORE INTO saved_trial(subject_id,trial_id,created_at) VALUES(?,?,?)').run(subjectId, trialId, new Date().toISOString())
      return { subject_id: subjectId, trial_id: trialId }
    } finally { conn.close() }
  }
  return { getDataRoot: dataRoot, setDataRoot, listSubjects, createSubject, listRecords, createRecord, setRecordReview, listTrials, listSavedTrials, saveTrial }
}
