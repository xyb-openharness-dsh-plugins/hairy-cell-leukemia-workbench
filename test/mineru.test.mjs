import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  resolveMineruToken, saveMineruToken, importFiles,
  parseLocalText, toCandidates,
} from '../dsh/mineru.js';
import { extractObservationCandidates } from '../dsh/extract.js';
import { Workbench } from '../dsh/workbench.js';

test('mineru: resolveMineruToken 文件优先于环境变量', () => {
  const res = resolveMineruToken({
    readFileFn: () => 'file-token-1234',
    env: { MINERU_TOKEN: 'env-token-9999' },
    tokenFile: '/fake/path',
  });
  assert.equal(res.source, 'file');
  assert.equal(res.token, 'file-token-1234');
});

test('mineru: saveMineruToken 落盘 0600 密钥文件并拒绝空串', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hcl-token-'));
  const file = join(dir, 'mineru-token');
  try {
    assert.equal(saveMineruToken('', { tokenFile: file }).saved, false);
    const saved = saveMineruToken('demo-mineru-key-8888', { tokenFile: file });
    assert.equal(saved.saved, true);
    assert.equal(statSync(file).mode & 0o777, 0o600);
    const resolved = resolveMineruToken({ tokenFile: file, env: {} });
    assert.equal(resolved.token, 'demo-mineru-key-8888');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('mineru: 导入格式过滤与大小限制', () => {
  const batch = importFiles([
    { name: 'report.txt', size: 100 },
    { name: 'scan.pdf', size: 2048 },
    { name: 'bad.exe', size: 10 },
  ]);
  assert.equal(batch.accepted.length, 2);
  assert.equal(batch.rejected.length, 1);
});

test('mineru: extractObservationCandidates 精准抽取 HCL 指标并排除无关项', () => {
  const md = [
    '报告日期：2025-03-05',
    '| 项目 | 结果 | 单位 |',
    '| --- | --- | --- |',
    '| 中性粒细胞绝对值 | 0.62 | ×10⁹/L |',
    '| 血小板计数 | 55 | ×10⁹/L |',
    '| 血红蛋白 | 88 | g/L |',
    '| 单核细胞绝对值 | 0.01 | ×10⁹/L |',
    '| 糖化血红蛋白 (HbA1c) | 6.2 | % |',
    '| 脾脏肋下触及 | 5.2 | cm |',
    '| BRAF V600E突变丰度 | 38.5 | % |',
    '| 疲劳乏力评分 | 7 | 分 |',
    '| 发热天数 | 4 | 天 |',
  ].join('\n');
  const cands = extractObservationCandidates(md, '2025-03-05');
  const codes = cands.map((c) => c.payload.metricCode);
  assert.deepEqual(codes, ['ANC_10E9_L', 'PLT_10E9_L', 'HGB_G_L', 'MONO_10E9_L', 'SPLEEN_CM', 'BRAF_V600E_PCT', 'FATIGUE_SCORE', 'FEVER_INFECTION_DAYS']);
});

test('mineru: Workbench 端到端导入与候选存储', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hcl-mineru-wb-'));
  const wb = new Workbench({ root: dir });
  try {
    wb.open();
    const imp = wb.mineruImport({ profileKey: 'zhao-guodong', files: [{ name: 'blood.txt', size: 120 }] });
    assert.equal(imp.ok, true);
    const ext = wb.mineruExtractLocal({
      batchId: imp.batchId,
      profileKey: 'zhao-guodong',
      name: 'blood.txt',
      text: '报告日期：2025-03-05\n中性粒细胞绝对值: 0.62 ×10⁹/L\n血小板计数: 55 ×10⁹/L',
      dateHint: '2025-03-05',
    });
    assert.equal(ext.candidatesCount, 2);
    const ver = wb.mineruVerify({ candidateId: ext.candidates[0].candidateId, inUse: true });
    assert.equal(ver.inUse, true);
  } finally {
    wb.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
