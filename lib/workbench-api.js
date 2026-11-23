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
    if (pathname === '/api/hairy-cell-leukemia/health' && method === 'GET') return { status: 200, body: { ok: true, apiVersion: 'v1', capabilities: ['data-root', 'subjects-sqlite'] } }
    if (['/api/hairy-cell-leukemia/root', '/api/hairy-cell-leukemia/subjects', '/api/hairy-cell-leukemia/records', '/api/hairy-cell-leukemia/health'].includes(pathname)) return { status: 405, body: { error: 'method_not_allowed' } }
    return { status: 404, body: { error: 'not_found' } }
  }
}
