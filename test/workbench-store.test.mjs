import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createWorkbenchStore, validateDataRoot } from '../lib/workbench-store.js'
import { createWorkbenchApi } from '../lib/workbench-api.js'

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
