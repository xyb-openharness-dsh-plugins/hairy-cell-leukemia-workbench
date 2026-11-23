import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Workbench } from '../dsh/workbench.js';

function makeWb() {
  const dir = mkdtempSync(join(tmpdir(), 'hcl-wb-test-'));
  const wb = new Workbench({ root: dir });
  wb.open();
  return { wb, dir, cleanup: () => { wb.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('record-write: createSubject 写入真实患者档案 is_demo=0 且与演示档案并存', () => {
  const { wb, cleanup } = makeWb();
  try {
    const created = wb.createSubject({ name: '新患者王先生', age: 48, meta: '初治HCL' });
    assert.ok(created.profileKey.startsWith('local-'));
    assert.equal(created.isDemo, false);
    const all = wb.listSubjects();
    assert.equal(all.length, 3);
    assert.equal(all.filter((s) => !s.isDemo).length, 1);
  } finally {
    cleanup();
  }
});

test('record-write: deleteSubject 保护演示档案不可删除、允许删除真实档案', () => {
  const { wb, cleanup } = makeWb();
  try {
    const deny = wb.deleteSubject('zhao-guodong');
    assert.equal(deny.deleted, null);
    const created = wb.createSubject({ name: '临时档案' });
    const ok = wb.deleteSubject(created.profileKey);
    assert.equal(ok.deleted, created.profileKey);
    assert.equal(wb.listSubjects().length, 2);
  } finally {
    cleanup();
  }
});

test('record-write: addRecord 写入 lab 与 feel（自述记录缺省 is_private=1）', () => {
  const { wb, cleanup } = makeWb();
  try {
    const rLab = wb.addRecord({
      kind: 'lab', profileKey: 'zhao-guodong',
      payload: { metricKey: 'ANC_10E9_L', date: '2026-11-23', value: 2.50 },
    });
    assert.equal(rLab.ok, true);
    const rFeel = wb.addRecord({
      kind: 'feel', profileKey: 'zhao-guodong',
      payload: { date: '2026-11-23', body: '精神状态良好' },
    });
    assert.equal(rFeel.ok, true);
    const boot = wb.bootstrap();
    const a = boot.profiles.find((p) => p.id === 'zhao-guodong');
    assert.ok(a.labs.some((l) => l.date === '2026-11-23' && l.value === 2.50));
    assert.ok(a.feelings.some((f) => f.date === '2026-11-23' && f.is_private === 1));
  } finally {
    cleanup();
  }
});

test('record-write: addRecord 支持 bone_marrow / flow / braf / spleen / purine / targeted', () => {
  const { wb, cleanup } = makeWb();
  try {
    const { profileKey } = wb.createSubject({ name: '新患者B' });
    assert.equal(wb.addRecord({ kind: 'bone_marrow', profileKey, payload: { biopsyDate: '2026-11-20', dryTapFlag: true, leukemicInfiltratePct: 60 } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'flow', profileKey, payload: { testDate: '2026-11-20', cd20Result: '阳性', cd103Result: '阳性' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'braf', profileKey, payload: { testedOn: '2026-11-20', mutationPresent: true, vafPercent: 25.5 } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'spleen', profileKey, payload: { examDate: '2026-11-20', palpationBelowCostalCm: 3.0 } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'purine', profileKey, payload: { drugName: '克拉屈滨', startDate: '2026-11-21' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'targeted', profileKey, payload: { drugName: '维罗非尼', startDate: '2026-11-21' } }).ok, true);

    const sub = wb.bootstrap().profiles.find((p) => p.id === profileKey);
    assert.equal(sub.boneMarrow.length, 1);
    assert.equal(sub.flowCytometry.length, 1);
    assert.equal(sub.brafGenetics.length, 1);
    assert.equal(sub.spleenExams.length, 1);
    assert.equal(sub.purineTherapies.length, 1);
    assert.equal(sub.targetedTherapies.length, 1);
  } finally {
    cleanup();
  }
});

test('record-write: addRecord 支持 infection / prophylaxis / q / clinical_note / trial_save', () => {
  const { wb, cleanup } = makeWb();
  try {
    assert.equal(wb.addRecord({ kind: 'infection', profileKey: 'zhao-guodong', payload: { eventDate: '2026-11-20', bodyTempCelsius: 38.2, infectionSite: '呼吸道' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'prophylaxis', profileKey: 'zhao-guodong', payload: { logDate: '2026-11-20', smzTmpActive: true } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'q', profileKey: 'zhao-guodong', payload: { questionText: '复查频率？' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'clinical_note', profileKey: 'zhao-guodong', payload: { clinicalSummary: '门诊复诊记录' } }).ok, true);
    assert.equal(wb.addRecord({ kind: 'trial_save', profileKey: 'zhao-guodong', payload: { nctId: 'NCT03072381' } }).ok, true);
  } finally {
    cleanup();
  }
});

test('record-write: 非法参数与不存在的档案必须抛错拒绝', () => {
  const { wb, cleanup } = makeWb();
  try {
    assert.throws(() => wb.addRecord({ kind: 'lab', profileKey: 'non-existent', payload: { metricKey: 'ANC_10E9_L', date: '2026-11-23', value: 1.0 } }), /档案不存在/);
    assert.throws(() => wb.addRecord({ kind: 'lab', profileKey: 'zhao-guodong', payload: { metricKey: 'INVALID_METRIC', date: '2026-11-23', value: 1.0 } }), /未知指标/);
    assert.throws(() => wb.createSubject({ name: '' }), /请填写档案名/);
  } finally {
    cleanup();
  }
});
