import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, realpathSync, statSync, readFileSync, writeFileSync, chmodSync, existsSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, normalize, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createHash } from 'node:crypto'
import { readZip } from './mineru-zip.js'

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
  for (const version of [1,2]) {
    const applied = db.prepare('SELECT 1 FROM schema_migrations WHERE version=?').get(version)
    if (applied) continue
    const sql = readFileSync(new URL(`../schema/${String(version).padStart(4,'0')}_${version===1?'initial':'mineru'}.sql`, import.meta.url), 'utf8')
    db.exec('BEGIN IMMEDIATE;')
    try {
      db.exec(sql)
      db.prepare('INSERT INTO schema_migrations(version,applied_at) VALUES(?,?)').run(version,new Date().toISOString())
      db.exec('COMMIT;')
    } catch (error) { db.exec('ROLLBACK;'); db.close(); throw error }
  }
  return db
}

export function createWorkbenchStore(configRoot) {
  if (!configRoot) throw new Error('工作台 config.root 未设置')
  const stateFile = join(configRoot, 'workbench-state.sqlite')
  const tokenFile = join(configRoot, 'secrets', 'mineru-token')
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
  function mineruTokenStatus() {
    let value = ''
    let source = 'none'
    if (existsSync(tokenFile)) { value = readFileSync(tokenFile,'utf8').trim(); source = 'file' }
    else if (process.env.MINERU_TOKEN) { value = process.env.MINERU_TOKEN.trim(); source = 'env' }
    return { configured: Boolean(value), masked: value ? `••••${value.slice(-4)}` : '', source, path: tokenFile }
  }
  function getMineruToken() {
    if (existsSync(tokenFile)) { const value=readFileSync(tokenFile,'utf8').trim(); if(value)return value }
    return String(process.env.MINERU_TOKEN||'').trim()
  }
  function saveMineruToken(value) {
    const token = String(value || '').trim()
    if (!token || token.length > 4096) throw new Error('Token 必填且不得超过 4096 字符')
    mkdirSync(dirname(tokenFile), { recursive: true, mode: 0o700 })
    writeFileSync(tokenFile, token, { mode: 0o600 })
    chmodSync(tokenFile,0o600)
    return mineruTokenStatus()
  }
  function registerMineruImport({ subject_id: subjectId, fileName, contentBase64 }) {
    const subject = listSubjects().find(row => row.id === subjectId)
    if (!subject) throw new Error('subject_not_found')
    if (subject.is_demo) throw new Error('demo_subject_read_only')
    const name = String(fileName || '').split(/[\\/]/).pop()
    const ext = name.toLowerCase().split('.').pop()
    if (!['txt','md','csv','pdf','png','jpg','jpeg','webp'].includes(ext)) throw new Error('仅支持 TXT、MD、CSV、PDF 与常见图片文件')
    const encoded=String(contentBase64 || '')
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error('文件内容不是有效的 Base64')
    const bytes = Buffer.from(encoded, 'base64')
    const cloudFile=!['txt','md','csv'].includes(ext)
    const maxBytes=cloudFile?20*1024*1024:10*1024*1024
    if (!bytes.length || bytes.length > maxBytes) throw new Error(`导入文件必须为 1 字节至 ${cloudFile?'20':'10'} MiB`)
    const id = randomUUID()
    const digest = createHash('sha256').update(bytes).digest('hex')
    const root = dataRoot()
    const relativePath = join('imports', id, name.replace(/[^\p{L}\p{N}._-]/gu,'_'))
    const target = join(root,relativePath)
    mkdirSync(dirname(target),{recursive:true,mode:0o700})
    writeFileSync(target,bytes,{mode:0o600})
    const conn = db()
    try {
      const mime=ext==='csv'?'text/csv':ext==='md'?'text/markdown':ext==='pdf'?'application/pdf':(['png','jpg','jpeg','webp'].includes(ext)?`image/${ext==='jpg'?'jpeg':ext}`:'text/plain')
      conn.prepare('INSERT INTO documents(id,subject_id,relative_path,sha256,mime_type,original_name,created_at) VALUES(?,?,?,?,?,?,?)').run(id,subjectId,relativePath,digest,mime,name,new Date().toISOString())
      conn.prepare('INSERT INTO import_batches(id,subject_id,document_id,status,candidate_count,created_at) VALUES(?,?,?,?,0,?)').run(id,subjectId,id,'pending',new Date().toISOString())
      const text = cloudFile ? '' : bytes.toString('utf8')
      const lines = text.split(/\r?\n/).filter(line => line.trim())
      let candidates = []
      if (ext === 'csv' && lines.length > 1) {
        const split = line => line.split(',').map(x => x.trim().replace(/^"|"$/g,''))
        const headers = split(lines[0]).map(x=>x.toLowerCase())
        const index = key => headers.indexOf(key.toLowerCase())
        if (['metriccode','valueraw','unitraw','occurredat'].every(key=>index(key)>=0)) {
          candidates = lines.slice(1).map(line=>split(line)).filter(cols=>cols[index('metriccode')] && cols[index('valueraw')] && cols[index('occurredat')]).map((cols,row)=>({field:'lab_result',value:{metricCode:cols[index('metriccode')],metricTitle:index('metrictitle')>=0?cols[index('metrictitle')]:cols[index('metriccode')],valueRaw:cols[index('valueraw')],unitRaw:cols[index('unitraw')]||'',occurredAt:cols[index('occurredat')],sourceLocator:`row:${row+2}`,confidence:0.5,channel:'local-csv'},excerpt:lines[row+1]}))
        }
      }
      if (!cloudFile && !candidates.length) candidates = lines.map((line,row)=>({field:'unstructured_text',value:{text:line,metricCode:null,valueRaw:null,unitRaw:'',occurredAt:null,sourceLocator:`line:${row+1}`,confidence:0.2,channel:'local-text'},excerpt:line}))
      const insert = conn.prepare("INSERT INTO import_candidates(id,subject_id,document_id,field,candidate_value,source_excerpt,in_use,state,created_at) VALUES(?,?,?,?,?,?,0,'candidate',?)")
      candidates.forEach(candidate=>insert.run(randomUUID(),subjectId,id,candidate.field,JSON.stringify(candidate.value),candidate.excerpt,new Date().toISOString()))
      conn.prepare('UPDATE import_batches SET status=?,candidate_count=? WHERE id=?').run(cloudFile?'pending':'extracted',candidates.length,id)
      const rows=conn.prepare('SELECT id,field,candidate_value,source_excerpt,in_use,state FROM import_candidates WHERE document_id=? ORDER BY created_at').all(id)
      return { batchId:id, documentId:id, status:cloudFile?'pending':'extracted', channel:cloudFile?'mineru-cloud':'local-text', candidateCount:rows.length, candidates:rows }
    } finally { conn.close() }
  }
  function verifyMineruCandidates(ids = []) {
    const conn=db(); const results=[]
    try {
      for (const id of ids) {
        const row=conn.prepare('SELECT * FROM import_candidates WHERE id=?').get(id)
        if (!row) throw new Error(`candidate_not_found:${id}`)
        const value=JSON.parse(row.candidate_value)
        if (!value.metricCode || !value.valueRaw || !value.occurredAt) throw new Error(`candidate_unstructured:${id}`)
        const duplicate=conn.prepare('SELECT * FROM lab_results WHERE subject_id=? AND metric_code=? AND occurred_at=? AND value_raw=?').get(row.subject_id,value.metricCode,value.occurredAt,value.valueRaw)
        if (duplicate) {
          conn.prepare("INSERT OR IGNORE INTO import_conflicts(id,subject_id,candidate_id,existing_result_id,reason,created_at) VALUES(?,?,?,?,?,?)").run(randomUUID(),row.subject_id,id,duplicate.id,'同档案、指标、日期和值重复',new Date().toISOString())
          conn.prepare("UPDATE import_candidates SET state='conflict',in_use=0 WHERE id=?").run(id)
          results.push({candidateId:id,state:'conflict',existingResultId:duplicate.id}); continue
        }
        conn.prepare('INSERT OR IGNORE INTO metric_defs(metric_code,title) VALUES(?,?)').run(value.metricCode,value.metricTitle||value.metricCode)
        const metric=conn.prepare('SELECT title FROM metric_defs WHERE metric_code=?').get(value.metricCode)
        const resultId=randomUUID()
        conn.prepare('INSERT INTO lab_results(id,subject_id,candidate_id,metric_code,value_raw,unit_raw,occurred_at,source_ref,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(resultId,row.subject_id,id,value.metricCode,value.valueRaw,value.unitRaw||'',value.occurredAt,`${row.document_id}:${value.sourceLocator}`,new Date().toISOString())
        conn.prepare("UPDATE import_candidates SET state='confirmed',in_use=1 WHERE id=?").run(id)
        results.push({candidateId:id,state:'confirmed',resultId,metricTitle:metric.title})
      }
      return results
    } finally { conn.close() }
  }
  function mineruStatus() {
    const conn=db()
    try { return { token:mineruTokenStatus(), batches:conn.prepare('SELECT id,subject_id,status,candidate_count,created_at FROM import_batches ORDER BY created_at DESC LIMIT 50').all(), candidates:conn.prepare('SELECT state,COUNT(*) AS count FROM import_candidates GROUP BY state').all(), cloudState:mineruTokenStatus().configured?'NOT_TESTED':'NOT_TESTED_NO_TOKEN' } }
    finally { conn.close() }
  }
  function getMineruImport(documentId) {
    const conn=db()
    try {
      const row=conn.prepare('SELECT d.*,b.status AS batch_status,b.id AS batch_id FROM documents d JOIN import_batches b ON b.document_id=d.id WHERE d.id=?').get(documentId)
      if (!row) throw new Error('import_not_found')
      return {...row,absolutePath:join(dataRoot(),row.relative_path)}
    } finally { conn.close() }
  }
  function finishMineruCloud(documentId, markdown) {
    const row=getMineruImport(documentId); const conn=db()
    try {
      writeFileSync(`${row.absolutePath}.full.md`,String(markdown),{mode:0o600})
      const lines=String(markdown).split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
      const insert=conn.prepare("INSERT INTO import_candidates(id,subject_id,document_id,field,candidate_value,source_excerpt,in_use,state,created_at) VALUES(?,?,?,'unstructured_text',?,?,0,'candidate',?)")
      lines.forEach((line,index)=>insert.run(randomUUID(),row.subject_id,documentId,JSON.stringify({text:line,metricCode:null,valueRaw:null,unitRaw:'',occurredAt:null,sourceLocator:`full.md:${index+1}`,confidence:0.2,channel:'mineru-cloud'}),line,new Date().toISOString()))
      conn.prepare("UPDATE import_batches SET status='extracted',candidate_count=? WHERE document_id=?").run(lines.length,documentId)
      return {batchId:row.batch_id,documentId,status:'extracted',candidateCount:lines.length,candidates:conn.prepare('SELECT id,field,candidate_value,source_excerpt,in_use,state FROM import_candidates WHERE document_id=?').all(documentId)}
    } finally { conn.close() }
  }
  function decodeMineruZip(buffer) { const zip=readZip(buffer); return zip.text('full.md') }
  return { getDataRoot: dataRoot, setDataRoot, listSubjects, createSubject, setRecordReview, listRecords, createRecord, listTrials, listSavedTrials, saveTrial, mineruTokenStatus, getMineruToken, saveMineruToken, registerMineruImport, verifyMineruCandidates, mineruStatus, getMineruImport, finishMineruCloud, decodeMineruZip }
}
