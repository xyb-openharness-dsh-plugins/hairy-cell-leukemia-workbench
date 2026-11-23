#!/usr/bin/env node
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const args = process.argv.slice(2)
const at = args.indexOf('--url')
const url = at >= 0 ? args[at + 1] : 'http://127.0.0.1:8125/prototypes/v0.2/index.html'
const selfTest = args.includes('--self-test')
const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].filter(Boolean).find(existsSync)
if (!chrome) { console.error('缺少 Chrome；路由探针未运行。'); process.exit(2) }
let puppeteer
try { puppeteer = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')('puppeteer-core') }
catch { console.error('缺少 puppeteer-core；路由探针未运行。'); process.exit(2) }

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const results = []
const check = (id, ok, detail) => { results.push({ id, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${detail || ''}`) }
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url, { waitUntil: 'networkidle0' })
  if (selfTest) await page.evaluate(() => document.querySelector('[data-page="records"]')?.remove())
  const expected = ['overview', 'records', 'labs', 'treatment', 'clinical', 'review', 'settings']
  const initial = await page.$$eval('#nav [data-page]', els => els.map(el => el.dataset.page))
  check('M2-ROUTES', expected.every(key => initial.includes(key)) && initial.length === 7, `导航 ${initial.length}/7: ${initial.join(',')}`)
  let passed = 0
  for (const key of expected) {
    const exists = await page.$(`#nav [data-page="${key}"]`)
    if (!exists) { check(`ROUTE-${key}`, false, '导航入口缺失'); continue }
    await page.evaluate(k => document.querySelector(`#nav [data-page="${k}"]`)?.click(), key)
    const state = await page.evaluate(() => ({ current: document.querySelector('#nav [aria-current="page"]')?.dataset.page, hash: location.hash.slice(1), heading: document.querySelector('#main h1')?.textContent?.trim() }))
    const ok = state.current === key && state.hash === key && !!state.heading
    if (ok) passed++
    check(`ROUTE-${key}`, ok, `${state.current || '无激活项'} / #${state.hash} / ${state.heading || '无标题'}`)
  }
  check('E0', errors.length === 0, `JS errors=${errors.length}`)
  console.log(`\n${results.filter(x => x.ok).length}/${results.length} PASS; route transitions ${passed}/7`)
  if (selfTest) {
    const expectedRed = results.some(x => !x.ok)
    if (!expectedRed) { console.error('自测未触发失败'); process.exitCode = 1 }
    else console.log('自测通过：移除的资料箱路由被探针报红。')
  } else if (results.some(x => !x.ok)) process.exitCode = 1
} finally { await browser.close() }
