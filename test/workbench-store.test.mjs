import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
