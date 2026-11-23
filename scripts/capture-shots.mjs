#!/usr/bin/env node
/**
 * 截图墙生成器（小毛宝 HairyPal · 毛细胞白血病工作台 · docs/shots/v0.1/*.png）。
 * 启动本地临时静态服务，使用 headless Chrome 捕获 8 张 1280×860 @2x 高清真机渲染截图。
 */
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'docs', 'shots', 'v0.1');
const PORT = 0;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

function serve() {
  return new Promise((res) => {
    const server = createServer(async (req, rsp) => {
      const p = decodeURIComponent((req.url || '/').split('?')[0]);
      if (p === '/favicon.ico') { rsp.writeHead(204).end(); return; }
      const file = join(ROOT, normalize(p).replace(/^([/\\])+/, ''));
      if (!file.startsWith(ROOT)) { rsp.writeHead(403).end(); return; }
      try {
        const body = await readFile(file);
        rsp.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }).end(body);
      } catch { rsp.writeHead(404).end('not found'); }
    });
    server.listen(PORT, '127.0.0.1', () => res(server));
  });
}

function findChrome() {
  return [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ].filter(Boolean).find((p) => existsSync(p)) || null;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const chrome = findChrome();
  if (!chrome) { console.error('找不到 Chrome'); process.exit(2); }
  let puppeteer;
  try {
    puppeteer = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')('puppeteer-core');
  } catch {
    puppeteer = createRequire(import.meta.url)('puppeteer-core');
  }

  await mkdir(OUT_DIR, { recursive: true });
  const server = await serve();
  const actualPort = server.address().port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:${actualPort}/prototypes/v0.2/index.html`, { waitUntil: 'networkidle0' });
    await wait(350);

    const shot = async (name) => {
      const target = join(OUT_DIR, name);
      await page.screenshot({ path: target, fullPage: false });
      console.log('✓ 截图已保存：docs/shots/v0.1/' + name);
    };

    /* 1. 档案 A 看板总览（赵国栋） */
    await page.evaluate(() => {
      const app = window.HCL_APP;
      if (app) {
        app.state.profileId = 'p-1';
        app.state.page = 'overview';
        app.state.flipped = {};
        location.hash = '#overview';
        app.render();
      }
    });
    await wait(250);
    await shot('01-dashboard-A.png');

    /* 2. 4 组 8 项 194px 定高 3D 翻转指标卡 */
    await page.evaluate(() => {
      const app = window.HCL_APP;
      if (app) {
        app.state.profileId = 'p-1';
        app.state.page = 'labs';
        app.state.flipped = { 'p-1:anc': true, 'p-1:spleen': true };
        location.hash = '#labs';
        app.render();
      }
    });
    await wait(350);
    await shot('02-labs-cards-A.png');

    /* 3. 三次贝塞尔样条平滑曲线 + 离散自评点 + 独立治疗泳道 */
    await page.evaluate(() => {
      const app = window.HCL_APP;
      if (app) {
        app.state.profileId = 'p-1';
        app.state.page = 'overview';
        app.state.eventLane = true;
        location.hash = '#overview';
        app.render();
      }
      const el = document.querySelector('.overview-grid') || document.querySelector('.chart-container');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
    await wait(300);
    await shot('03-onechart-spline-A.png');

    /* 4. 资料箱骨髓活检与免疫表型专科记录 */
    await page.evaluate(() => {
      const app = window.HCL_APP;
      if (app) {
        app.state.profileId = 'p-1';
        app.state.page = 'records';
        location.hash = '#records';
        app.render();
      }
    });
    await wait(250);
    await shot('04-records-box-A.png');

    /* 5. 治疗经历与感染管理 */
    await page.evaluate(() => {
      const app = window.HCL_APP;
      if (app) {
        app.state.profileId = 'p-1';
        app.state.page = 'treatment';
        location.hash = '#treatment';
        app.render();
      }
    });
    await wait(250);
    await shot('05-treatment-infection-A.png');

    /* 6. 35 号真实 249 条临床研究匹配与检索（评分方块与匹配卡） */
    await page.evaluate(() => {
      const app = window.HCL_APP;
      if (app) {
        app.state.profileId = 'p-1';
        app.state.page = 'clinical';
        location.hash = '#clinical';
        app.render();
      }
      const el = document.getElementById('trial-search-results') || document.querySelector('.trial-card');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
    await wait(350);
    await shot('06-clinical-matching.png');

    /* 7. 复诊准备与私密记录三出口物理隔离 */
    await page.evaluate(() => {
      const app = window.HCL_APP;
      if (app) {
        app.state.profileId = 'p-1';
        app.state.page = 'review';
        location.hash = '#review';
        app.render();
      }
    });
    await wait(250);
    await shot('07-review-agent-draft.png');

    /* 8. 顶栏「?」疾病概要四段全页面板 */
    await page.evaluate(() => {
      const btn = document.querySelector('button.help-btn[data-primer-open]');
      if (btn) btn.click();
    });
    await wait(400);
    await shot('08-disease-primer-fullscreen.png');

    console.log('✓ 全部 8 张高清实渲截图已生成。');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
