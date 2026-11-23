import Schema from '@deepseek-ai/schemastery'
import { readFileSync } from 'node:fs'
import { createWorkbenchStore } from '../lib/workbench-store.js'
import { createWorkbenchApi } from '../lib/workbench-api.js'

export const name = 'hairy-cell-leukemia-main'
export const inject = ['webServer', 'connection']
export const Config = Schema.object({ root: Schema.string() })
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
export const UI_ENTRY = '/api/hairy-cell-leukemia/ui/'
const UI_FILES = ['index.html','app.js','data-ui.js','demo-data.js','style.css','primer-data.js','primer.js','primer.css','page-view-init.js','page-view.js','page-view.css','tokens.css','buttons-pill-system.css']
const routes = [
  '/api/hairy-cell-leukemia/health',
  '/api/hairy-cell-leukemia/root',
  '/api/hairy-cell-leukemia/subjects',
  '/api/hairy-cell-leukemia/records',
  '/api/hairy-cell-leukemia/records/review',
  '/api/hairy-cell-leukemia/trials',
  '/api/hairy-cell-leukemia/trials/match',
  '/api/hairy-cell-leukemia/saved-trials',
  '/api/hairy-cell-leukemia/mineru/status',
  '/api/hairy-cell-leukemia/mineru/token',
  '/api/hairy-cell-leukemia/mineru/import',
  '/api/hairy-cell-leukemia/mineru/verify',
  '/api/hairy-cell-leukemia/mineru/extract-cloud',
]

async function readJsonBody(req, limit = 32 * 1024 * 1024) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) { const error = new Error('request body exceeds 32 MB'); error.status = 413; throw error }
    chunks.push(chunk)
  }
  if (!size) return {}
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { const error = new Error('invalid JSON body'); error.status = 400; throw error }
}

export function apply(ctx, config = {}) {
  if (!ctx.webServer?.register) throw new Error('Desktop webServer.register is unavailable')
  if (!config.root) throw new Error('hairy-cell-leukemia config.root is required')
  const api = createWorkbenchApi(createWorkbenchStore(config.root))
  const handler = async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    if (typeof ctx.connection?.requestRejection !== 'function') return send(503, { error: 'connection_auth_unavailable' })
    const rejection = ctx.connection.requestRejection(req)
    if (rejection !== undefined) return send(rejection, { error: 'authentication_required' })
    try {
      const method = req.method || 'GET'
      const pathname = new URL(req.url || '/', 'http://localhost').pathname
      const search = new URL(req.url || '/', 'http://localhost').search.slice(1)
      const body = method === 'POST' ? await readJsonBody(req) : {}
      const result = await api({ method, pathname, search, body })
      return send(result.status, result.body)
    } catch (error) {
      const status = error.status || 400
      return send(status, { error: status === 413 ? 'body_too_large' : status === 400 ? 'invalid_request' : 'internal_error', message: error.message })
    }
  }
  ctx.effect(() => {
    const disposers = routes.map(path => ctx.webServer.register({ kind: 'exact', path, handler }))
    for (const file of UI_FILES) {
      const path = file === 'index.html' ? UI_ENTRY : `${UI_ENTRY}${file}`
      const mime = file.endsWith('.css') ? 'text/css; charset=utf-8' : file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8'
      disposers.push(ctx.webServer.register({ kind: 'exact', path, handler(req, res) {
        if (typeof ctx.connection?.requestRejection !== 'function') { res.writeHead(503).end('connection authentication unavailable'); return }
        const rejection = ctx.connection.requestRejection(req)
        if (rejection !== undefined) { res.writeHead(rejection).end('authentication required'); return }
        if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return }
        try {
          const content = readFileSync(new URL(`../public/${file}`, import.meta.url))
          res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
          res.end(req.method === 'HEAD' ? undefined : content)
        } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('UI asset unavailable') }
      } }))
    }
    return () => disposers.forEach(dispose => dispose?.())
  }, 'hairy-cell-leukemia API and UI')
}
