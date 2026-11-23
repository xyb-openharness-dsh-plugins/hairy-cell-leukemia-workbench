import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILES, expected, OUT } from '../scripts/migrate-public.mjs';
import { version, displayVersion } from '../lib/version.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

test('ui-parity: public/ 全部文件与 prototypes/v0.2 定点移植严格同源', () => {
  for (const f of FILES) {
    const pub = readFileSync(join(OUT, f), 'utf8');
    assert.equal(pub, expected(f), `public/${f} 与定点移植产物不一致`);
  }
});

test('ui-parity: public/app.js 已关闭风格选择器', () => {
  const app = readFileSync(join(OUT, 'app.js'), 'utf8');
  assert.ok(app.includes('SHOW_STYLE_PICKER = false'));
});

test('version-inject: VERSION / package.json / lib/version.js 版本同源', () => {
  const vFile = readFileSync(join(ROOT, 'VERSION'), 'utf8').trim();
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, vFile);
  assert.equal(version, vFile);
  assert.equal(displayVersion, 'v' + vFile);
});
