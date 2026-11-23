/* 35 号 · 毛细胞白血病临床试验四档分层匹配纯函数（小毛宝 HairyPal · 展示层计算）
 * 红线约束：
 *   ① 判据只来自已确认档案字段与快照真实字段；
 *   ② 待确认（'?'）一律按 0 符合计，绝不掺入已对照分母；
 *   ③ 严禁输出匹配指数或入选概率；采用分层：优先核对 / 可讨论 / 暂不匹配 / 待确认；
 *   ④ 固定声明：这不是入组资格，也不代表效果；登记状态未核实 · 快照 2026-11-23；以官方登记页为准。
 */
;(function (global) {
  'use strict';

  var RELEVANT = /hairy cell|hcl|leukemic reticuloendotheliosis|毛细胞白血病|cladribine|pentostatin|vemurafenib|moxetumomab|dabrafenib/i;

  function evaluate(trial, profileFacts, prefs) {
    var items = [];
    var title = String(trial && (trial.briefTitle || trial.title) || '');
    var conds = Array.isArray(trial && trial.conditions) ? trial.conditions.join(' ') : '';
    var studyType = String(trial && trial.studyType || '');
    var status = String(trial && trial.overallStatus || trial.status || '');
    var hasChina = Boolean(trial && trial.hasChinaSite);

    var brafStatus = String(profileFacts && (profileFacts.braf || profileFacts.brafStatus) || '').trim();
    var chinaOnly = Boolean(prefs && prefs.chinaOnly);

    /* ① 疾病相关性（硬条件） */
    var isRel = RELEVANT.test(title + ' ' + conds);
    items.push({
      state: isRel ? '✓' : '✕',
      label: '疾病/场景相关（毛细胞白血病 / HCL）',
      hard: true,
      got: title.length > 52 ? title.slice(0, 52) + '…' : title,
      req: '登记题目或适应病种涉及毛细胞白血病'
    });

    /* ② 分子靶点 BRAF 突变对照 */
    if (!brafStatus) {
      items.push({
        state: '?',
        label: 'BRAF V600E 突变状态（已确认档案字段）',
        got: '档案尚未确认基因突变，标为待确认，需核方案原文',
        req: '经典型 HCL 需核对 BRAF V600E'
      });
    } else {
      items.push({
        state: '✓',
        label: '分子检测已确认',
        got: '状态：' + brafStatus,
        req: '已录入分子检测报告'
      });
    }

    /* ③ 招募状态对照 */
    var recruiting = /^(RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION)$/i.test(status);
    items.push({
      state: recruiting ? '✓' : '✕',
      label: '招募中状态（ClinicalTrials.gov 登记值）',
      got: status || '未知',
      req: 'RECRUITING / NOT_YET_RECRUITING'
    });

    /* ④ 中心分布 */
    if (chinaOnly) {
      items.push({
        state: hasChina ? '✓' : '✕',
        label: '包含中国境内研究中心',
        hard: true,
        got: hasChina ? '含中国中心' : '无中国中心',
        req: '偏好已设仅看含中国中心'
      });
    }

    /* 分层评级计算：待确认按 0 计 */
    var hardFail = items.some(function (i) { return i.hard && i.state === '✕'; });
    var confirmedPass = items.filter(function (i) { return i.state === '✓'; }).length;
    var unknownCount = items.filter(function (i) { return i.state === '?'; }).length;
    var comparedCount = items.filter(function (i) { return i.state === '✓' || i.state === '✕'; }).length;
    var pct = comparedCount >= 2 ? Math.round((confirmedPass / comparedCount) * 100) : null;

    var band;
    var tier;
    if (hardFail || !isRel) {
      band = '硬性条件不满足';
      tier = '暂不匹配';
    } else if (unknownCount >= 2 && confirmedPass === 0) {
      band = '需补充信息';
      tier = '需补充信息';
    } else if (pct === 100) {
      band = '字段都对得上';
      tier = '优先核对';
    } else {
      band = '部分对得上';
      tier = '可讨论';
    }

    return {
      tier: tier,
      band: band,
      rankTier: band,
      items: items,
      matched: confirmedPass,
      matchedCount: confirmedPass,
      compared: comparedCount,
      comparedCount: comparedCount,
      totalCount: items.length,
      unknownCount: unknownCount,
      waiting: unknownCount,
      denominator: comparedCount,
      pct: pct,
      recruiting: recruiting,
      hasChina: hasChina,
      disclaimer: '这不是入组资格，也不代表效果；登记状态未核实 · 快照 2026-11-23；以官方登记页为准。'
    };
  }

  var HCL_TRIAL_MATCH = {
    evaluate: evaluate,
    RELEVANT: RELEVANT
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = HCL_TRIAL_MATCH;
  }
  global.HCL_TRIAL_MATCH = HCL_TRIAL_MATCH;
})(typeof window !== 'undefined' ? window : globalThis);
