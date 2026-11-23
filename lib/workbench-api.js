import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { matchTrials } from './trial-match.js'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const SNAPSHOT = join(ROOT, 'research/hairy-cell-leukemia/2026-11-23-final')
function sourceTerminals() {
  return ['chinadrugtrials','chictr_online','ctv','ictrp'].map(id => {
    try { const row = JSON.parse(readFileSync(join(SNAPSHOT, `${id}.json`), 'utf8')).status; return { sourceId: id, state: row.state, reasonCode: row.reasonCode } }
    catch { return { sourceId: id, state: 'NEEDS_SETUP', reasonCode: 'SNAPSHOT_MISSING' } }
  })
}
const honestyNote = '候选池为本地快照，非全库扫描。4 个检索通道终态均为 DENIED/FAILED，成功查过来源 0 个；当前快照 0 条研究。零条结果不代表没有研究，需以官方登记页为准。'

export function createWorkbenchApi(store) {
  return async function handle({ method, pathname, search = '', body }) {
    if (pathname === '/api/hairy-cell-leukemia/root' && method === 'GET') return { status: 200, body: { dir: store.getDataRoot() } }
    if (pathname === '/api/hairy-cell-leukemia/root' && method === 'POST') {
      const dir = store.setDataRoot(body?.dir)
      return { status: 200, body: { dir } }
    }
    if (pathname === '/api/hairy-cell-leukemia/subjects' && method === 'GET') return { status: 200, body: { subjects: store.listSubjects() } }
    if (pathname === '/api/hairy-cell-leukemia/subjects' && method === 'POST') return { status: 201, body: { subject: store.createSubject(body?.display_name || body?.name || '') } }
    if (pathname === '/api/hairy-cell-leukemia/records' && method === 'GET') return { status: 200, body: { records: store.listRecords(new URLSearchParams(search).get('subject_id')) } }
    if (pathname === '/api/hairy-cell-leukemia/records' && method === 'POST') return { status: 201, body: { record: store.createRecord(body) } }
    if (pathname === '/api/hairy-cell-leukemia/records/review' && method === 'POST') return { status: 200, body: { record: store.setRecordReview(body?.record_id, body?.review_state) } }
    if (pathname === '/api/hairy-cell-leukemia/trials' && method === 'GET') {
      const params = new URLSearchParams(search)
      const result = store.listTrials({ keyword: params.get('keyword'), status: params.get('status'), phase: params.get('phase'), region: params.get('region') })
      return { status: 200, body: { trials: result.rows, total: result.total, returned: result.rows.length, snapshotDate: '2026-11-23', sourceTerminals: sourceTerminals(), honestyNote } }
    }
    if (pathname === '/api/hairy-cell-leukemia/trials/match' && method === 'POST') {
      const result = store.listTrials({ keyword: body?.keyword })
      const subjectRecords = body?.subject_id ? store.listRecords(body.subject_id) : []
      const confirmedFieldCount = subjectRecords.filter(row => row.review_state === 'confirmed').length
      const matches = matchTrials(result.rows, subjectRecords)
      return { status: 200, body: { trials: matches, total: result.total, confirmedFieldCount, snapshotDate: '2026-11-23', sourceTerminals: sourceTerminals(), honestyNote } }
    }
    if (pathname === '/api/hairy-cell-leukemia/saved-trials' && method === 'GET') return { status: 200, body: { trials: store.listSavedTrials(new URLSearchParams(search).get('subject_id')) } }
    if (pathname === '/api/hairy-cell-leukemia/saved-trials' && method === 'POST') return { status: 201, body: { saved: store.saveTrial(body?.subject_id, body?.trial_id) } }
    if (pathname === '/api/hairy-cell-leukemia/mineru/status' && method === 'GET') return { status: 200, body: store.mineruStatus() }
    if (pathname === '/api/hairy-cell-leukemia/mineru/token' && method === 'POST') return { status: 200, body: store.saveMineruToken(body?.token) }
    if (pathname === '/api/hairy-cell-leukemia/mineru/import' && method === 'POST') return { status: 201, body: store.registerMineruImport(body || {}) }
    if (pathname === '/api/hairy-cell-leukemia/mineru/verify' && method === 'POST') return { status: 200, body: { results: store.verifyMineruCandidates(Array.isArray(body?.candidateIds) ? body.candidateIds : []) } }
    if (pathname === '/api/hairy-cell-leukemia/mineru/extract-cloud' && method === 'POST') {
      const status=store.mineruTokenStatus()
      if (!status.configured) return { status:401, body:{ state:'UNAUTHORIZED', reason:'MINERU_TOKEN_NOT_CONFIGURED', untested:true } }
      return { status:501, body:{ state:'NOT_TESTED', reason:'CLOUD_EXTRACTOR_NOT_CONFIGURED', untested:true } }
    }
    if (pathname === '/api/hairy-cell-leukemia/health' && method === 'GET') return { status: 200, body: { ok: true, apiVersion: 'v1', capabilities: ['data-root', 'subjects-sqlite'] } }
    if (['/api/hairy-cell-leukemia/root', '/api/hairy-cell-leukemia/subjects', '/api/hairy-cell-leukemia/records', '/api/hairy-cell-leukemia/records/review', '/api/hairy-cell-leukemia/trials', '/api/hairy-cell-leukemia/trials/match', '/api/hairy-cell-leukemia/saved-trials', '/api/hairy-cell-leukemia/mineru/status', '/api/hairy-cell-leukemia/mineru/token', '/api/hairy-cell-leukemia/mineru/import', '/api/hairy-cell-leukemia/mineru/verify', '/api/hairy-cell-leukemia/mineru/extract-cloud', '/api/hairy-cell-leukemia/health'].includes(pathname)) return { status: 405, body: { error: 'method_not_allowed' } }
    return { status: 404, body: { error: 'not_found' } }
  }
}
