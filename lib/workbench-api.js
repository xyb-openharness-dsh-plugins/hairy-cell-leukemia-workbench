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

async function mineruCloudExtract(store, documentId, options = {}) {
  const fetcher=options.fetchImpl || fetch
  const pollIntervalMs=options.pollIntervalMs ?? 3000
  const maxWaitMs=options.maxWaitMs ?? 10*60*1000
  const endpoint=(options.apiBase || process.env.MINERU_API_URL || 'https://mineru.net/api/v4').replace(/\/$/,'')
  if (!endpoint.startsWith('https://')) return {status:400,body:{state:'FAILED',reason:'MINERU_API_URL_MUST_USE_HTTPS'}}
  const request=async(...args)=>{try{return await fetcher(...args)}catch(error){throw Object.assign(new Error(`MinerU network request failed: ${error.message}`),{status:error.name==='TimeoutError'?504:502})}}
  const tokenState=store.mineruTokenStatus()
  if (!tokenState.configured) return { status:401, body:{ state:'UNAUTHORIZED',reason:'MINERU_TOKEN_NOT_CONFIGURED',untested:true } }
  const file=store.getMineruImport(documentId)
  if (!['pdf','png','jpg','jpeg','webp'].includes(file.original_name.toLowerCase().split('.').pop())) return { status:400,body:{state:'UNSUPPORTED_TYPE',reason:'CLOUD_PDF_OR_IMAGE_REQUIRED'} }
  const token=store.getMineruToken()
  const headers={authorization:`Bearer ${token}`,'content-type':'application/json'}
  const post=await request(`${endpoint}/file-urls/batch`,{method:'POST',headers,body:JSON.stringify({files:[{name:file.original_name,data_id:file.id}],model_version:'vlm'}) ,signal:AbortSignal.timeout(30000)})
  const postData=await post.json().catch(()=>null)
  if (post.status===401 || ['A0202','A0211'].includes(postData?.code)) return {status:401,body:{state:'UNAUTHORIZED',reason:'MINERU_TOKEN_REJECTED',providerCode:postData?.code||post.status}}
  if (!post.ok || postData?.code!==0) return {status:502,body:{state:'FAILED',reason:'UPLOAD_URL_REQUEST_FAILED',providerCode:postData?.code||post.status}}
  const uploadUrl=postData?.data?.file_urls?.[0]
  const batchId=postData?.data?.batch_id
  if (!uploadUrl || !batchId || new URL(uploadUrl).protocol!=='https:') return {status:502,body:{state:'FAILED',reason:'UPLOAD_URL_RESPONSE_INVALID'}}
  const raw=readFileSync(file.absolutePath)
  const uploaded=await request(uploadUrl,{method:'PUT',body:raw,signal:AbortSignal.timeout(120000)})
  if (!uploaded.ok) return {status:502,body:{state:'FAILED',reason:'SIGNED_UPLOAD_FAILED',uploadStatus:uploaded.status}}
  const started=Date.now(); let result=null
  while (Date.now()-started < maxWaitMs) {
    if (pollIntervalMs) await new Promise(resolve=>setTimeout(resolve,pollIntervalMs))
    const response=await request(`${endpoint}/extract-results/batch/${encodeURIComponent(batchId)}`,{headers:{authorization:`Bearer ${token}`},signal:AbortSignal.timeout(30000)})
    result=await response.json().catch(()=>null)
    if (!response.ok || result?.code!==0) return {status:502,body:{state:'FAILED',reason:'RESULT_POLL_FAILED',providerCode:result?.code||response.status}}
    const extracts=result?.data?.extract_result
    const files=Array.isArray(extracts)?extracts:extracts?[extracts]:[]
    const matched=files.find(row=>row.file_name===file.original_name) || files[0]
    if (matched?.state==='failed') return {status:502,body:{state:'FAILED',reason:'MINERU_EXTRACTION_FAILED',providerCode:matched.err_code||null,detail:String(matched.err_msg||'').slice(0,300)}}
    if (matched?.state==='done' && matched.full_zip_url) {
      const resultUrl=new URL(matched.full_zip_url)
      if (resultUrl.protocol!=='https:' || !/(?:mineru|openxlab)\./i.test(resultUrl.hostname)) return {status:502,body:{state:'FAILED',reason:'RESULT_URL_REJECTED'}}
      const download=await request(resultUrl,{signal:AbortSignal.timeout(120000)})
      if (!download.ok) return {status:502,body:{state:'FAILED',reason:'RESULT_DOWNLOAD_FAILED',downloadStatus:download.status}}
      const zipBuffer=Buffer.from(await download.arrayBuffer())
      if (zipBuffer.length>100*1024*1024) return {status:413,body:{state:'FAILED',reason:'RESULT_ARCHIVE_TOO_LARGE'}}
      let markdown
      try { markdown=store.decodeMineruZip(zipBuffer) } catch (error) { return {status:502,body:{state:'FAILED',reason:'RESULT_ARCHIVE_INVALID',detail:error.message}} }
      const imported=store.finishMineruCloud(documentId,markdown)
      return {status:200,body:{...imported,channel:'mineru-cloud',providerBatchId:batchId,markdownBytes:Buffer.byteLength(markdown)}}
    }
  }
  return {status:504,body:{state:'TIMEOUT',reason:'MINERU_POLL_TIMEOUT',batchId}}
}

export function createWorkbenchApi(store, options = {}) {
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
      return mineruCloudExtract(store,body?.documentId,options.mineru || {})
    }
    if (pathname === '/api/hairy-cell-leukemia/health' && method === 'GET') return { status: 200, body: { ok: true, apiVersion: 'v1', capabilities: ['data-root', 'subjects-sqlite'] } }
    if (['/api/hairy-cell-leukemia/root', '/api/hairy-cell-leukemia/subjects', '/api/hairy-cell-leukemia/records', '/api/hairy-cell-leukemia/records/review', '/api/hairy-cell-leukemia/trials', '/api/hairy-cell-leukemia/trials/match', '/api/hairy-cell-leukemia/saved-trials', '/api/hairy-cell-leukemia/mineru/status', '/api/hairy-cell-leukemia/mineru/token', '/api/hairy-cell-leukemia/mineru/import', '/api/hairy-cell-leukemia/mineru/verify', '/api/hairy-cell-leukemia/mineru/extract-cloud', '/api/hairy-cell-leukemia/health'].includes(pathname)) return { status: 405, body: { error: 'method_not_allowed' } }
    return { status: 404, body: { error: 'not_found' } }
  }
}
