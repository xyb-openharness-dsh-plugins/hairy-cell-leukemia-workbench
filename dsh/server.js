/**
 * HTTP 层（小毛宝 HairyPal · 毛细胞白血病工作台）：API + 静态资源 + 路径穿越拦截 + 令牌注入。
 */
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, normalize, relative, resolve, sep } from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

export function resolveStatic(root, urlPath) {
  const clean = decodeURIComponent(String(urlPath).split('?')[0].split('#')[0]);
  if (clean.includes('\0')) return null;
  const rel = normalize(clean).replace(/^([/\\])+/, '');
  if (rel.split(/[/\\]/).includes('..')) return null;
  const abs = resolve(root, rel === '' ? 'index.html' : rel);
  let rootReal;
  try { rootReal = realpathSync(root); } catch { return null; }
  let absReal;
  try { absReal = realpathSync(abs); } catch { return null; }
  const r = relative(rootReal, absReal);
  if (r === '' || r.startsWith('..' + sep) || r === '..' || r.startsWith(sep)) return null;
  try { if (!statSync(absReal).isFile()) return null; } catch { return null; }
  return absReal;
}

export function contentType(file) {
  return MIME[extname(file).toLowerCase()] || 'application/octet-stream';
}

export function injectTokens(text, { apiBase = '', version = '', displayVersion = '', buildDate = '' } = {}) {
  return text
    .replace(/__API_BASE__/g, apiBase)
    .replace(/__VERSION_DISPLAY__/g, displayVersion)
    .replace(/__VERSION__/g, version)
    .replace(/__BUILD_DATE__/g, buildDate);
}

const UI_MOUNTS = ['/hairy-cell-leukemia', '/api/hairy-cell-leukemia', '/api/hairy-cell-leukemia/ui', '/hairy-cell-leukemia/ui'];
const SORTED_UI_MOUNTS = [...UI_MOUNTS].sort((a, b) => b.length - a.length);

function stripMount(pathname) {
  let out = pathname;
  for (const m of SORTED_UI_MOUNTS) {
    if (out === m) { out = '/'; break; }
    if (out.startsWith(m + '/')) { out = out.slice(m.length); break; }
  }
  if (out === '/ui') return '/';
  if (out.startsWith('/ui/')) return out.slice(3);
  return out;
}

export function checkDataDir(raw) {
  const dir = String(raw || '').trim();
  if (!dir) return { ok: false, reason: '目录为空' };
  if (!isAbsolute(dir)) return { ok: false, reason: '请选择绝对路径' };
  if (/^(\/Users\/[^/]+|\/home\/[^/]+|\/root|[A-Za-z]:\\Users\\[^\\]+)$/i.test(dir)) {
    return { ok: false, reason: '主目录本身不作为资料目录，请在下面建一个专用文件夹' };
  }
  if (/(Desktop|桌面)$/i.test(dir)) return { ok: false, reason: '桌面不作为资料目录' };
  if (/(Downloads?|下载(夹)?)$/i.test(dir)) return { ok: false, reason: '下载根目录不作为资料目录' };
  if (/^(\/tmp|\/private\/tmp|\/var\/folders\/|\/private\/var\/folders\/)/i.test(dir)) {
    return { ok: false, reason: 'tmp 不作为资料目录（会被系统清理）' };
  }
  return { ok: true, dir };
}

function isAbsolute(p) {
  return p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p);
}

function readJsonBody(req, limitBytes = 64 * 1024) {
  return new Promise((resolve) => {
    let raw = '';
    let overflow = false;
    req.on('data', (chunk) => {
      if (raw.length < limitBytes) raw += chunk;
      else overflow = true;
    });
    req.on('end', () => {
      if (overflow) return resolve({ __overflow: true });
      try { resolve(JSON.parse(raw || '{}')); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

export function createHandler({ apiBase = '', publicDir, services }) {
  const sendJson = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  return async (req, res) => {
    const parsedUrl = new URL(req.url, 'http://127.0.0.1');
    const pathname = parsedUrl.pathname;
    const method = req.method;

    // API 路由
    const prefix = apiBase ? (apiBase.endsWith('/') ? apiBase.slice(0, -1) : apiBase) : '';
    const apiPath = prefix && pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname;

    if (apiPath === '/api/health' || pathname === '/api/health' || pathname === '/api/hairy-cell-leukemia/health') {
      return sendJson(res, 200, {
        ok: true,
        version: services.version,
        apiVersion: 'v1',
        capabilities: services.capabilities || ['health', 'bootstrap', 'subjects', 'records', 'trials', 'mineru'],
      });
    }

    if (apiPath === '/api/bootstrap' || pathname === '/api/hairy-cell-leukemia/bootstrap') {
      const exit = parsedUrl.searchParams.get('exit') || 'full';
      try {
        const data = services.bootstrap ? services.bootstrap(exit) : { TODAY: '2026-11-23', profiles: [] };
        return sendJson(res, 200, data);
      } catch (e) {
        return sendJson(res, 500, { error: e.message });
      }
    }

    if (apiPath === '/api/trials/match' || pathname === '/api/hairy-cell-leukemia/trials/match' || apiPath === '/api/trials' || pathname === '/api/hairy-cell-leukemia/trials') {
      let q = parsedUrl.searchParams.get('q') || parsedUrl.searchParams.get('keyword') || '';
      let chinaOnly = parsedUrl.searchParams.get('chinaOnly') === '1' || parsedUrl.searchParams.get('chinaOnly') === 'true';
      let status = parsedUrl.searchParams.get('status') || 'all';
      if (method === 'POST') {
        try {
          const body = await readJsonBody(req);
          if (body.keyword || body.q) q = body.keyword || body.q;
          if (body.chinaOnly != null) chinaOnly = Boolean(body.chinaOnly);
          if (body.status) status = body.status;
        } catch (_) {}
      }
      try {
        const matches = services.trialMatch ? services.trialMatch(q, { chinaOnly, status }) : { records: [] };
        matches.total = matches.totalInSnapshot;
        matches.returned = matches.records?.length ?? 0;
        matches.honestyNote = matches.note;
        matches.trials = matches.records;
        return sendJson(res, 200, matches);
      } catch (e) {
        return sendJson(res, 500, { error: e.message });
      }
    }

    if (apiPath === '/api/data-root' || pathname === '/api/hairy-cell-leukemia/data-root') {
      if (method === 'GET') {
        const current = services.dataRoot ? services.dataRoot() : '';
        return sendJson(res, 200, { ok: true, dataRoot: current });
      }
      if (method === 'POST') {
        const body = await readJsonBody(req);
        const check = checkDataDir(body.dir);
        if (!check.ok) return sendJson(res, 400, { ok: false, reason: check.reason });
        try {
          const applied = services.setDataRoot ? services.setDataRoot(check.dir) : check.dir;
          return sendJson(res, 200, { ok: true, dataRoot: applied });
        } catch (e) {
          return sendJson(res, 500, { ok: false, error: e.message });
        }
      }
    }

    if (apiPath === '/api/subjects' || pathname === '/api/hairy-cell-leukemia/subjects') {
      if (method === 'GET') {
        const list = services.listSubjects ? services.listSubjects() : [];
        return sendJson(res, 200, { ok: true, subjects: list });
      }
      if (method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const created = services.createSubject ? services.createSubject(body) : { ok: true };
          return sendJson(res, 200, { ok: true, ...created });
        } catch (e) {
          return sendJson(res, 400, { ok: false, error: e.message });
        }
      }
    }

    if ((apiPath.startsWith('/api/subjects/') || pathname.startsWith('/api/hairy-cell-leukemia/subjects/')) && method === 'DELETE') {
      const key = (apiPath.startsWith('/api/subjects/') ? apiPath.slice('/api/subjects/'.length) : pathname.slice('/api/hairy-cell-leukemia/subjects/'.length)).trim();
      try {
        const result = services.deleteSubject ? services.deleteSubject(key) : { ok: true };
        return sendJson(res, 200, { ok: true, ...result });
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: e.message });
      }
    }

    if (apiPath === '/api/records' || pathname === '/api/hairy-cell-leukemia/records') {
      if (method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const resRec = services.addRecord ? services.addRecord(body) : { ok: true };
          return sendJson(res, 200, { ok: true, ...resRec });
        } catch (e) {
          return sendJson(res, 400, { ok: false, error: e.message });
        }
      }
    }

    if (apiPath === '/api/mineru/status' || pathname === '/api/hairy-cell-leukemia/mineru/status') {
      const status = services.mineruStatus ? services.mineruStatus() : {};
      return sendJson(res, 200, status);
    }

    if (apiPath === '/api/mineru/token' || pathname === '/api/hairy-cell-leukemia/mineru/token') {
      if (method === 'POST') {
        const body = await readJsonBody(req);
        const saved = services.saveMineruToken ? services.saveMineruToken(body) : { ok: true };
        return sendJson(res, saved.ok ? 200 : 400, saved);
      }
    }

    if (apiPath === '/api/mineru/import' || pathname === '/api/hairy-cell-leukemia/mineru/import') {
      if (method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const resImp = services.mineruImport ? services.mineruImport(body) : { ok: true };
          return sendJson(res, 200, resImp);
        } catch (e) {
          return sendJson(res, 400, { ok: false, error: e.message });
        }
      }
    }

    if (apiPath === '/api/mineru/extract-local' || pathname === '/api/hairy-cell-leukemia/mineru/extract-local') {
      if (method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const resExt = services.mineruExtractLocal ? services.mineruExtractLocal(body) : { ok: true };
          return sendJson(res, 200, resExt);
        } catch (e) {
          return sendJson(res, 400, { ok: false, error: e.message });
        }
      }
    }

    if (apiPath === '/api/mineru/cloud-extract' || pathname === '/api/hairy-cell-leukemia/mineru/cloud-extract') {
      if (method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const resCloud = services.mineruCloudExtract ? await services.mineruCloudExtract(body) : { ok: false };
          return sendJson(res, resCloud.ok ? 200 : 400, resCloud);
        } catch (e) {
          return sendJson(res, 500, { ok: false, error: e.message });
        }
      }
    }

    if (apiPath === '/api/mineru/verify' || pathname === '/api/hairy-cell-leukemia/mineru/verify') {
      if (method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const resVer = services.mineruVerify ? services.mineruVerify(body) : { ok: true };
          return sendJson(res, 200, resVer);
        } catch (e) {
          return sendJson(res, 400, { ok: false, error: e.message });
        }
      }
    }

    // 静态资源处理
    if (!publicDir) return sendJson(res, 404, { error: 'Not found' });
    const localRel = stripMount(pathname);
    const absPath = resolveStatic(publicDir, localRel);
    if (!absPath) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('File not found');
    }

    try {
      const ext = extname(absPath).toLowerCase();
      let content = readFileSync(absPath);
      if (ext === '.html' || ext === '.js') {
        const text = content.toString('utf8');
        const replaced = injectTokens(text, {
          apiBase,
          version: services.version || '0.1.5',
          displayVersion: services.displayVersion || 'v0.1.5',
          buildDate: services.buildDate || '2026-11-23',
        });
        content = Buffer.from(replaced, 'utf8');
      }
      res.writeHead(200, { 'content-type': contentType(absPath), 'cache-control': 'no-cache' });
      res.end(content);
    } catch (e) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Internal server error');
    }
  };
}
