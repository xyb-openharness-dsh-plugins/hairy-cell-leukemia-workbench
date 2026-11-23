import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, closeStore } from '../dsh/store.js';
import { seedDemoData } from '../dsh/demo.js';
import {
  readBootstrap, readDerivedStatus, bootstrapForExit,
  filterNonPrivate, buildDashboardSummary, buildExportBundle, buildAgentContext,
} from '../dsh/readmodels.js';

function seededDb() {
  const db = openStore(':memory:');
  seedDemoData(db);
  return db;
}

test('readmodels: 播种 2 套毛细胞白血病演示档案（赵国栋 / 孙桂琴）与 8 项核心指标', () => {
  const db = seededDb();
  try {
    const boot = readBootstrap(db);
    assert.equal(boot.TODAY, '2026-11-23');
    assert.equal(boot.metricDefs.length, 8);
    assert.equal(boot.profiles.length, 2);
    assert.equal(boot.profiles[0].id, 'zhao-guodong');
    assert.equal(boot.profiles[0].name, '赵国栋');
    assert.equal(boot.profiles[1].id, 'sun-guiqin');
    assert.equal(boot.profiles[1].name, '孙桂琴');
  } finally {
    closeStore(db);
  }
});

test('readmodels: 档案 A（赵国栋）含骨髓、流式、BRAF、脾脏触诊及克拉屈滨化疗记录', () => {
  const db = seededDb();
  try {
    const a = readBootstrap(db).profiles[0];
    assert.equal(a.labs.filter((l) => l.metricKey === 'ANC_10E9_L').length, 4);
    assert.equal(a.labs.filter((l) => l.metricKey === 'PLT_10E9_L').length, 4);
    assert.equal(a.labs.filter((l) => l.metricKey === 'MONO_10E9_L').length, 4);
    assert.equal(a.boneMarrow.length, 1);
    assert.equal(a.flowCytometry.length, 1);
    assert.equal(a.brafGenetics.length, 1);
    assert.equal(a.spleenExams.length, 1);
    assert.equal(a.purineTherapies.length, 1);
    assert.equal(a.infectionEvents.length, 1);
    assert.equal(a.feelings.filter((f) => f.is_private === 1).length, 2);
  } finally {
    closeStore(db);
  }
});

test('readmodels: 档案 B（孙桂琴）含长程随访与维罗非尼靶向治疗记录', () => {
  const db = seededDb();
  try {
    const b = readBootstrap(db).profiles[1];
    const anc = b.labs.filter((l) => l.metricKey === 'ANC_10E9_L');
    const plt = b.labs.filter((l) => l.metricKey === 'PLT_10E9_L');
    const braf = b.labs.filter((l) => l.metricKey === 'BRAF_V600E_PCT');

    assert.equal(anc.length, 4);
    assert.equal(plt.length, 4);
    assert.equal(braf.length, 4);
    assert.equal(b.targetedTherapies.length, 1);
    assert.equal(b.feelings.filter((f) => f.is_private === 1).length, 3);
  } finally {
    closeStore(db);
  }
});

test('readmodels: 出口 1（看板摘要）严格隔离私密感受（赵国栋 2 条，孙桂琴 3 条）', () => {
  const db = seededDb();
  try {
    const a = readBootstrap(db).profiles[0];
    const dashA = buildDashboardSummary(a);
    assert.equal(dashA.hiddenCount, 2);
    assert.ok(!JSON.stringify(dashA).includes('刚确诊白血病非常恐慌'));

    const b = readBootstrap(db).profiles[1];
    const dashB = buildDashboardSummary(b);
    assert.equal(dashB.hiddenCount, 3);
    assert.ok(!JSON.stringify(dashB).includes('7 年后脾脏又肿大复发'));
  } finally {
    closeStore(db);
  }
});

test('readmodels: 出口 2（复诊导出）严格剥离全部 is_private=1 记录', () => {
  const db = seededDb();
  try {
    const exp = bootstrapForExit(db, 'visit');
    const txt = JSON.stringify(exp);
    assert.ok(!txt.includes('刚确诊白血病非常恐慌'));
    assert.ok(!txt.includes('7 年后脾脏又肿大复发'));
    assert.equal(exp.profiles[0].publicFeelings.length, 0);
    assert.equal(exp.profiles[1].publicFeelings.length, 0);
  } finally {
    closeStore(db);
  }
});

test('readmodels: 出口 3（AI 上下文）强制过滤私密记录并声明边界', () => {
  const db = seededDb();
  try {
    const a = readBootstrap(db).profiles[0];
    const aiContext = buildAgentContext(a);
    assert.ok(aiContext.includes('最新中性粒细胞 (ANC)'));
    assert.ok(aiContext.includes('BRAF V600E 突变'));
    assert.ok(aiContext.includes('隐私安全隔离'));
    assert.ok(!aiContext.includes('刚确诊白血病非常恐慌'));
  } finally {
    closeStore(db);
  }
});
