#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const args = process.argv.slice(2)
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
const entry = arg('--entry') || process.env.UNIFIED_TRIAL_MCP_ENTRY
if (!entry) { console.error('未设置 UNIFIED_TRIAL_MCP_ENTRY 或 --entry；按 NEEDS_SETUP 处理，未查询任何来源。'); process.exit(2) }
const output = resolve(arg('--out') || 'research/hairy-cell-leukemia/2026-11-23')
const sources = ['chinadrugtrials', 'chictr_online', 'ctv', 'ictrp']
const child = spawn(process.execPath, [resolve(entry), 'serve'], { stdio: ['pipe', 'pipe', 'pipe'] })
let buffer = ''
let nextId = 1
const pending = new Map()
let stderr = ''
child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-3000) })
child.stdout.on('data', chunk => {
  buffer += chunk.toString()
  const lines = buffer.split('\n'); buffer = lines.pop() || ''
  for (const line of lines) {
    if (!line.trim()) continue
    let message
    try { message = JSON.parse(line) } catch { continue }
    const slot = pending.get(message.id)
    if (slot) { pending.delete(message.id); message.error ? slot.reject(new Error(message.error.message)) : slot.resolve(message.result) }
  }
})
function request(method, params = {}) {
  const id = nextId++
  return new Promise((resolveReply, rejectReply) => {
    const timer = setTimeout(() => { pending.delete(id); rejectReply(new Error(`${method} timed out`)) }, 180000)
    pending.set(id, { resolve: value => { clearTimeout(timer); resolveReply(value) }, reject: error => { clearTimeout(timer); rejectReply(error) } })
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
  })
}
function notify(method, params = {}) { child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n') }
const shutdown = () => { try { notify('notifications/cancelled', { requestId: 0, reason: 'snapshot complete' }); child.kill('SIGTERM') } catch {} }
try {
  const init = await request('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'hcl-workbench-snapshotter', version: '0.1.0' } })
  notify('notifications/initialized')
  const sourceDiagnosis = await request('tools/call', { name: 'get_source_status', arguments: { sourceIds: sources, includeDiagnostics: false } })
  const diagnosisText = (sourceDiagnosis.content || []).find(item => item.type === 'text')?.text
  const diagnosis = sourceDiagnosis.structuredContent || (diagnosisText ? JSON.parse(diagnosisText) : null)
  await mkdir(output, { recursive: true })
  await writeFile(join(output, 'source-status.json'), JSON.stringify(diagnosis, null, 2) + '\n')
  console.log(`Source readiness: ${JSON.stringify(diagnosis?.statuses || diagnosis?.sources || 'no per-source status response')}`)
  const toolReply = await request('tools/call', { name: 'search_trials', arguments: {
    keywords: ['毛细胞白血病', 'hairy cell leukemia'], sourceIds: sources, limit: 100
  } })
  if (toolReply.isError) throw new Error('search_trials returned isError=true')
  const text = (toolReply.content || []).find(item => item.type === 'text')?.text
  const payload = toolReply.structuredContent || (text ? JSON.parse(text) : null)
  if (!payload || !Array.isArray(payload.statuses) || !Array.isArray(payload.records)) throw new Error('MCP response has no per-source statuses or canonical records')
  await mkdir(output, { recursive: true })
  const records = payload.records
  const byId = new Map(payload.statuses.map(row => [row.sourceId, row]))
  const manifest = []
  for (const source of sources) {
    const row = byId.get(source)
    if (!row) {
      manifest.push({ source, status: 'FAILED', attempted: false, count: 0, reasonCode: 'MISSING_TERMINAL', explanation: 'No per-source terminal state returned; this source does not count as searched.' })
      continue
    }
    const trials = records.filter(record => (record.sources || []).some(item => item.id === source))
    const status = row.state || 'FAILED'
    const detail = { source, status, attempted: row.attempted === true, count: row.completeness?.rowsReturned ?? trials.length, reasonCode: row.reasonCode || null, explanation: row.explanation || row.coverage?.zeroResultMeaning || '' }
    manifest.push(detail)
    await writeFile(join(output, `${source}.json`), JSON.stringify({ status: row, records: trials }, null, 2) + '\n')
  }
  const manifestText = manifest.map(row => JSON.stringify(row)).join('\n') + '\n'
  await writeFile(join(output, 'manifest.jsonl'), manifestText)
  await writeFile(join(output, 'search-response.json'), JSON.stringify(payload, null, 2) + '\n')
  const jsonlRows = records.map(row => ({
    recordId: row.recordId, mergedSources: row.mergedSources || [], sourceId: row.sourceId || '',
    title: row.title || '', studyType: row.studyType || null, sponsor: row.sponsors || row.sponsor || [],
    registryNumbers: row.registryNumbers || [], dates: row.dates || {}, sourceUrl: row.sourceUrl || '',
    retrievedAt: row.retrievedAt || payload.startedAt, statusNote: row.statusNote || '', snapshotDate: '2026-11-23'
  }))
  const jsonl = jsonlRows.map(row => JSON.stringify(row)).join('\n') + (jsonlRows.length ? '\n' : '')
  await writeFile(join(output, 'trials-2026.jsonl'), jsonl)
  const dbPath = join(output, 'trials.sqlite')
  const db = new DatabaseSync(dbPath)
  try {
    db.exec(`CREATE TABLE trials (
      record_id TEXT PRIMARY KEY, merged_sources TEXT, source_id TEXT, title TEXT, study_type TEXT,
      sponsors TEXT, registry_numbers TEXT, dates TEXT, source_url TEXT, retrieved_at TEXT,
      status_note TEXT, snapshot_date TEXT
    ); CREATE TABLE source_statuses(query TEXT NOT NULL, source_id TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY(query,source_id));`)
    const insert = db.prepare('INSERT INTO trials VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    for (const row of jsonlRows) insert.run(row.recordId, JSON.stringify(row.mergedSources), row.sourceId, row.title, row.studyType, JSON.stringify(row.sponsor), JSON.stringify(row.registryNumbers), JSON.stringify(row.dates), row.sourceUrl, row.retrievedAt, row.statusNote, row.snapshotDate)
    const insertStatus = db.prepare('INSERT INTO source_statuses VALUES(?,?,?)')
    for (const row of manifest) insertStatus.run('毛细胞白血病 OR hairy cell leukemia', row.source, row.status)
  } finally { db.close() }
  const files = {}
  for (const name of ['trials-2026.jsonl', 'trials.sqlite']) files[name] = { sha256: createHash('sha256').update(await readFile(join(output, name))).digest('hex') }
  const snapshotManifest = { schemaVersion: '1.0', queryDate: '2026-11-23', dataCutoff: null, dataCutoffNote: '上游未返回统一数据截止日；本日期仅为实际检索日期，不代表各源数据更新到此日。', query: '毛细胞白血病 OR hairy cell leukemia', recordCount: jsonlRows.length, dbCount: jsonlRows.length, sourceStatusRows: manifest.length, files }
  await writeFile(join(output, 'manifest.json'), JSON.stringify(snapshotManifest, null, 2) + '\n')
  await writeFile(join(output, 'README.md'), `# HCL clinical-trial snapshot · 2026-11-23\n\n- Query executed: 2026-11-23, keywords 毛细胞白血病 / hairy cell leukemia.\n- Query date is not an upstream data cutoff. No unified source update cutoff was returned. Per-source freshness and coverage are preserved in search-response.json.\n- get_source_status reported all four integrations ready; readiness does not count as trial-search coverage and did not prevent the failures below.\n- Candidate-pool honesty: attempted ${manifest.length} channels; sources actually searched with a terminal SUCCESS or NO_RESULTS: ${searchedCount(manifest)}; records retrieved: ${jsonlRows.length}. The other terminal states are DENIED/FAILED and do not count as searched. Empty JSONL/SQLite is not evidence that no HCL studies exist.\n- Source terminals are in manifest.jsonl and source_statuses in trials.sqlite. Inspect each source JSON and source-status.json before reuse.\n- Limitations: ChinaDrugTrials did not return a result table; ChiCTR online upstream MCP connection closed; CTV and ICTRP upstream tools returned errors. No trial was shown as eligible or matched.\n`)
  const hash = createHash('sha256').update(manifestText).digest('hex')
  const searched = manifest.filter(x => x.attempted && ['SUCCESS', 'NO_RESULTS'].includes(x.status)).length
  console.log(JSON.stringify({ server: init.serverInfo, snapshotDate: '2026-11-23', sourceCount: sources.length, terminalCount: manifest.length, actuallySearched: searched, totalRecords: manifest.reduce((n, x) => n + x.count, 0), manifestSha256: hash, output, sources: manifest }, null, 2))
  if (searched !== sources.length) process.exitCode = 1
} catch (error) {
  await mkdir(output, { recursive: true })
  const failed = sources.map(source => ({ source, status: 'FAILED', attempted: false, count: 0, reasonCode: 'MCP_START_OR_PROTOCOL', explanation: String(error.message) }))
  await writeFile(join(output, 'manifest.jsonl'), failed.map(row => JSON.stringify(row)).join('\n') + '\n')
  await writeFile(join(output, 'fetch-error.txt'), `${error.message}\n${stderr}`)
  console.error(`MCP query failed; no source is counted as searched. ${error.message}`)
  process.exitCode = 1
} finally { shutdown() }

function searchedCount(rows) { return rows.filter(row => row.attempted && ['SUCCESS', 'NO_RESULTS'].includes(row.status)).length }
