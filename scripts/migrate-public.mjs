#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const SRC = join(ROOT, 'prototypes/v0.2')
const OUT = join(ROOT, 'public')
const VERSION = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim()
const CHECK = process.argv.includes('--check')
export const FILES = ['index.html','app.js','data-ui.js','demo-data.js','style.css','primer-data.js','primer.js','primer.css','page-view-init.js','page-view.js','page-view.css','tokens.css','buttons-pill-system.css','trial-match.js']

export function assertHtmlIntegrity(text, label = 'index.html') {
  const issues = []
  if (/(?:href|src)\s*=\s*"[^"]*>/.test(text)) issues.push('attribute quote is missing')
  if (/<[a-z][^>]*<[a-z]/i.test(text)) issues.push('unclosed < inside tag')
  for (const [tag, open, close] of [['script', /<script\b/gi, /<\/script>/gi], ['style', /<style\b/gi, /<\/style>/gi]]) {
    if ((text.match(open) || []).length !== (text.match(close) || []).length) issues.push(`${tag} tag count differs`)
  }
  if (issues.length) throw new Error(`${label}: ${issues.join('; ')}`)
  return text
}

export function assertCodeIntegrity(output, sources, label = 'app.js') {
  const count = text => text.split('$$(').length - 1
  if (count(output) !== sources.reduce((n, source) => n + count(source), 0)) throw new Error(`${label}: $$ selector integrity failed`)
  return output
}

function replaceOnce(text, before, after, name) {
  const at = text.indexOf(before)
  if (at < 0 || text.indexOf(before, at + before.length) >= 0) throw new Error(`migrate-public: expected one HCL anchor for ${name}`)
  return text.slice(0, at) + after + text.slice(at + before.length)
}

export function migrateIndex(source) {
  let out = source
  out = replaceOnce(out, '<title>毛细胞白血病资料工作台 · 原型 v0.2</title>', `<title>毛细胞白血病患者资料工作台 v${VERSION}</title>\n<meta name="robots" content="noindex,nofollow">`, 'title')
  out = replaceOnce(out, '<link rel="stylesheet" href="../../assets/patterns/page-view.css">', '<link rel="stylesheet" href="./page-view.css">', 'page-view stylesheet')
  out = replaceOnce(out, '<link rel="stylesheet" href="../../assets/tokens.css">', '<link rel="stylesheet" href="./tokens.css">', 'tokens stylesheet')
  out = replaceOnce(out, '<link rel="stylesheet" href="../../assets/patterns/buttons-pill-system.css">', '<link rel="stylesheet" href="./buttons-pill-system.css">', 'button stylesheet')
  out = out.replace(/\s*<script src="\.\.\/\.\.\/assets\/patterns\/style-picker\.js"><\/script>/, '')
  out = out.replace('  <script type="module" src="./page-view-init.js"></script>', '  <script type="module" src="./page-view-init.js"></script>')
  out = out.replace(/<script src="\.\/app\.js"><\/script>/, '<script src="./app.js"></script>\n<script src="./data-ui.js"></script>')
  out = out.replace(/\s*<button class="soft-btn" type="button" data-action="agent-toggle"[\s\S]*?<\/button>/, '')
  out = out.replace(/\s*<div class="splitter" id="agent-splitter"[\s\S]*?<\/div>\s*<aside class="agent-pane"[\s\S]*?<\/aside>/, '')
  out = out.replace('<span class="version-chip">原型 v0.2</span>', `<span class="version-chip">v${VERSION}</span>`)
  out = out.replace('合成示例 · 原型预览', `合成示例 · 开发版 v${VERSION}`)
  return assertHtmlIntegrity(out, 'public/index.html')
}

export function migrateApp(source) {
  const out = replaceOnce(source, 'const SHOW_STYLE_PICKER = true', 'const SHOW_STYLE_PICKER = false', 'style picker build flag')
  return assertCodeIntegrity(out, [source], 'public/app.js')
}

export function expected(name) {
  if (name === 'index.html') return migrateIndex(readFileSync(join(SRC, name), 'utf8'))
  if (name === 'app.js') return migrateApp(readFileSync(join(SRC, name), 'utf8'))
  if (name === 'page-view-init.js') return readFileSync(join(SRC, name), 'utf8').replace("'../../assets/patterns/page-view.js'", "'./page-view.js'")
  if (name === 'page-view.js') return readFileSync(join(ROOT, 'assets/patterns/page-view.js'), 'utf8')
  if (name === 'page-view.css') return readFileSync(join(ROOT, 'assets/patterns/page-view.css'), 'utf8')
  if (name === 'tokens.css') return readFileSync(join(ROOT, 'assets/tokens.css'), 'utf8')
  if (name === 'buttons-pill-system.css') return readFileSync(join(ROOT, 'assets/patterns/buttons-pill-system.css'), 'utf8')
  return readFileSync(join(SRC, name), 'utf8')
}

export { SRC, OUT }

export function check() {
  const problems = FILES.filter(file => {
    try { return !readFileSync(join(OUT, file)).equals(Buffer.from(expected(file))) }
    catch { return true }
  })
  if (problems.length) throw new Error(`public mismatch: ${problems.join(', ')}`)
  console.log(`✓ public UI whitelist: ${FILES.length} files; version v${VERSION}; style-picker false in build output`)
}

export function build() {
  mkdirSync(OUT, { recursive: true })
  for (const file of FILES) writeFileSync(join(OUT, file), expected(file))
  check()
}

function selfTest() {
  const cases = [
    ['bad html', () => assertHtmlIntegrity('<script>')],
    ['bad selector count', () => assertCodeIntegrity('$(', ['$$('])],
    ['bad HCL anchor', () => migrateIndex('<title>other</title>')],
    ['valid html', () => assertHtmlIntegrity('<!doctype html><script></script>')],
    ['valid selector count', () => assertCodeIntegrity('$$(', ['$$('])],
    ['style-picker off', () => { if (!migrateApp(readFileSync(join(SRC, 'app.js'), 'utf8')).includes('const SHOW_STYLE_PICKER = false')) throw new Error('flag not off') }],
  ]
  const failures = []
  for (const [name, run] of cases) {
    try { run(); if (name.startsWith('bad')) failures.push(`${name} did not reject`) }
    catch (error) { if (!name.startsWith('bad')) failures.push(`${name}: ${error.message}`) }
  }
  console.log(`${failures.length ? 'FAIL' : 'PASS'} migrate-public self-test ${cases.length - failures.length}/${cases.length}`)
  if (failures.length) { failures.forEach(x => console.error(x)); process.exitCode = 1 }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  if (process.argv.includes('--self-test')) selfTest()
  else if (CHECK) check()
  else build()
}
