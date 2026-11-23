import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PANEL, AGENT_PANE, assertPanelConfig } from '../lib/layout.js';
import { checkDataDir, resolveStatic, injectTokens } from '../dsh/server.js';
import { PLUGIN_ID, API_PREFIX, PACKAGE_NAME } from '../lib/identity.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

test('host-apply: PANEL 布局配置合法且 businessWidth <= 0.7 与 AGENT_PANE 互补', () => {
  assert.equal(assertPanelConfig(PANEL), true);
  assert.equal(PANEL.customFrame, true);
  assert.equal(PANEL.businessSide, 'left');
  assert.ok(PANEL.businessWidth <= 0.7 && PANEL.businessWidth >= 0.55);
  assert.equal(PANEL.businessWidth + AGENT_PANE.default, 1);
});

test('host-apply: 插件身份常量与包名/API前缀对齐', () => {
  assert.equal(PLUGIN_ID, 'hairy-cell-leukemia-main');
  assert.equal(API_PREFIX, 'hairy-cell-leukemia');
  assert.equal(PACKAGE_NAME, '@xyb-community/hairy-cell-leukemia-workbench');
});

test('host-apply: checkDataDir 拒绝主目录、桌面、下载根、tmp，接受专用绝对目录', () => {
  assert.equal(checkDataDir('').ok, false);
  assert.equal(checkDataDir('relative/path').ok, false);
  assert.equal(checkDataDir('/Users/demo').ok, false);
  assert.equal(checkDataDir('/Users/demo/Desktop').ok, false);
  assert.equal(checkDataDir('/Users/demo/Downloads').ok, false);
  assert.equal(checkDataDir('/tmp/hcl').ok, false);
  assert.equal(checkDataDir('/Users/demo/HairyPalData').ok, true);
});

test('host-apply: resolveStatic 拦截路径穿越（../ 与 NUL）', () => {
  const pub = join(ROOT, 'public');
  assert.equal(resolveStatic(pub, '/../package.json'), null);
  assert.equal(resolveStatic(pub, '/index.html\0.png'), null);
});

test('host-apply: injectTokens 正确替换全部占位符', () => {
  const out = injectTokens('__API_BASE__ __VERSION__ __VERSION_DISPLAY__ __BUILD_DATE__', {
    apiBase: '/api/hairy-cell-leukemia', version: '0.1.5', displayVersion: 'v0.1.5', buildDate: '2026-11-23',
  });
  assert.equal(out, '/api/hairy-cell-leukemia 0.1.5 v0.1.5 2026-11-23');
});
