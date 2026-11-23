import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, realpathSync, statSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createWorkbenchStore, validateDataRoot } from '../lib/workbench-store.js'
import { createWorkbenchApi } from '../lib/workbench-api.js'

function testZip(name, content) {
  const fileName=Buffer.from(name), data=Buffer.from(content)
  let crc=0xffffffff
  for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  crc=(crc^0xffffffff)>>>0
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(fileName.length,26)
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt32LE(crc,16);central.writeUInt32LE(data.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(fileName.length,28)
  const localBlock=Buffer.concat([local,fileName,data]),centralBlock=Buffer.concat([central,fileName]),eocd=Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50,0);eocd.writeUInt16LE(1,8);eocd.writeUInt16LE(1,10);eocd.writeUInt32LE(centralBlock.length,12);eocd.writeUInt32LE(localBlock.length,16)
  return Buffer.concat([localBlock,centralBlock,eocd])
}

test('subjects persist in SQLite, demo remains read-only seed, and data root is validated', async () => {
  const root = mkdtempSync(join(tmpdir(), 'hcl-store-test-'))
  try {
    const store = createWorkbenchStore(join(root, 'config'))
    const api = createWorkbenchApi(store)
    const result = await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/subjects', body: {} })
    assert.equal(result.status, 201)
    assert.equal(result.body.subject.is_demo, 0)
    assert.equal(result.body.subject.display_name, '我的档案')
    const list = await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/subjects' })
    assert.equal(list.body.subjects.length, 2)
    assert.equal(list.body.subjects.find(row => row.id === 'hcl-demo-record').is_demo, 1)
    for (const kind of ['symptom','lab','diagnosis','treatment','visit','question','note','document']) {
      const saved = await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/records', body: { subject_id: result.body.subject.id, kind, title: `Synthetic ${kind}` } })
      assert.equal(saved.status, 201)
      assert.equal(saved.body.record.subject_id, result.body.subject.id)
    }
    const ownRecords = await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/records', search: `subject_id=${result.body.subject.id}` })
    const demoRecords = await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/records', search: 'subject_id=hcl-demo-record' })
    assert.equal(ownRecords.body.records.length, 8)
    assert.equal(demoRecords.body.records.length, 0)
    await assert.rejects(api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/records', body: { subject_id: 'hcl-demo-record', kind: 'note', title: 'should reject' } }), /demo_subject_read_only/)
    const selected = join(root, 'selected-data')
    mkdirSync(selected)
    assert.equal((await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/root', body: { dir: selected } })).body.dir, realpathSync(selected))
    const reloaded = createWorkbenchStore(join(root, 'config'))
    assert.equal(reloaded.getDataRoot(), realpathSync(selected))
    assert.throws(() => validateDataRoot(tmpdir()), /不能作为资料目录/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('trial endpoints disclose whole-table totals, source terminals, honest zero results, and saved-trial isolation', async () => {
  const root = mkdtempSync(join(tmpdir(), 'hcl-trials-test-'))
  try {
    const api = createWorkbenchApi(createWorkbenchStore(join(root, 'config')))
    await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/subjects' })
    const result = await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/trials', search: 'keyword=HCL' })
    assert.deepEqual([result.body.total, result.body.returned], [0, 0])
    assert.equal(result.body.snapshotDate, '2026-11-23')
    assert.equal(result.body.sourceTerminals.length, 4)
    assert.match(result.body.honestyNote, /零条结果不代表没有研究/)
    const match = await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/trials/match', body: {} })
    assert.deepEqual([match.body.total, match.body.trials.length], [0, 0])
    assert.equal(match.body.sourceTerminals.filter(row => row.state === 'FAILED' || row.state === 'DENIED').length, 4)
    const subject = await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/subjects', body: {} })
    const saved = await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/saved-trials', search: `subject_id=${subject.body.subject.id}` })
    assert.deepEqual(saved.body.trials, [])
    await assert.rejects(api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/saved-trials', body: { subject_id: 'hcl-demo-record', trial_id: 'missing' } }), /demo_subject_read_only/)
    const db = new DatabaseSync(join(createWorkbenchStore(join(root, 'config')).getDataRoot(), 'hairy-cell-leukemia.sqlite'))
    db.prepare('INSERT INTO trial_snapshots(id,disease,source,status,snapshot_date,manifest_count,relevant_count,source_hash,honesty_note) VALUES(?,?,?,?,?,?,?,?,?)').run('test-snapshot','hairy-cell-leukemia','synthetic-test','FAILED','2026-11-23',1,1,'test-hash','test only')
    db.prepare('INSERT INTO trials(id,snapshot_id,source_id,title,status,phase,conditions,locations,criteria) VALUES(?,?,?,?,?,?,?,?,?)').run('synthetic-trial','test-snapshot','test','Synthetic HCL study','Unknown','','HCL','',JSON.stringify([{kind:'diagnosis',expected:'hairy-cell leukemia'},{kind:'treatment',expected:'received therapy'}]))
    db.prepare('INSERT INTO trials(id,snapshot_id,source_id,title,status,phase,conditions,locations,criteria) VALUES(?,?,?,?,?,?,?,?,?)').run('synthetic-short','test-snapshot','test-short','Synthetic short HCL study','Unknown','','HCL','',JSON.stringify([{kind:'diagnosis',expected:'hairy-cell leukemia'}]))
    db.prepare('INSERT INTO trials(id,snapshot_id,source_id,title,status,phase,conditions,locations,criteria) VALUES(?,?,?,?,?,?,?,?,?)').run('synthetic-high','test-snapshot','test-high','Synthetic high HCL study','Unknown','','HCL','',JSON.stringify([{kind:'diagnosis',expected:'hairy-cell leukemia'},{kind:'treatment',expected:'no prior treatment'}]))
    db.prepare('INSERT INTO trials(id,snapshot_id,source_id,title,status,phase,conditions,locations,criteria) VALUES(?,?,?,?,?,?,?,?,?)').run('synthetic-zero','test-snapshot','test-zero','Synthetic zero HCL study','Unknown','','HCL','',JSON.stringify([{kind:'diagnosis',expected:'unrelated value'},{kind:'treatment',expected:'another unrelated value'}]))
    db.close()
    const diagnosis = await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/records', body: { subject_id: subject.body.subject.id, kind: 'diagnosis', title: 'Hairy-cell leukemia confirmed', source_ref: 'synthetic report' } })
    const treatment = await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/records', body: { subject_id: subject.body.subject.id, kind: 'treatment', title: 'No prior treatment', source_ref: 'synthetic report' } })
    await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/records/review', body: { record_id: diagnosis.body.record.id, review_state: 'confirmed' } })
    await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/records/review', body: { record_id: treatment.body.record.id, review_state: 'confirmed' } })
    const matched = await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/trials/match', body: { keyword: 'HCL', subject_id: subject.body.subject.id } })
    assert.equal(matched.body.total, 4)
    const byId = Object.fromEntries(matched.body.trials.map(row => [row.id,row]))
    assert.deepEqual([byId['synthetic-trial'].matched, byId['synthetic-trial'].compared, byId['synthetic-trial'].pct, byId['synthetic-trial'].tier], [1,2,50,'部分对得上'])
    assert.deepEqual([byId['synthetic-short'].pct, byId['synthetic-short'].tier], [null,'资料不足'])
    assert.deepEqual([byId['synthetic-high'].matched, byId['synthetic-high'].pct, byId['synthetic-high'].tier], [2,100,'字段都对得上'])
    assert.deepEqual([byId['synthetic-zero'].matched, byId['synthetic-zero'].pct, byId['synthetic-zero'].tier], [0,0,'当前暂无符合项'])
    assert.deepEqual((await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/saved-trials', search: `subject_id=${subject.body.subject.id}` })).body.trials, [])
    assert.equal((await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/saved-trials', body: { subject_id: subject.body.subject.id, trial_id: 'synthetic-trial' } })).status, 201)
    assert.equal((await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/saved-trials', search: `subject_id=${subject.body.subject.id}` })).body.trials.length, 1)
    await api({ method: 'POST', pathname: '/api/hairy-cell-leukemia/saved-trials', body: { subject_id: subject.body.subject.id, trial_id: 'synthetic-trial' } })
    assert.equal((await api({ method: 'GET', pathname: '/api/hairy-cell-leukemia/saved-trials', search: `subject_id=${subject.body.subject.id}` })).body.trials.length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('MinerU token stays 0600; local CSV candidates require confirmation and duplicates become conflicts', async () => {
  const root=mkdtempSync(join(tmpdir(),'hcl-mineru-test-'))
  const savedToken=process.env.MINERU_TOKEN
  delete process.env.MINERU_TOKEN
  try {
    const store=createWorkbenchStore(join(root,'config'))
    const api=createWorkbenchApi(store)
    const subject=(await api({method:'POST',pathname:'/api/hairy-cell-leukemia/subjects',body:{}})).body.subject
    const cloudImport=await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/import',body:{subject_id:subject.id,fileName:'scan.pdf',contentBase64:'eA=='}})
    assert.equal(cloudImport.body.status,'pending')
    assert.equal((await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/extract-cloud',body:{documentId:cloudImport.body.documentId}})).status,401)
    const token=await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/token',body:{token:'secret-mineru-test'}})
    assert.equal(token.body.masked,'••••test')
    assert.equal(statSync(token.body.path).mode & 0o777,0o600)
    const csv='metricCode,metricTitle,valueRaw,unitRaw,occurredAt\nWBC,White blood cell count,3.2,10^9/L,2026-10-01\n'
    const imported=await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/import',body:{subject_id:subject.id,fileName:'sample.csv',contentBase64:Buffer.from(csv).toString('base64')}})
    assert.equal(imported.status,201)
    assert.equal(imported.body.status,'extracted')
    assert.equal(imported.body.candidateCount,1)
    assert.equal(imported.body.candidates[0].in_use,0)
    const first=await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/verify',body:{candidateIds:[imported.body.candidates[0].id]}})
    assert.equal(first.body.results[0].state,'confirmed')
    const duplicateCsv=csv+'# second import source\n'
    const duplicate=await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/import',body:{subject_id:subject.id,fileName:'duplicate.csv',contentBase64:Buffer.from(duplicateCsv).toString('base64')}})
    const conflict=await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/verify',body:{candidateIds:[duplicate.body.candidates[0].id]}})
    assert.equal(conflict.body.results[0].state,'conflict')
    const db=new DatabaseSync(join(store.getDataRoot(),'hairy-cell-leukemia.sqlite'))
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM lab_results').get().n,1)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM import_conflicts').get().n,1)
    assert.equal(db.prepare('SELECT in_use FROM import_candidates WHERE id=?').get(duplicate.body.candidates[0].id).in_use,0)
    db.close()
    const status=await api({method:'GET',pathname:'/api/hairy-cell-leukemia/mineru/status'})
    assert.equal(status.body.batches.length,3)
    assert.equal(status.body.token.masked,'••••test')
  } finally { if(savedToken===undefined) delete process.env.MINERU_TOKEN; else process.env.MINERU_TOKEN=savedToken; rmSync(root,{recursive:true,force:true}) }
})

test('MinerU cloud workflow follows the real v4 request contract (mock transport only; no upstream claim)', async () => {
  const root=mkdtempSync(join(tmpdir(),'hcl-mineru-cloud-contract-'))
  try {
    const store=createWorkbenchStore(join(root,'config')), subject=store.createSubject('synthetic cloud test')
    store.saveMineruToken('contract-only-secret')
    const imported=store.registerMineruImport({subject_id:subject.id,fileName:'scan.pdf',contentBase64:Buffer.from('%PDF-contract-fixture').toString('base64')})
    const zip=testZip('full.md','# synthetic extraction\nline two\n')
    const calls=[]
    const fetchImpl=async(url,options={})=>{
      calls.push({url:String(url),method:options.method||'GET',headers:options.headers||{}})
      if(String(url).endsWith('/file-urls/batch')) {
        const body=JSON.parse(options.body)
        assert.equal(body.model_version,'vlm');assert.equal(body.files[0].name,'scan.pdf')
        return {ok:true,status:200,json:async()=>({code:0,data:{batch_id:'mock-batch',file_urls:['https://signed.test/upload']}})}
      }
      if(String(url)==='https://signed.test/upload') { assert.equal(options.method,'PUT');assert.equal(Buffer.from(options.body).toString(),'%PDF-contract-fixture');return {ok:true,status:200} }
      if(String(url).endsWith('/extract-results/batch/mock-batch')) return {ok:true,status:200,json:async()=>({code:0,data:{extract_result:[{file_name:'scan.pdf',state:'done',full_zip_url:'https://cdn-mineru.openxlab.org.cn/result.zip'}]}})}
      if(String(url)==='https://cdn-mineru.openxlab.org.cn/result.zip') return {ok:true,status:200,arrayBuffer:async()=>zip.buffer.slice(zip.byteOffset,zip.byteOffset+zip.byteLength)}
      throw new Error(`unexpected endpoint ${url}`)
    }
    const api=createWorkbenchApi(store,{mineru:{fetchImpl,apiBase:'https://mineru.test/api/v4',pollIntervalMs:0,maxWaitMs:1000}})
    const response=await api({method:'POST',pathname:'/api/hairy-cell-leukemia/mineru/extract-cloud',body:{documentId:imported.documentId}})
    assert.equal(response.status,200)
    assert.equal(response.body.channel,'mineru-cloud')
    assert.equal(response.body.candidateCount,2)
    assert.equal(response.body.candidates.every(row=>row.in_use===0),true)
    assert.deepEqual(calls.map(row=>row.method),['POST','PUT','GET','GET'])
    assert.equal(calls[0].headers.authorization,'Bearer contract-only-secret')
    assert.equal(calls[1].headers.authorization,undefined)
    const md=`${store.getMineruImport(imported.documentId).absolutePath}.full.md`
    assert.equal(existsSync(md),true)
    assert.equal(statSync(md).mode&0o777,0o600)
    assert.equal(readFileSync(md,'utf8'),'# synthetic extraction\nline two\n')
  } finally {rmSync(root,{recursive:true,force:true})}
})
