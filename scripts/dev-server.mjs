#!/usr/bin/env node
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { createWorkbenchStore } from '../lib/workbench-store.js'
import { createWorkbenchApi } from '../lib/workbench-api.js'

const configRoot = process.env.HCL_CONFIG_ROOT || join(homedir(), '.dsh', 'hairy-cell-leukemia-workbench')
const port = Number(process.env.PORT || 8129)
const api = createWorkbenchApi(createWorkbenchStore(configRoot))
const UI_ENTRY = '/api/hairy-cell-leukemia/ui/'
const UI_FILES = new Set(['index.html','app.js','data-ui.js','demo-data.js','style.css','primer-data.js','primer.js','primer.css','page-view-init.js','page-view.js','page-view.css','tokens.css','buttons-pill-system.css'])

async function readJsonBody(req, maxBytes = 32 * 1024 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) throw Object.assign(new Error('request body exceeds 32 MB'), { status: 413 })
    chunks.push(chunk)
  }
  if (!size) return {}
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw Object.assign(new Error('invalid JSON body'), { status: 400 }) }
}

const server = createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url || '/', 'http://localhost')
    if (requestUrl.pathname.startsWith(UI_ENTRY)) {
      const relative = requestUrl.pathname.slice(UI_ENTRY.length)
      const name = relative || 'index.html'
      if (!UI_FILES.has(name)) { res.writeHead(404).end(); return }
      const body = await readFile(new URL(`../public/${name}`, import.meta.url))
      const type = name.endsWith('.css') ? 'text/css; charset=utf-8' : name.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8'
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
      res.end(req.method === 'HEAD' ? undefined : body)
      return
    }
    const body = req.method === 'POST' ? await readJsonBody(req) : {}
    const result = await api({ method: req.method || 'GET', pathname: requestUrl.pathname, search: requestUrl.search.slice(1), body })
    res.writeHead(result.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(result.body))
  } catch (error) {
    const status = error.status || 400
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify({ error: status === 413 ? 'body_too_large' : 'invalid_request', message: error.message }))
  }
})
server.listen(port, '127.0.0.1', () => process.stdout.write(`HCL development API listening on http://127.0.0.1:${port}\n`))
