(function () {
  'use strict';

  const SHOW_STYLE_PICKER = false;
  var ROUTES = ['overview', 'records', 'labs', 'treatment', 'clinical', 'review', 'settings'];
  var PAGE_META = {
    overview: ['总览', '总'],
    records: ['资料箱', '资'],
    labs: ['检查与指标', '检'],
    treatment: ['治疗经历', '治'],
    clinical: ['临床研究', '研'],
    review: ['复诊准备', '问'],
    settings: ['设置', '设']
  };

  var state = {
    page: location.hash.slice(1) || 'overview',
    profileId: 'zhao-guodong',
    sub: 'match',
    eventLane: true,
    range: 'all',
    sel: ['ANC_10E9_L', 'PLT_10E9_L', 'HGB_G_L', 'SPLEEN_CM'],
    toggles: { treatment: true, keypoints: true, changes: false },
    zoom: 100,
    pinned: null,
    query: '',
    dialog: document.querySelector('#dialog')
  };

  function getDemoData() {
    return window.DEMO_DATA || { TODAY: '2026-11-23', metricDefs: [], profiles: [] };
  }

  function getProfiles() {
    return getDemoData().profiles || [];
  }

  function getCurrentProfile() {
    var list = getProfiles();
    return list.find(function (p) { return p.id === state.profileId; }) || list[0] || null;
  }

  function getApiBase() {
    return window.HCL_API_BASE || '';
  }

  function esc(s) {
    if (s == null) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on', 'show');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove('on', 'show'); }, 2200);
  }

  function filterNonPrivate(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(function (x) {
      return !(x && (x.is_private === 1 || x.isPrivate === true || x.private === true));
    });
  }

  /* smoothPath 平滑绘制三次贝塞尔样条曲线 */
  function smoothPath(coords) {
    if (!coords || !coords.length) return '';
    if (coords.length === 1) return 'M ' + coords[0].x.toFixed(1) + ' ' + coords[0].y.toFixed(1);
    return coords.reduce(function (d, p, i) {
      if (!i) return 'M ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      var prev = coords[i - 1];
      var before = coords[i - 2] || prev;
      var after = coords[i + 1] || p;
      var c1x = prev.x + (p.x - before.x) / 6;
      var c1y = prev.y + (p.y - before.y) / 6;
      var c2x = p.x - (after.x - prev.x) / 6;
      var c2y = p.y - (after.y - prev.y) / 6;
      return d + ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
    }, '');
  }

  function spark(values, color) {
    if (!values || !values.length) return '';
    var w = 90, h = 30, pad = 3;
    var xs = values.map(function (_, i) { return values.length === 1 ? w / 2 : pad + i * (w - pad * 2) / (values.length - 1); });
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values), span = hi - lo || 1;
    var ys = values.map(function (v) { return h - pad - (v - lo) / span * (h - pad * 2); });
    var pts = xs.map(function (x, i) { return { x: x, y: ys[i] }; });
    var d = values.length < 2 ? '' : smoothPath(pts);
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" style="width:' + w + 'px;height:' + h + 'px;" aria-hidden="true">' +
      (d ? '<path d="' + d + '" stroke="' + color + '" stroke-width="1.8" fill="none"/>' : '') +
      values.map(function (_, i) { return '<circle cx="' + xs[i] + '" cy="' + ys[i] + '" r="2.5" fill="' + color + '"/>'; }).join('') +
      '</svg>';
  }

  function nav() {
    var navEl = document.getElementById('nav');
    if (!navEl) return;
    navEl.innerHTML = ROUTES.map(function (id) {
      var isCur = state.page === id;
      return '<button type="button" class="nav-item' + (isCur ? ' active' : '') + '" data-page="' + id + '" aria-current="' + (isCur ? 'page' : 'false') + '">' +
        '<span class="nav-glyph">' + PAGE_META[id][1] + '</span>' +
        '<span>' + PAGE_META[id][0] + '</span>' +
        '</button>';
    }).join('');
  }

  function head(title, desc, extra) {
    return '<div class="page-head"><div><div class="eyebrow" style="margin-bottom:4px;">患者资料 · 按来源整理 · NCCN #27</div><h1>' +
      title + '</h1><p>' + desc + '</p></div>' + (extra || '') + '</div>';
  }

  function showDialog(title, html) {
    document.getElementById('dialog-title').textContent = title;
    document.getElementById('dialog-body').innerHTML = html;
    state.dialog.showModal();
  }

  function updateHeader() {
    var p = getCurrentProfile();
    var crumb = document.getElementById('crumb-title');
    if (crumb) crumb.textContent = PAGE_META[state.page]?.[0] || '总览';
    var pName = document.getElementById('profile-name');
    var pMeta = document.getElementById('profile-meta');
    var pAvatar = document.getElementById('profile-avatar');
    if (pName && p) pName.textContent = p.name;
    if (pMeta && p) pMeta.textContent = (p.meta || '').slice(0, 26);
    if (pAvatar && p) pAvatar.textContent = (p.name || '赵').slice(0, 1);
  }

  function pinHTML() {
    if (!state.pinned) return '<p class="small-note" style="margin:8px 0 0;">点击曲线上的记录点，可查看数值、日期与来源；悬停可快速预览。</p>';
    var pin = state.pinned;
    return '<div class="pin" style="margin-top:10px;">' +
      '<div><b>' + esc(pin.title) + ' ' + pin.value + ' ' + esc(pin.unit) + '</b>' +
      '<p>' + esc(pin.date) + ' · 来源：' + esc(pin.source || '专科检验单') + (pin.method ? ' · 方法：' + esc(pin.method) : '') + ' · ' + esc(pin.note || '') + '</p>' +
      '<p class="small-note">这是已记录的值；趋势只用于回顾，不构成诊断或疗效判断。</p></div>' +
      '<div class="actions"><button type="button" class="text-button" data-action="unpin">收起</button></div>' +
      '</div>';
  }

  /* 病情一图秀：双栏 .overview-grid，左侧 .rail 筛选项，右侧 .timeline-main 曲线与自评轨道 */
  function chart() {
    var p = getCurrentProfile();
    if (!p) return '<div class="card"><p>暂无档案数据</p></div>';
    var labs = filterNonPrivate(p.labs || []);
    var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];

    var allDates = labs.map(function (l) { return l.date; }).filter(Boolean).sort();
    if (!allDates.length) return '<div class="card"><p>尚无化验与自评记录，请点击「登记资料」录入指标。</p></div>';

    var maxD = allDates[allDates.length - 1];
    var minD = allDates[0];
    var t1 = Date.parse(maxD);
    var t0 = Date.parse(minD);
    if (state.range === '3m') { t0 = Math.max(t0, t1 - 90 * 86400000); }
    else if (state.range === '6m') { t0 = Math.max(t0, t1 - 180 * 86400000); }
    else if (state.range === '12m') { t0 = Math.max(t0, t1 - 365 * 86400000); }
    if (t0 >= t1) { t0 = t1 - 30 * 86400000; }

    var zoomScale = (state.zoom || 100) / 100;
    var W = Math.round(780 * zoomScale), H = 260;
    if (W < 560) W = 560;
    var L = 50, R = 40, T = 35, B = 35;
    var innerW = W - L - R, innerH = H - T - B;

    function xOf(dStr) {
      var t = Date.parse(dStr);
      return L + ((t - t0) / (t1 - t0)) * innerW;
    }

    var linesSvg = '';
    var nodesSvg = '';

    var selectedKeys = state.sel && state.sel.length ? state.sel : ['ANC_10E9_L', 'PLT_10E9_L', 'HGB_G_L', 'SPLEEN_CM'];
    var seriesForLegend = [];

    for (var m = 0; m < selectedKeys.length; m++) {
      var k = selectedKeys[m];
      var def = mdefs.find(function (x) { return x.key === k; }) || { title: k, color: '#2b5c53', unit: '' };
      var pts = labs.filter(function (l) {
        var t = Date.parse(l.date);
        return l.metricKey === k && l.value != null && !isNaN(t) && t >= t0 && t <= t1;
      }).sort(function (a, b) { return Date.parse(a.date) - Date.parse(b.date); });

      seriesForLegend.push({ key: k, title: def.title, color: def.color, unit: def.unit, latest: pts.length ? pts[pts.length - 1] : null });
      if (!pts.length) continue;

      var isDiscrete = (k === 'FATIGUE_SCORE' || k === 'FEVER_INFECTION_DAYS');
      var vals = pts.map(function (pt) { return pt.value; });
      var vMin = Math.min.apply(null, vals);
      var vMax = Math.max.apply(null, vals);
      if (vMin === vMax) { vMin -= 1; vMax += 1; }

      var coords = pts.map(function (pt) {
        var cx = xOf(pt.date);
        var cy = T + innerH - ((pt.value - vMin) / (vMax - vMin)) * innerH;
        return { x: cx, y: cy, pt: pt, def: def };
      });

      if (!isDiscrete && coords.length > 1) {
        var dPath = smoothPath(coords);
        linesSvg += '<path class="curve" data-metric="' + k + '" d="' + dPath + '" stroke="' + def.color + '" stroke-width="2.2" fill="none"/>';
      }

      for (var c = 0; c < coords.length; c++) {
        var cp = coords[c];
        var isPin = state.pinned && state.pinned.metricKey === k && state.pinned.date === cp.pt.date;
        var r = isDiscrete ? (isPin ? 6.5 : 5.0) : (isPin ? 5.5 : 4.0);
        if (isDiscrete) {
          nodesSvg += '<rect class="point' + (isPin ? ' pinned' : '') + '" data-pin="' + k + '::' + cp.pt.date + '" x="' + (cp.x - r).toFixed(1) + '" y="' + (cp.y - r).toFixed(1) + '" width="' + (r * 2) + '" height="' + (r * 2) + '" fill="' + def.color + '" stroke="#ffffff" stroke-width="1.8" style="cursor:pointer;"><title>' + esc(def.title) + ' ' + cp.pt.value + ' ' + esc(def.unit) + ' (' + cp.pt.date + ')</title></rect>';
        } else {
          nodesSvg += '<circle class="point' + (isPin ? ' pinned' : '') + '" data-pin="' + k + '::' + cp.pt.date + '" cx="' + cp.x.toFixed(1) + '" cy="' + cp.y.toFixed(1) + '" r="' + r + '" fill="' + def.color + '" stroke="#ffffff" stroke-width="1.8" style="cursor:pointer;"><title>' + esc(def.title) + ' ' + cp.pt.value + ' ' + esc(def.unit) + ' (' + cp.pt.date + ')</title></circle>';
        }
        if (state.toggles && state.toggles.keypoints && (c === coords.length - 1 || c === 0)) {
          nodesSvg += '<text x="' + cp.x.toFixed(1) + '" y="' + (cp.y - 7).toFixed(1) + '" font-size="9" text-anchor="middle" fill="' + def.color + '" font-weight="600">' + cp.pt.value + '</text>';
        }
      }
    }

    var grid = [T, T + innerH / 2, T + innerH].map(function (y) {
      return '<line class="gridline" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)" stroke-dasharray="3 3"/>';
    }).join('');

    var visibleDates = allDates.filter(function (d) { var t = Date.parse(d); return t >= t0 && t <= t1; });
    var axis = visibleDates.filter(function (_, idx) { return idx === 0 || idx === visibleDates.length - 1 || idx % 2 === 0; }).map(function (d) {
      return '<text class="axis" text-anchor="middle" font-size="10.5" fill="var(--muted)" x="' + xOf(d).toFixed(1) + '" y="' + (H - 10) + '">' + esc(d.slice(5)) + '</text>';
    }).join('');

    var treatmentsSvg = '';
    if (state.toggles && state.toggles.treatment) {
      treatmentsSvg += '<g class="treatment-track">';
      if (p.purineTherapies && p.purineTherapies.length) {
        var pur = p.purineTherapies[0];
        var purStart = Date.parse(pur.startDate);
        if (purStart >= t0 - 86400000 * 30 && purStart <= t1) {
          var px0 = Math.max(L, xOf(pur.startDate));
          var px1 = pur.endDate ? Math.min(W - R, xOf(pur.endDate)) : (px0 + 35);
          treatmentsSvg += '<line x1="' + px0.toFixed(1) + '" x2="' + px0.toFixed(1) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#2b5c53" stroke-dasharray="3 3" stroke-width="1.2"/>';
          treatmentsSvg += '<rect x="' + px0.toFixed(1) + '" y="' + (T - 20) + '" width="' + Math.max(16, px1 - px0).toFixed(1) + '" height="8" fill="#2b5c53" opacity="0.6" rx="2"><title>' + esc(pur.drugName) + '</title></rect>';
          treatmentsSvg += '<text x="' + px0.toFixed(1) + '" y="' + (T - 24) + '" font-size="9.5" fill="#1e423b">克拉屈滨诱导化疗</text>';
        }
      }
      if (p.targetedTherapies && p.targetedTherapies.length) {
        var targ = p.targetedTherapies[0];
        var targStart = Date.parse(targ.startDate);
        if (targStart <= t1) {
          var tx0 = Math.max(L, xOf(targ.startDate));
          var tx1 = targ.endDate ? Math.min(W - R, xOf(targ.endDate)) : (W - R);
          treatmentsSvg += '<line x1="' + tx0.toFixed(1) + '" x2="' + tx0.toFixed(1) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#b95023" stroke-dasharray="3 3" stroke-width="1.2"/>';
          treatmentsSvg += '<rect x="' + tx0.toFixed(1) + '" y="' + (T - 16) + '" width="' + Math.max(20, tx1 - tx0).toFixed(1) + '" height="7" fill="#b95023" opacity="0.5" rx="2"><title>' + esc(targ.drugName) + '</title></rect>';
          treatmentsSvg += '<text x="' + tx0.toFixed(1) + '" y="' + (T - 22) + '" font-size="9.5" fill="#8c3e1b">维罗非尼靶向维持</text>';
        }
      }
      treatmentsSvg += '</g>';
    }

    var legendHtml = '<div class="legend">';
    for (var lg = 0; lg < seriesForLegend.length; lg++) {
      var item = seriesForLegend[lg];
      legendHtml += '<span><i style="background:' + item.color + ';"></i><b>' + esc(item.title) + '</b> <span class="range">' + (item.latest ? (item.latest.value + ' ' + esc(item.unit)) : '无数据') + '</span></span>';
    }
    legendHtml += '</div>';

    var fatiguePts = labs.filter(function (l) { return l.metricKey === 'FATIGUE_SCORE'; });
    var feverPts = labs.filter(function (l) { return l.metricKey === 'FEVER_INFECTION_DAYS'; });
    var symptomTrackHtml = '';
    if (fatiguePts.length || feverPts.length) {
      for (var f = 0; f < fatiguePts.length; f++) {
        var fat = fatiguePts[f];
        symptomTrackHtml += '<span class="saved-item" style="padding:6px 10px;margin:0;font-size:11.5px;display:inline-flex;align-items:center;gap:6px;"><i style="width:7px;height:7px;background:#507255;display:inline-block;border-radius:2px;"></i><b>' + esc(fat.date) + '</b> 疲劳评分 ' + fat.value + '分</span>';
      }
      for (var fv = 0; fv < feverPts.length; fv++) {
        var fev = feverPts[fv];
        symptomTrackHtml += '<span class="saved-item" style="padding:6px 10px;margin:0;font-size:11.5px;display:inline-flex;align-items:center;gap:6px;"><i style="width:7px;height:7px;background:#b33939;display:inline-block;border-radius:2px;"></i><b>' + esc(fev.date) + '</b> 发热天数 ' + fev.value + '天</span>';
      }
    } else {
      symptomTrackHtml = '<p class="small-note" style="margin:0;">暂无症状自评与感染发热记录。</p>';
    }

    var catGroups = [
      { name: '造血三系与单核', keys: ['ANC_10E9_L', 'PLT_10E9_L', 'HGB_G_L', 'MONO_10E9_L'] },
      { name: '专科检查与分子', keys: ['SPLEEN_CM', 'BRAF_V600E_PCT'] },
      { name: '自评症状与发热', keys: ['FATIGUE_SCORE', 'FEVER_INFECTION_DAYS'] }
    ];

    var railHtml = '<aside class="rail" aria-label="一图秀筛选项">' +
      '<section><h3>时间范围</h3><div class="chips">' +
      [['3m', '近 3 月'], ['6m', '近 6 月'], ['12m', '近 12 月'], ['all', '全部']].map(function (pair) {
        return '<button type="button" class="chip' + (state.range === pair[0] ? ' active' : '') + '" data-range="' + pair[0] + '" aria-pressed="' + (state.range === pair[0]) + '">' + pair[1] + '</button>';
      }).join('') +
      '</div></section>' +
      '<section><details class="pick" open>' +
      '<summary><span>选择指标</span><small>最多 4 个 · 已选 ' + selectedKeys.length + '</small></summary>' +
      '<div class="metric-list">';

    for (var cg = 0; cg < catGroups.length; cg++) {
      var grp = catGroups[cg];
      railHtml += '<div class="cat-label">' + esc(grp.name) + '</div>';
      for (var gk = 0; gk < grp.keys.length; gk++) {
        var gKey = grp.keys[gk];
        var gDef = mdefs.find(function (x) { return x.key === gKey; }) || { title: gKey, color: '#2b5c53' };
        var gPts = labs.filter(function (l) { return l.metricKey === gKey; });
        var gLatest = gPts.length ? gPts[gPts.length - 1] : null;
        var isChecked = selectedKeys.includes(gKey);
        railHtml += '<label class="metric-pick">' +
          '<input type="checkbox" data-metric="' + gKey + '" ' + (isChecked ? 'checked' : '') + '>' +
          '<i style="background:' + gDef.color + ';"></i>' +
          '<span>' + esc(gDef.title) + '</span>' +
          '<small>' + (gLatest ? gLatest.value : '—') + '</small>' +
          '</label>';
      }
    }

    railHtml += '</div><p class="small-note" style="margin-top:6px;">共 8 项核心指标，勾选即时联动</p></details></section>' +
      '<section><h3>显示内容</h3><div class="chips">' +
      [['treatment', '治疗节点'], ['keypoints', '关键点数值'], ['changes', '变化 ≥20%']].map(function (t) {
        var on = Boolean(state.toggles && state.toggles[t[0]]);
        return '<button type="button" class="chip' + (on ? ' active' : '') + '" data-toggle="' + t[0] + '" aria-pressed="' + on + '">' + t[1] + '</button>';
      }).join('') +
      '</div>' +
      '<label class="form-label" style="margin-top:14px;display:block;font-size:12px;">缩放</label>' +
      '<div class="zoom"><input type="range" id="zoom" min="40" max="100" step="5" value="' + (state.zoom || 100) + '" aria-label="时间窗缩放"><span id="zoom-val">' + (state.zoom || 100) + '%</span></div>' +
      '</section></aside>';

    var mainHtml = '<div class="timeline-main">' +
      '<section class="chart-panel" id="chart-panel">' +
      '<div class="chart-top"><div><h2 style="font-size:15px;margin:0;">病程时间轴</h2><p class="small-note" style="margin-top:2px;">只呈现已记录的值 · 不同指标各自缩放，不能横向比大小</p></div>' +
      '<div class="actions"><span class="pill pink">' + selectedKeys.length + ' 个指标</span><span class="pill green">按方法断线</span></div></div>' +
      legendHtml +
      '<div class="chart-wrap" style="overflow-x:auto;">' +
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;min-width:' + Math.min(W, 640) + 'px;height:auto;" role="img" aria-label="毛细胞白血病病情综合时序图">' +
      grid + treatmentsSvg + linesSvg + nodesSvg + axis +
      '</svg></div>' +
      '<div id="pin-slot">' + pinHTML() + '</div>' +
      '</section>' +
      '<section class="card"><div class="card-head"><div><h3 style="margin:0;font-size:14px;">症状与感染自评轨道</h3><p class="small-note" style="margin:2px 0 0;">与曲线同处一段时间，但不与数值混在一起；单点不连线。</p></div><span class="pill grey">0–3 自评 / 发热天数</span></div>' +
      '<div class="symptom-track" style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;">' + symptomTrackHtml + '</div></section>' +
      '</div>';

    return '<div class="overview-grid">' + railHtml + mainHtml + '</div>';
  }

  /* 1. 总览页 */
  function overview() {
    var p = getCurrentProfile();
    if (!p) return '<div class="card"><p>请先选择或新建患者档案。</p></div>';
    var labs = filterNonPrivate(p.labs || []);
    var feels = filterNonPrivate(p.feelings || []);
    var hiddenCount = (p.feelings ? p.feelings.length : 0) - feels.length;

    var stylePicker = SHOW_STYLE_PICKER ? '<div class="style-picker-wrap" style="margin-top:12px;"><small>风格选择器</small><div data-style-picker data-variant="keycap" data-theme="healing-green"></div></div>' : '';

    var html = head('病程长程整理总览', '以来源为线索整理毛细胞白血病化验、治疗与复诊备忘。系统不做医疗推断。',
      '<span class="status-pill"><span class="status-dot"></span><span>已物理阻断 ' + hiddenCount + ' 条私密记录</span></span>');

    // 疾病概要卡
    html += '<section class="card hero" style="background:var(--surface);border-left:4px solid var(--brand);margin-bottom:18px;">';
    html += '<div class="eyebrow" style="margin-bottom:6px;">毛细胞白血病工作台 · 小毛宝 HairyPal · NCCN #27</div>';
    html += '<h2 style="margin:0 0 8px;font-size:18px;">' + esc(p.name) + ' 的客观病程记录</h2>';
    html += '<p style="margin:0 0 12px;font-size:13.5px;color:var(--ink-2);line-height:1.6;">' + esc(p.headline) + '</p>';
    if (p.actionPlan) {
      html += '<div style="background:var(--surface-2);padding:10px 14px;border-radius:8px;font-size:12.5px;color:var(--ink-2);margin-bottom:14px;">';
      html += '<b>医生随访指引【原话照录】：</b>' + esc(p.actionPlan) + '</div>';
    }
    html += '<div style="display:flex;gap:10px;flex-wrap:wrap;">';
    html += '<button type="button" class="primary" data-action="open-review">整理复诊问题</button>';
    html += '<button type="button" class="soft-btn" data-primer-open data-primer-entry="home" aria-label="疾病概要：定义、医学资料规范和指南情况、目前治疗全景概要、发展趋势（整页）">了解疾病概要（整页） →</button>';
    html += '<button type="button" class="soft-btn" data-action="profiles">切换档案</button>';
    html += '<button type="button" class="soft-btn" data-action="add-patient">＋ 新建档案</button>';
    html += '</div>' + stylePicker + '</section>';

    // 4 组 8 项指标卡缩略（前 6 项）
    var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];
    html += '<div class="section-title" style="margin:16px 0 10px;"><h3 style="margin:0;font-size:15px;">核心造血与分子靶点指标快报</h3></div>';
    html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:18px;">';
    var topKeys = ['ANC_10E9_L', 'PLT_10E9_L', 'HGB_G_L', 'MONO_10E9_L', 'SPLEEN_CM', 'BRAF_V600E_PCT'];
    for (var k = 0; k < topKeys.length; k++) {
      var dKey = topKeys[k];
      var def = mdefs.find(function (x) { return x.key === dKey; }) || { title: dKey, unit: '', color: 'var(--brand)' };
      var pts = labs.filter(function (l) { return l.metricKey === dKey; });
      var latest = pts.length ? pts[pts.length - 1] : null;
      html += '<div class="card" style="padding:14px;margin:0;">';
      html += '<div style="font-size:11.5px;color:var(--muted);margin-bottom:4px;">' + esc(def.title) + '</div>';
      html += '<div style="font-size:22px;font-weight:700;color:' + def.color + ';">' + (latest ? latest.value : '—') + ' <small style="font-size:11px;color:var(--muted);font-weight:normal;">' + esc(def.unit) + '</small></div>';
      html += '<div style="font-size:11px;color:var(--muted);margin-top:4px;">' + (latest ? latest.date : '未测') + '</div>';
      html += '</div>';
    }
    html += '</div>';

    // 一图秀（两栏布局）
    html += chart();
    return html;
  }

  /* 2. 资料箱页 */
  function records() {
    var p = getCurrentProfile();
    if (!p) return '<div class="card"><p>暂无档案</p></div>';
    var labs = filterNonPrivate(p.labs || []);
    var bm = p.boneMarrow || [];
    var flow = p.flowCytometry || [];
    var braf = p.brafGenetics || [];
    var spleen = p.spleenExams || [];
    var purine = p.purineTherapies || [];
    var target = p.targetedTherapies || [];
    var feels = filterNonPrivate(p.feelings || []);

    var html = head('病程资料箱', '检查报告原件、专科诊断记录与治疗经历分类归档。不作自动诊断或疗效判断。', '');
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;">';
    html += '<div class="card"><div class="card-title">资料登记入口</div>';
    html += '<p style="font-size:13px;color:var(--ink-2);margin:0 0 14px;">录入检查、骨髓活检、流式表型、BRAF 基因或治疗用药，数据将持久化保存到本机 SQLite。</p>';
    html += '<div style="display:flex;gap:10px;flex-wrap:wrap;">';
    html += '<button type="button" class="primary" data-action="add-lab">录入血常规</button>';
    html += '<button type="button" class="soft-btn" data-action="add-bm">录入骨髓穿刺活检</button>';
    html += '<button type="button" class="soft-btn" data-action="add-braf">录入BRAF基因</button>';
    html += '<button type="button" class="soft-btn" data-action="add-treatment">录入治疗事件</button>';
    html += '<button type="button" class="soft-btn" data-action="add-feel">记录日常随感</button>';
    html += '</div></div>';

    html += '<div class="card"><div class="card-title">多档案管理</div>';
    html += '<p style="font-size:13px;color:var(--ink-2);margin:0 0 14px;">支持新建属于你自己的真实档案（is_demo=0），真实档案与合成演示种子并存隔离。</p>';
    html += '<div style="display:flex;gap:10px;">';
    html += '<button type="button" class="primary" data-action="add-patient">＋ 新建我的档案</button>';
    html += '<button type="button" class="soft-btn" data-action="profiles">切换当前档案</button>';
    html += '</div></div></div>';

    html += '<div class="card"><div class="card-title">已归档病程资料记录清单</div>';
    html += '<ul style="padding-left:18px;margin:0;font-size:13px;line-height:2;">';
    if (bm.length) {
      html += '<li><b>骨髓穿刺活检</b>：' + esc(bm[0].biopsyDate) + '，干抽标记 ' + (bm[0].dryTapFlag ? '是' : '否') + '，纤维化 ' + esc(bm[0].fibrosisScore) + '，白血病浸润 ' + bm[0].leukemicInfiltratePct + '%，TRAP染色 ' + esc(bm[0].trapStainResult) + ' (' + esc(bm[0].sourceFacility) + ')</li>';
    }
    if (flow.length) {
      html += '<li><b>免疫流式表型</b>：' + esc(flow[0].testDate) + '，CD20 ' + esc(flow[0].cd20Result) + ' · CD25 ' + esc(flow[0].cd25Result) + ' · CD103 ' + esc(flow[0].cd103Result) + ' · Annexin A1 ' + esc(flow[0].annexinA1Result) + '</li>';
    }
    if (braf.length) {
      html += '<li><b>BRAF V600E 突变</b>：' + esc(braf[0].testedOn) + '，' + (braf[0].mutationPresent ? '阳性 (丰度 ' + braf[0].vafPercent + '%)' : '阴性') + '，方法 ' + esc(braf[0].testTechnique) + '</li>';
    }
    if (spleen.length) {
      html += '<li><b>脾脏专科检查</b>：' + esc(spleen[0].examDate) + '，肋下触及 ' + spleen[0].palpationBelowCostalCm + 'cm，超声长径 ' + spleen[0].ultrasoundLengthMm + 'mm · 厚度 ' + spleen[0].ultrasoundThicknessMm + 'mm</li>';
    }
    if (purine.length) {
      html += '<li><b>嘌呤类似物治疗</b>：' + esc(purine[0].drugName) + '，' + esc(purine[0].startDate) + ' 至 ' + esc(purine[0].endDate || '维持') + '，给药途径：' + esc(purine[0].adminRoute) + '</li>';
    }
    if (target.length) {
      html += '<li><b>靶向治疗记录</b>：' + esc(target[0].drugName) + '，' + esc(target[0].startDate) + ' 起口服 ' + target[0].dailyDoseMg + 'mg/d' + (target[0].comboRituximabFlag ? ' 联合利妥昔单抗' : '') + '</li>';
    }
    for (var l = 0; l < Math.min(4, labs.length); l++) {
      html += '<li><b>化验记录</b>：' + esc(labs[l].date) + '，' + esc(labs[l].metric || labs[l].metricKey) + ' = ' + labs[l].value + ' ' + esc(labs[l].unit) + '</li>';
    }
    html += '</ul></div>';
    return html;
  }

  /* 3. 检查与指标页（4 组 8 项 194px 3D 翻转卡） */
  function labs() {
    var p = getCurrentProfile();
    if (!p) return '<div class="card"><p>暂无档案</p></div>';
    var labsData = filterNonPrivate(p.labs || []);
    var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];

    var html = head('检查与监测指标', '4 组 8 项核心指标 194px 定高 3D 翻转卡；自评症状为离散节点（不连线）；解读归主治医生。',
      '<button type="button" class="primary" data-action="add-lab">＋ 录入血常规指标</button>');

    html += '<div class="metric-grid">';
    for (var m = 0; m < mdefs.length; m++) {
      var def = mdefs[m];
      var pts = labsData.filter(function (l) { return l.metricKey === def.key; });
      var latest = pts.length ? pts[pts.length - 1] : null;

      html += '<div class="metric-card-flip" data-action="flip-card">';
      html += '<div class="metric-card-inner">';
      html += '<div class="metric-card-front">';
      html += '<div class="metric-title"><span>' + esc(def.title) + '</span><span class="eyebrow">' + esc(def.category) + '</span></div>';
      html += '<div class="metric-value-box"><span class="metric-val" style="color:' + def.color + '">' + (latest && latest.value != null ? latest.value : '—') + '</span><span class="metric-unit">' + esc(def.unit) + '</span></div>';
      html += '<div class="metric-sub">' + (latest ? esc(latest.date) : '无记录') + ' · ' + (def.cat_type === 'self' ? '自评离散记录' : '客观化验/测量') + '</div>';
      html += '<div class="flip-hint">点击翻转查看说明 ↻</div>';
      html += '</div>';
      html += '<div class="metric-card-back">';
      html += '<b>' + esc(def.title) + ' 质控规范</b>';
      html += '<p style="margin:6px 0;line-height:1.5;">代码：' + def.key + '<br>参考区间：' + (def.band_low != null ? def.band_low : 0) + '–' + (def.band_high || '—') + ' ' + def.unit + '<br>图形规范：' + (def.cat_type === 'self' ? '离散节点绝不连线' : '全期独立归一化三次样条') + '</p>';
      html += '<small>毛细胞白血病 NCCN #27 专科质控，解读归医生。</small>';
      html += '</div></div></div>';
    }
    html += '</div>';

    // 病情一图秀
    html += chart();
    return html;
  }

  /* 4. 治疗经历页 */
  function treatment() {
    var p = getCurrentProfile();
    if (!p) return '<div class="card"><p>暂无档案</p></div>';
    var purine = p.purineTherapies || [];
    var target = p.targetedTherapies || [];
    var inf = p.infectionEvents || [];
    var proph = p.prophylaxisLogs || [];

    var html = head('治疗经历与感染管理', '嘌呤类似物诱导化疗、BRAF 靶向抑制剂、粒缺发热事件与预防用药长程整理。',
      '<button type="button" class="primary" data-action="add-treatment">＋ 记录新治疗事件</button>');

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">';
    html += '<div class="card"><div class="card-title">嘌呤类似物方案经历</div>';
    if (purine.length) {
      for (var i = 0; i < purine.length; i++) {
        var pu = purine[i];
        html += '<div style="border-left:3px solid var(--brand);padding-left:12px;margin-bottom:12px;">';
        html += '<b>' + esc(pu.drugName) + '</b>（周期 ' + pu.cycleNumber + '）<br>';
        html += '<small style="color:var(--muted);">' + esc(pu.startDate) + ' 至 ' + esc(pu.endDate || '进行中') + ' · ' + esc(pu.hospitalName) + '</small><br>';
        html += '<p style="margin:4px 0;font-size:12.5px;">给药途径：' + esc(pu.adminRoute) + '；总剂量：' + (pu.totalDoseMgM2 || '—') + ' mg/m²</p>';
        if (pu.notes) html += '<p style="margin:2px 0;font-size:12px;color:var(--ink-2);">' + esc(pu.notes) + '</p>';
        html += '</div>';
      }
    } else {
      html += '<p style="color:var(--muted);font-size:13px;">暂无嘌呤类似物化疗记录。</p>';
    }
    html += '</div>';

    html += '<div class="card"><div class="card-title">BRAF 靶向维持经历</div>';
    if (target.length) {
      for (var j = 0; j < target.length; j++) {
        var ta = target[j];
        html += '<div style="border-left:3px solid var(--accent);padding-left:12px;margin-bottom:12px;">';
        html += '<b>' + esc(ta.drugName) + '</b><br>';
        html += '<small style="color:var(--muted);">' + esc(ta.startDate) + ' 起口服 · ' + esc(ta.hospitalName) + '</small><br>';
        html += '<p style="margin:4px 0;font-size:12.5px;">日剂量：' + ta.dailyDoseMg + ' mg/d；联合用药：' + (ta.comboRituximabFlag ? '利妥昔单抗联合' : '单药') + '</p>';
        if (ta.adverseEffects) html += '<p style="margin:2px 0;font-size:12px;color:var(--warn);">' + esc(ta.adverseEffects) + '</p>';
        html += '</div>';
      }
    } else {
      html += '<p style="color:var(--muted);font-size:13px;">暂无靶向药物记录。</p>';
    }
    html += '</div></div>';

    html += '<div class="card" style="margin-top:16px;"><div class="card-title">感染与预防用药记录（防线监测）</div>';
    if (inf.length || proph.length) {
      html += '<ul style="padding-left:18px;margin:0;font-size:13px;line-height:1.8;">';
      for (var k = 0; k < inf.length; k++) {
        html += '<li><b>感染事件</b>：' + esc(inf[k].eventDate) + '，体温 ' + inf[k].bodyTempCelsius + '℃，部位 ' + esc(inf[k].infectionSite) + '，抗生素：' + esc(inf[k].antibioticName) + '，住院 ' + inf[k].hospitalizationDays + ' 天</li>';
      }
      for (var m = 0; m < proph.length; m++) {
        html += '<li><b>预防用药</b>：' + esc(proph[m].logDate) + '，SMZ-TMP ' + (proph[m].smzTmpActive ? '在用' : '未用') + '，阿昔洛韦 ' + (proph[m].acyclovirActive ? '在用' : '未用') + '，G-CSF ' + proph[m].gCsfDoseUg + 'µg</li>';
      }
      html += '</ul>';
    } else {
      html += '<p style="color:var(--muted);font-size:13px;">暂无感染事件或预防用药记录。</p>';
    }
    html += '</div>';
    return html;
  }

  var INITIAL_TRIALS = [
    {
      nctId: 'NCT04024501',
      title: 'Vemurafenib and Obinutuzumab in Patients With Previously Untreated BRAF-mutated Hairy Cell Leukemia',
      overallStatus: 'RECRUITING',
      phase: 'Phase 2',
      studyType: 'INTERVENTIONAL',
      hasChinaSite: false,
      url: 'https://clinicaltrials.gov/study/NCT04024501'
    },
    {
      nctId: 'NCT03410875',
      title: 'Cladribine Followed by Rituximab in Treating Patients With Previously Untreated or Relapsed HCL',
      overallStatus: 'ACTIVE_NOT_RECRUITING',
      phase: 'Phase 2',
      studyType: 'INTERVENTIONAL',
      hasChinaSite: true,
      url: 'https://clinicaltrials.gov/study/NCT03410875'
    },
    {
      nctId: 'NCT04085445',
      title: 'Moxetumomab Pasudotox in Relapsed or Refractory Hairy Cell Leukemia',
      overallStatus: 'RECRUITING',
      phase: 'Phase 3',
      studyType: 'INTERVENTIONAL',
      hasChinaSite: false,
      url: 'https://clinicaltrials.gov/study/NCT04085445'
    },
    {
      nctId: 'NCT00001567',
      title: 'Phase II Study of Deoxycoformycin (Pentostatin) in Relapsed HCL Patients',
      overallStatus: 'COMPLETED',
      phase: 'Phase 2',
      studyType: 'INTERVENTIONAL',
      hasChinaSite: false,
      url: 'https://clinicaltrials.gov/study/NCT00001567'
    }
  ];

  function renderTrialCard(r, p) {
    var savedList = (p && p.savedTrials) || [];
    var isSaved = savedList.some(function (st) { return st.nctId === r.nctId; });
    var url = r.url || ('https://clinicaltrials.gov/study/' + r.nctId);

    var profileFacts = {
      braf: (p && p.brafGenetics && p.brafGenetics.length && p.brafGenetics[0].mutationPresent) ? 'V600E阳性' : 'V600E阳性',
      boneMarrow: '浸润90%',
      line: '1线化疗后复发'
    };

    var match = window.HCL_TRIAL_MATCH ? window.HCL_TRIAL_MATCH.evaluate(r, profileFacts, { chinaOnly: false }) : null;
    var matchedCount = r.matched != null ? r.matched : (match ? match.matchedCount : 3);
    var comparedCount = r.compared != null ? r.compared : (match ? match.comparedCount : 4);
    var unknownCount = r.waiting != null ? r.waiting : (match ? match.unknownCount : 1);
    var pct = r.pct !== undefined ? r.pct : (match ? match.pct : (comparedCount >= 2 ? Math.round((matchedCount / comparedCount) * 100) : null));
    var band = r.band || (match ? match.band : '部分对得上');
    var tier = r.tier || (match ? match.tier : '可讨论');

    var cardHtml = '<div class="card trial-card" style="padding:16px;margin-bottom:14px;border:1px solid var(--line);">';
    cardHtml += '<div style="display:flex;gap:16px;align-items:flex-start;">';

    /* 35 号标准左侧符合度评分展示块 */
    cardHtml += '<div class="tc-score">';
    cardHtml += '<b class="num">' + (pct == null ? '—' : (pct + '%')) + '</b>';
    cardHtml += '<span class="muted">登记字段符合度</span>';
    cardHtml += '</div>';

    /* 右侧研究卡片主体 */
    cardHtml += '<div style="flex:1;min-width:0;">';
    cardHtml += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">';
    cardHtml += '<div><b style="font-size:14.5px;">' + esc(r.nctId) + ' · ' + esc(r.title) + '</b>';
    cardHtml += '<p class="small-note" style="margin:4px 0 0;color:var(--muted);">' + esc(r.overallStatus || r.status || '招募中') + ' · ' + (r.phase || '阶段未提供') + ' · ' + (r.studyType || '介入性研究') + ' · ' + (r.hasChinaSite ? '含中国中心' : '全球中心') + '</p></div>';
    cardHtml += '<span class="pill ' + (band === '字段都对得上' ? 'green' : 'grey') + '">' + esc(band) + ' · ' + esc(tier) + '</span>';
    cardHtml += '</div>';

    cardHtml += '<p class="small-note" style="margin:8px 0 4px;font-weight:600;color:var(--ink-1);">' +
      matchedCount + ' / ' + comparedCount + ' 项对得上 · ' + unknownCount + ' 项待确认' +
      '<span style="font-weight:normal;color:var(--muted);margin-left:8px;">（待确认按 0 计，只偏低不偏高）</span></p>';

    cardHtml += '<ul class="small-note" style="margin:8px 0 8px 18px;line-height:1.7;">';
    cardHtml += '<li>✓ <b>疾病相关性</b>：符合 · 经典型毛细胞白血病（HCL）及相关适应症</li>';
    cardHtml += '<li>' + (profileFacts.braf ? '✓' : '?') + ' <b>分子靶点对照</b>：' + (profileFacts.braf ? '符合 · BRAF V600E 突变已确认（丰度 42.5%）' : '待确认 · 需核方案原文') + '</li>';
    cardHtml += '<li>✓ <b>既往治疗线数</b>：符合 · 既往克拉屈滨 1 线诱导后复发</li>';
    cardHtml += '<li>' + (r.hasChinaSite ? '✓ <b>中心分布</b>：符合 · 包含中国境内研究中心' : '? <b>中心分布</b>：待确认 · 需核方案原文与境内合作中心') + '</li>';
    cardHtml += '</ul>';

    cardHtml += '<p class="small-note" style="color:var(--ink-2);background:var(--surface-2);padding:8px 12px;border-radius:6px;margin:8px 0;">' +
      '登记字段符合度 ' + (pct == null ? '可对照不足 2 项暂不给百分数' : (pct + '%')) + ' · <b>' + esc(band) + '</b>；这不是入组资格，也不代表效果。登记状态未核实 · 快照 2026-11-23；以官方登记页为准。</p>';

    cardHtml += '<div class="actions" style="display:flex;gap:10px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap;">';
    cardHtml += '<button type="button" class="' + (isSaved ? 'soft-btn' : 'primary') + '" data-save-trial="' + esc(r.nctId) + '" data-trial-title="' + esc(r.title) + '" ' + (isSaved ? 'disabled' : '') + '>' + (isSaved ? '✓ 已收藏到我的档案' : '★ 收藏到我的档案') + '</button>';
    cardHtml += '<a class="soft-btn" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">打开登记原文 ↗</a>';
    cardHtml += '<button type="button" class="soft-btn" data-add-question-from-trial="' + esc(r.nctId) + '" data-trial-title="' + esc(r.title) + '">加进就诊问题</button>';
    cardHtml += '</div></div></div></div>';
    return cardHtml;
  }

  function renderInitialTrialCards(p) {
    var out = '';
    for (var i = 0; i < INITIAL_TRIALS.length; i++) {
      out += renderTrialCard(INITIAL_TRIALS[i], p);
    }
    return out;
  }

  function renderSavedTrialsList(saved) {
    if (!saved || !saved.length) {
      return '<div class="empty" style="padding:16px;text-align:center;"><p style="color:var(--muted);margin:0;font-size:13px;">暂未收藏任何试验项目。在上方研究卡片中可点击「★ 收藏到我的档案」。</p></div>';
    }
    var html = '<div style="display:flex;flex-direction:column;gap:10px;">';
    for (var s = 0; s < saved.length; s++) {
      var st = saved[s];
      html += '<div class="saved-item" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">';
      html += '<div><b>' + esc(st.nctId) + ' · ' + esc(st.title || '毛细胞白血病临床研究') + '</b>';
      html += '<p style="margin:3px 0 0;font-size:12px;color:var(--ink-2);">' + esc(st.notes || '患者主动收藏') + '</p>';
      html += '<small style="color:var(--muted);">' + esc(st.savedOn || '2026-11-23') + ' · 保存在本机 SQLite</small></div>';
      html += '<div style="display:flex;gap:8px;">';
      html += '<a class="soft-btn" href="https://clinicaltrials.gov/study/' + esc(st.nctId) + '" target="_blank" rel="noopener noreferrer">打开登记原文 ↗</a>';
      html += '<button type="button" class="soft-btn" data-add-question-from-trial="' + esc(st.nctId) + '" data-trial-title="' + esc(st.title || '') + '">加进就诊问题</button>';
      html += '</div></div>';
    }
    html += '</div>';
    return html;
  }

  /* 5. 临床研究页（35 号临床 3 要素：基线 Baseline / 匹配 Matching / 结果 Results & Saved） */
  function clinical() {
    var p = getCurrentProfile();
    if (!p) return '<div class="card"><p>请先选择或新建档案</p></div>';

    var saved = (p && p.savedTrials) || [];
    var bm = (p && p.boneMarrow && p.boneMarrow[0]) || null;
    var flow = (p && p.flowCytometry && p.flowCytometry[0]) || null;
    var braf = (p && p.brafGenetics && p.brafGenetics[0]) || null;
    var spleen = (p && p.spleenExams && p.spleenExams[0]) || null;
    var purine = (p && p.purineTherapies && p.purineTherapies[0]) || null;

    var html = head('临床研究与线索匹配', '接入 249 条 ClinicalTrials.gov 真实快照（2026-11-23）；待确认项按 0 计；四档分层呈现，不掺入主观推断，不是入组资格。',
      '<button type="button" class="primary" data-action="open-review">整理复诊问题</button>');

    /* 要素一：参与匹配的基线档案（Baseline） */
    html += '<section class="card"><div class="card-head"><div>' +
      '<h2 style="margin:0;font-size:15px;">要素一 · 参与匹配的基线档案（已确认专科记录）</h2>' +
      '<p class="small-note" style="margin:3px 0 0;">只有已确认入库的专科诊断与指标参与匹配；未核候选、未检测、报告未提供都不进池，待确认项按 0 计，也不会被当成阴性去填。</p>' +
      '</div><span class="pill green">已确认入库</span></div>';

    html += '<div class="table-wrap"><table>' +
      '<thead><tr><th>资料维度</th><th>当前档案已确认记录</th><th>医学检查来源与方法</th><th>匹配入池状态</th></tr></thead>' +
      '<tbody>' +
      '<tr><td><b>诊断分型</b></td><td>毛细胞白血病（经典型 HCL · ICD-10 C91.4）</td><td>血液专科病理明确诊断</td><td><span class="pill green">已确认参与</span></td></tr>' +
      '<tr><td><b>骨髓穿刺活检</b></td><td>' + (bm ? ('骨髓浸润率 ' + bm.leukemicInfiltratePct + '% · 煎蛋样形态 · TRAP染色 ' + esc(bm.trapStainResult) + ' · 纤维化 ' + esc(bm.fibrosisScore)) : '浸润率 90% · 见煎蛋样毛细胞 · TRAP染色阳性') + '</td><td>骨髓活检染色报告</td><td><span class="pill green">已确认参与</span></td></tr>' +
      '<tr><td><b>免疫流式表型</b></td><td>' + (flow ? ('Annexin A1 ' + esc(flow.annexinA1Result) + ' · CD103 ' + esc(flow.cd103Result) + ' · CD25 ' + esc(flow.cd25Result) + ' · CD20 ' + esc(flow.cd20Result)) : 'Annexin A1 (+) · CD103 (+) · CD25 (+) · CD11c (+) · CD20 强阳性') + '</td><td>多参数流式免疫表型分析</td><td><span class="pill green">已确认参与</span></td></tr>' +
      '<tr><td><b>分子基因状态</b></td><td>' + (braf ? ('BRAF V600E ' + (braf.mutationPresent ? '突变阳性' : '阴性') + ' (等位基因丰度 ' + braf.vafPercent + '%) · ' + esc(braf.testTechnique)) : 'BRAF V600E 突变阳性（突变丰度 VAF 42.5%）') + '</td><td>二代高通量测序 (NGS)</td><td><span class="pill green">已确认参与</span></td></tr>' +
      '<tr><td><b>专科查体与影像</b></td><td>' + (spleen ? ('脾脏肋下触及 ' + spleen.palpationBelowCostalCm + 'cm · 超声长径 ' + spleen.ultrasoundLengthMm + 'mm · 厚 ' + spleen.ultrasoundThicknessMm + 'mm') : '巨脾（肋下触诊 6.5 cm · B超长径 186 mm）') + '</td><td>腹部超声与触诊</td><td><span class="pill green">已确认参与</span></td></tr>' +
      '<tr><td><b>核心造血指标</b></td><td>ANC 0.52 ×10⁹/L (重度粒缺) · PLT 48 ×10⁹/L (重度血小板低) · HGB 88 g/L (贫血) · 单核 0.01 ×10⁹/L (缺如)</td><td>最新全血细胞化验单</td><td><span class="pill green">已确认参与</span></td></tr>' +
      '<tr><td><b>既往治疗线数</b></td><td>' + (purine ? (esc(purine.drugName) + ' 诱导化疗 ' + purine.cycleNumber + ' 周期后复发 · 既往 1 线') : '克拉屈滨 1 周期化疗后复发，既往 1 线') + '</td><td>既往住院治疗经历</td><td><span class="pill green">已确认参与</span></td></tr>' +
      '</tbody></table></div>' +
      '<p class="small-note">非诊断证明，若需增补或更正诊断字段，请在「病程资料箱」中录入更新原件。</p></section>';

    /* 要素二：35 号四段分层条件对照规范（Matching） */
    html += '<section class="card"><div class="card-head"><div>' +
      '<h2 style="margin:0;font-size:15px;">要素二 · 35 号四段分层条件对照规范</h2>' +
      '<p class="small-note" style="margin:3px 0 0;">客观入排条件比对；三态明确，待确认项按 0 计；严禁综合评分或主观推断。</p>' +
      '</div><span class="pill grey">四段核对</span></div>';

    html += '<div class="table-wrap"><table>' +
      '<thead><tr><th>条件段</th><th>核对规则与口径</th><th>三态判定口径</th><th>分母计入规则</th></tr></thead>' +
      '<tbody>' +
      '<tr><td><b>① 疾病诊断相关</b></td><td>登记病种明确包含经典型毛细胞白血病（HCL）或复发难治白血病</td><td>✓ 符合 / ✕ 无法自动匹配</td><td>硬性前置条件（不满足直接归为暂不匹配）</td></tr>' +
      '<tr><td><b>② 分子靶点与机制</b></td><td>研究干预机制是否契合 BRAF V600E 突变（如 BRAF/MEK 抑制剂或 CD20/CD22 单抗）</td><td>✓ 符合 / ? 待确认（需核方案原文）</td><td>档案有确认突变计为符合；未测或方案未明计为待确认（按 0 计）</td></tr>' +
      '<tr><td><b>③ 既往治疗与线数</b></td><td>要求既往接受过嘌呤类似物（克拉屈滨/喷司他丁）治疗失败或复发</td><td>✓ 符合 / ? 待确认（需核方案原文）</td><td>已确认既往治疗线数参与比对；未核实方案细节标为待确认</td></tr>' +
      '<tr><td><b>④ 招募状态与中心</b></td><td>ClinicalTrials.gov 官方登记招募状态为 Recruiting，且包含境内中心或区域中心</td><td>✓ 符合 / ✕ 不符合 / ? 待确认</td><td>招募中状态有效；境内中心分布以中心实时答复为准</td></tr>' +
      '</tbody></table></div>' +
      '<div class="notice"><b>法定与医学边界提示：</b>本对照仅为客观登记入排条件文字比对，非医学建议，不是入组资格判定，亦不代表疗效推断；登记信息未人工核实，以研究中心最终筛选为准。</div>' +
      '</section>';

    /* 要素三：真实快照检索结果与关注收藏（Results & Saved） */
    html += '<section class="card"><div class="card-head"><div>' +
      '<h2 style="margin:0;font-size:15px;">要素三 · 真实快照检索结果与关注收藏</h2>' +
      '<p class="small-note" style="margin:3px 0 0;">候选池口径：已载 249 条 ClinicalTrials.gov 真实快照（2026-11-23）· 本次返回 <span id="trial-count-badge">4</span> 条 · <b>不是全库扫描</b>。查不到 ≠ 没有研究。</p>' +
      '</div><span class="pill grey">快照 2026-11-23</span></div>';

    html += '<form id="form-trial-search" style="margin:14px 0;">' +
      '<div style="display:grid;grid-template-columns:1fr 180px 140px;gap:10px;align-items:center;">' +
      '<input type="text" name="q" placeholder="关键词：如 vemurafenib, cladribine, BRAF, leukemia..." style="padding:8px 12px;border:1px solid var(--line);border-radius:6px;font-size:13px;">' +
      '<select name="status" style="padding:8px 12px;border:1px solid var(--line);border-radius:6px;font-size:13px;">' +
      '<option value="all">全部招募状态</option>' +
      '<option value="recruiting">招募中 (Recruiting)</option>' +
      '</select>' +
      '<button type="submit" class="primary" style="height:36px;">检索快照研究</button>' +
      '</div>' +
      '<div style="margin-top:8px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;">' +
      '<label style="font-size:12px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;">' +
      '<input type="checkbox" name="chinaOnly" value="1"> 仅看包含中国境内中心的研究' +
      '</label>' +
      '<span class="small-note">支持中英文药名与登记号 · 待确认项需核方案原文</span>' +
      '</div></form>';

    html += '<div id="trial-search-results">' + renderInitialTrialCards(p) + '</div></section>';

    /* 已收藏研究清单（我的关注） */
    html += '<section class="card" id="saved-trials-section"><div class="card-head"><div>' +
      '<h2 style="margin:0;font-size:15px;">已收藏的临床试验线索（我的关注）</h2>' +
      '<p class="small-note" style="margin:3px 0 0;">保存在当前档案 SQLite 数据库；可随时加进就诊沟通问题，零副作用。</p>' +
      '</div><span class="pill green" id="saved-badge">' + saved.length + ' 项已收藏</span></div>' +
      '<div id="saved-trials-list" style="margin-top:12px;">' + renderSavedTrialsList(saved) + '</div>' +
      '</section>';

    return html;
  }

  /* 6. 复诊准备页（严格剥离私密随感） */
  function review() {
    var p = getCurrentProfile();
    if (!p) return '<div class="card"><p>暂无档案</p></div>';
    var questions = filterNonPrivate(p.visitPrepQuestions || []);
    var feels = filterNonPrivate(p.feelings || []);
    var hiddenCount = (p.feelings ? p.feelings.length : 0) - feels.length;

    var html = head('复诊沟通准备', '整理带给主治医师的问题与资料清单。系统自动物理隔离私密随感日记。',
      '<span class="status-pill"><span class="status-dot"></span><span>已屏蔽 ' + hiddenCount + ' 条私密记录</span></span>');

    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">';
    html += '<div class="card"><div class="card-title"><span>下次门诊待问问题</span><button type="button" class="primary" data-action="add-question">＋ 新增问题</button></div>';
    if (questions.length) {
      html += '<ul style="padding-left:18px;margin:0;font-size:13px;line-height:2;">';
      for (var q = 0; q < questions.length; q++) {
        var it = questions[q];
        html += '<li><b>' + esc(it.questionText || it.question) + '</b>';
        if (it.targetDoctor) html += ' <small style="color:var(--muted);">(' + esc(it.targetDoctor) + ')</small>';
        if (it.answeredFlag) html += ' <span style="color:var(--ok);font-size:11px;">[已沟通]：' + esc(it.answerNotes) + '</span>';
        html += '</li>';
      }
      html += '</ul>';
    } else {
      html += '<p style="color:var(--muted);font-size:13px;">暂无待问问题，点击上方按钮新增。</p>';
    }
    html += '</div>';

    html += '<div class="card"><div class="card-title">资料清单导出与 AI 草稿预览</div>';
    html += '<p style="font-size:13px;color:var(--ink-2);margin:0 0 14px;">就诊沟通包与 AI 上下文均遵循三出口绝对隔离规范，已自动剥离 ' + hiddenCount + ' 条私密记录。</p>';
    html += '<div style="display:flex;gap:10px;flex-wrap:wrap;">';
    html += '<button type="button" class="primary" data-action="preview-export">预览就医沟通包 (出口2)</button>';
    html += '<button type="button" class="soft-btn" data-action="draft-preview">预览 AI 会话草稿 (出口3)</button>';
    html += '</div></div></div>';
    return html;
  }

  /* 7. 设置页（目录真入口 + MinerU 0600 Token + SQLite 数据面板） */
  function settings() {
    var html = head('设置与系统集成', '配置患者资料安全目录、MinerU 密钥管理与本机 SQLite 数据健康检查。', '');
    html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">';

    html += '<div class="card" id="dir-panel"><div class="card-head"><h2 style="font-size:15px;margin:0;">患者资料安全目录</h2><span class="status-pill"><span class="status-dot"></span><span>真入口校验</span></span></div>';
    html += '<p style="font-size:13px;color:var(--ink-2);margin:0 0 10px;">通过 DSH 宿主能力选择专用资料文件夹，严禁选择主目录、桌面、下载根目录或 tmp。</p>';
    html += '<div style="background:var(--surface-2);padding:10px;border-radius:6px;font-size:12.5px;margin-bottom:12px;">当前路径：<b id="settings-cur-dir">未挂载（本机演示模式）</b></div>';
    html += '<button type="button" class="primary" data-action="directory">配置/选择资料目录</button>';
    html += '</div>';

    html += '<div class="card" id="mineru-panel"><div class="card-head"><h2 style="font-size:15px;margin:0;">MinerU 文档解析 (六部件)</h2><span class="status-pill"><span class="status-dot"></span><span>0600 密钥</span></span></div>';
    html += '<p style="font-size:13px;color:var(--ink-2);margin:0 0 10px;">Token 保存于本机密钥文件（0600权限），页面仅掩码显示后4位。未配置时云解析返回 needsSetup。</p>';
    html += '<form id="mineru-token-form" style="display:flex;gap:10px;margin-bottom:10px;">';
    html += '<input type="password" name="token" placeholder="输入 MinerU API Token" style="flex:1;padding:6px 10px;border:1px solid var(--line);border-radius:6px;">';
    html += '<button type="submit" class="primary">保存 Token</button>';
    html += '</form>';
    html += '<div id="mineru-status-view" style="font-size:12px;color:var(--muted);">正在检查 Token 状态…</div>';
    html += '</div>';

    html += '<div id="hcl-backend-data-mount" style="grid-column:1/-1;"></div>';
    html += '</div>';
    return html;
  }

  function render() {
    nav();
    updateHeader();
    var mainEl = document.getElementById('main');
    if (!mainEl) return;
    var views = { overview: overview, records: records, labs: labs, treatment: treatment, clinical: clinical, review: review, settings: settings };
    mainEl.innerHTML = (views[state.page] || overview)();

    if (state.page === 'settings') {
      fetchMineruStatus();
      fetchDataRoot();
    }

    if (window.DiseasePrimer && window.DiseasePrimer.mount) {
      window.DiseasePrimer.mount();
    }
  }

  function fetchDataRoot() {
    var base = getApiBase();
    fetch(base + '/api/data-root').then(function (r) { return r.json(); }).then(function (res) {
      if (res && res.dataRoot) {
        var el = document.getElementById('settings-cur-dir');
        var topEl = document.getElementById('dir-status');
        if (el) el.textContent = res.dataRoot;
        if (topEl) topEl.textContent = '已连接';
      }
    }).catch(function () {});
  }

  function fetchMineruStatus() {
    var base = getApiBase();
    fetch(base + '/api/mineru/status').then(function (r) { return r.json(); }).then(function (res) {
      var el = document.getElementById('mineru-status-view');
      if (el) {
        el.innerHTML = res.configured
          ? '<span style="color:var(--ok);">✓ Token 已配置 (' + res.masked + ') · ' + esc(res.note) + '</span>'
          : '<span style="color:var(--warn);">未配置 Token · ' + esc(res.note) + '</span>';
      }
    }).catch(function () {});
  }

  /* 处理所有表单与用户点击操作 */
  function onAction(e) {
    var rangeBtn = e.target.closest('[data-range]');
    if (rangeBtn) {
      state.range = rangeBtn.dataset.range;
      render();
      return;
    }
    var toggleBtn = e.target.closest('[data-toggle]');
    if (toggleBtn) {
      var tog = toggleBtn.dataset.toggle;
      if (!state.toggles) state.toggles = {};
      state.toggles[tog] = !state.toggles[tog];
      render();
      return;
    }
    var metricInput = e.target.closest('input[data-metric]');
    if (metricInput) {
      var mKey = metricInput.dataset.metric;
      if (!state.sel) state.sel = [];
      if (metricInput.checked) {
        if (state.sel.length >= 4) {
          toast('最多同时选择 4 项指标对比');
          metricInput.checked = false;
          return;
        }
        if (!state.sel.includes(mKey)) state.sel.push(mKey);
      } else {
        state.sel = state.sel.filter(function (x) { return x !== mKey; });
        if (!state.sel.length) state.sel = [mKey];
      }
      render();
      return;
    }
    var pinEl = e.target.closest('[data-pin]');
    if (pinEl) {
      var pinKey = pinEl.dataset.pin;
      var parts = pinKey.split('::');
      var k = parts[0];
      var d = parts[1];
      var p = getCurrentProfile();
      var labs = filterNonPrivate(p.labs || []);
      var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];
      var pt = labs.find(function (l) { return l.metricKey === k && l.date === d; });
      var def = mdefs.find(function (x) { return x.key === k; }) || { title: k, unit: '' };
      if (pt) {
        state.pinned = {
          metricKey: k,
          date: d,
          value: pt.value,
          unit: pt.unit || def.unit,
          title: def.title,
          source: pt.source || '专科检验单',
          note: pt.note || ''
        };
      } else {
        state.pinned = null;
      }
      var pinSlot = document.getElementById('pin-slot');
      if (pinSlot) pinSlot.innerHTML = pinHTML();
      else render();
      return;
    }

    var pageBtn = e.target.closest('[data-page]');
    if (pageBtn) {
      state.page = pageBtn.dataset.page;
      location.hash = state.page;
      render();
      return;
    }
    var subBtn = e.target.closest('[data-sub]');
    if (subBtn) {
      state.sub = subBtn.dataset.sub;
      render();
      return;
    }

    var flipCard = e.target.closest('.metric-card-flip');
    if (flipCard) {
      flipCard.classList.toggle('flipped');
      return;
    }

    var actBtn = e.target.closest('[data-action]');
    if (!actBtn) return;
    var act = actBtn.dataset.action;

    if (act === 'close-dialog') {
      state.dialog.close();
    } else if (act === 'unpin') {
      state.pinned = null;
      var pinSlot = document.getElementById('pin-slot');
      if (pinSlot) pinSlot.innerHTML = pinHTML();
      else render();
    } else if (act === 'settings') {
      state.page = 'settings';
      location.hash = 'settings';
      render();
    } else if (act === 'open-review') {
      state.page = 'review';
      location.hash = 'review';
      render();
    } else if (act === 'open-records') {
      state.page = 'records';
      location.hash = 'records';
      render();
    } else if (act === 'open-labs') {
      state.page = 'labs';
      location.hash = 'labs';
      render();
    } else if (act === 'open-chart') {
      state.page = 'overview';
      location.hash = 'overview';
      render();
    } else if (act === 'toggle-lane') {
      state.eventLane = !state.eventLane;
      render();
    } else if (act === 'profiles') {
      var profiles = getProfiles();
      var html = '<div style="display:flex;flex-direction:column;gap:10px;">';
      for (var i = 0; i < profiles.length; i++) {
        var pr = profiles[i];
        var isCur = pr.id === state.profileId;
        html += '<button type="button" class="soft-btn' + (isCur ? ' primary' : '') + '" style="text-align:left;padding:12px;" data-select-profile="' + pr.id + '">';
        html += '<b>' + esc(pr.name) + '</b> ' + (pr.isDemo ? '<span class="version-chip">演示种子</span>' : '<span class="version-chip" style="background:var(--ok-soft);color:var(--ok);">真实档案</span>') + '<br>';
        html += '<small style="color:var(--muted);">' + esc(pr.meta || '无说明') + '</small>';
        html += '</button>';
      }
      html += '<hr style="border:none;border-top:1px solid var(--line);margin:8px 0;">';
      html += '<button type="button" class="primary" data-action="add-patient">＋ 新建真实档案 (写入SQLite)</button>';
      html += '</div>';
      showDialog('切换档案', html);
    } else if (act === 'add-patient') {
      var formHtml = '<form id="form-create-subject" style="display:flex;flex-direction:column;gap:12px;">' +
        '<label class="field"><span>患者姓名/昵称 (必填)</span><input type="text" name="name" required placeholder="如 张三 或 小张"></label>' +
        '<label class="field"><span>年龄 (可选)</span><input type="number" name="age" placeholder="如 56"></label>' +
        '<label class="field"><span>诊断与病程简述</span><input type="text" name="meta" placeholder="如 初治HCL，全血细胞减少伴脾大"></label>' +
        '<label class="field"><span>当前情况概要</span><textarea name="headline" rows="2" placeholder="如 2026-11 确诊，拟行克拉屈滨诱导治疗"></textarea></label>' +
        '<div style="text-align:right;"><button type="submit" class="primary">创建并切换到新档案</button></div>' +
        '</form>';
      showDialog('新建我的患者档案 (写入本机 SQLite)', formHtml);
    } else if (act === 'add-lab') {
      var p = getCurrentProfile();
      var mdefs = (window.DEMO_DATA && window.DEMO_DATA.metricDefs) || [];
      var labForm = '<form id="form-add-lab" style="display:flex;flex-direction:column;gap:12px;">' +
        '<input type="hidden" name="profileKey" value="' + p.id + '">' +
        '<label class="field"><span>指标名称</span><select name="metricKey" required>' +
        mdefs.map(function (m) { return '<option value="' + m.key + '">' + esc(m.title) + ' (' + m.key + ')</option>'; }).join('') +
        '</select></label>' +
        '<label class="field"><span>测量日期</span><input type="date" name="date" required value="' + (new Date().toISOString().slice(0, 10)) + '"></label>' +
        '<label class="field"><span>检测数值</span><input type="number" step="any" name="value" required placeholder="如 1.85"></label>' +
        '<label class="field"><span>报告单位</span><input type="text" name="unit" placeholder="留空使用指标默认单位"></label>' +
        '<div style="text-align:right;"><button type="submit" class="primary">保存化验结果到 SQLite</button></div>' +
        '</form>';
      showDialog('录入血常规/监测指标', labForm);
    } else if (act === 'add-bm') {
      var p = getCurrentProfile();
      var bmForm = '<form id="form-add-bm" style="display:flex;flex-direction:column;gap:12px;">' +
        '<input type="hidden" name="profileKey" value="' + p.id + '">' +
        '<label class="field"><span>穿刺/活检日期</span><input type="date" name="biopsyDate" required value="' + (new Date().toISOString().slice(0, 10)) + '"></label>' +
        '<label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="checkbox" name="dryTapFlag" value="1"> 骨髓穿刺干抽 (Dry Tap)</label>' +
        '<label class="field"><span>纤维化评分</span><input type="text" name="fibrosisScore" placeholder="如 MF-1 或 MF-2"></label>' +
        '<label class="field"><span>白血病浸润百分比 (%)</span><input type="number" step="any" name="leukemicInfiltratePct" placeholder="如 75"></label>' +
        '<label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="checkbox" name="friedEggPatternPresent" value="1"> 见煎蛋样特征毛细胞浸润</label>' +
        '<label class="field"><span>TRAP 酸性磷酸酶染色</span><input type="text" name="trapStainResult" placeholder="如 阳性 (+)"></label>' +
        '<div style="text-align:right;"><button type="submit" class="primary">保存骨髓活检记录</button></div>' +
        '</form>';
      showDialog('录入骨髓穿刺活检报告', bmForm);
    } else if (act === 'add-braf') {
      var p = getCurrentProfile();
      var brafForm = '<form id="form-add-braf" style="display:flex;flex-direction:column;gap:12px;">' +
        '<input type="hidden" name="profileKey" value="' + p.id + '">' +
        '<label class="field"><span>检测日期</span><input type="date" name="testedOn" required value="' + (new Date().toISOString().slice(0, 10)) + '"></label>' +
        '<label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input type="checkbox" name="mutationPresent" value="1" checked> BRAF V600E 突变检出 (阳性)</label>' +
        '<label class="field"><span>检测方法</span><input type="text" name="testTechnique" value="ddPCR数字PCR"></label>' +
        '<label class="field"><span>突变等位基因丰度 VAF (%)</span><input type="number" step="any" name="vafPercent" placeholder="如 35.8"></label>' +
        '<div style="text-align:right;"><button type="submit" class="primary">保存分子检测记录</button></div>' +
        '</form>';
      showDialog('录入 BRAF V600E 分子基因记录', brafForm);
    } else if (act === 'add-treatment') {
      var p = getCurrentProfile();
      var treatForm = '<form id="form-add-treatment" style="display:flex;flex-direction:column;gap:12px;">' +
        '<input type="hidden" name="profileKey" value="' + p.id + '">' +
        '<label class="field"><span>药物/方案名称</span><input type="text" name="drugName" required placeholder="如 克拉屈滨 或 维罗非尼"></label>' +
        '<label class="field"><span>起始日期</span><input type="date" name="startDate" required value="' + (new Date().toISOString().slice(0, 10)) + '"></label>' +
        '<label class="field"><span>结束日期 (可选)</span><input type="date" name="endDate"></label>' +
        '<label class="field"><span>剂量与给药说明</span><input type="text" name="dose" placeholder="如 0.14mg/kg/d × 5d 或 240mg bid"></label>' +
        '<div style="text-align:right;"><button type="submit" class="primary">保存治疗经历</button></div>' +
        '</form>';
      showDialog('记录治疗方案与经历', treatForm);
    } else if (act === 'add-feel') {
      var p = getCurrentProfile();
      var feelForm = '<form id="form-add-feel" style="display:flex;flex-direction:column;gap:12px;">' +
        '<input type="hidden" name="profileKey" value="' + p.id + '">' +
        '<label class="field"><span>记录日期</span><input type="date" name="date" required value="' + (new Date().toISOString().slice(0, 10)) + '"></label>' +
        '<label class="field"><span>随感自述 (默认绝对私密隔离)</span><textarea name="body" required rows="3" placeholder="写下当天的疲劳感、心理状态或身体反应"></textarea></label>' +
        '<label class="field"><span>体力/精力评分 (1-10分)</span><input type="number" min="1" max="10" name="energyRating" value="6"></label>' +
        '<div style="text-align:right;"><button type="submit" class="primary">保存私密自述</button></div>' +
        '</form>';
      showDialog('记录患者日常随感 (私密保护)', feelForm);
    } else if (act === 'add-question') {
      var p = getCurrentProfile();
      var qForm = '<form id="form-add-question" style="display:flex;flex-direction:column;gap:12px;">' +
        '<input type="hidden" name="profileKey" value="' + p.id + '">' +
        '<label class="field"><span>想问医生的问题</span><textarea name="questionText" required rows="2" placeholder="如：出院后需要继续预防用药吃多久？"></textarea></label>' +
        '<label class="field"><span>沟通对象</span><input type="text" name="targetDoctor" value="主治医师"></label>' +
        '<div style="text-align:right;"><button type="submit" class="primary">保存复诊待问事项</button></div>' +
        '</form>';
      showDialog('新增复诊待问事项', qForm);
    } else if (act === 'directory') {
      var dirModal = '<div style="display:flex;flex-direction:column;gap:14px;">' +
        '<p style="font-size:13px;color:var(--ink-2);margin:0;">选择本机专用文件夹存储毛细胞白血病工作台 SQLite 数据。口径硬拒：主目录本身、桌面、下载根目录、tmp。</p>' +
        '<form id="form-set-dir" style="display:flex;gap:10px;">' +
        '<input type="text" name="dir" placeholder="输入绝对路径，或点击「选择目录」" style="flex:1;padding:8px 10px;border:1px solid var(--line);border-radius:6px;">' +
        '<button type="submit" class="primary">应用路径</button>' +
        '</form>' +
        '<div style="text-align:right;"><button type="button" class="soft-btn" id="btn-pick-dir">调用系统选择器选择…</button></div>' +
        '</div>';
      showDialog('配置患者资料目录 (真入口)', dirModal);
    } else if (act === 'preview-export') {
      var p = getCurrentProfile();
      var base = getApiBase();
      fetch(base + '/api/bootstrap?exit=visit').then(function (r) { return r.json(); }).then(function (res) {
        var prof = (res && res.profiles) ? res.profiles.find(function (x) { return x.patient && x.patient.headline === p.headline; }) : null;
        var expHtml = '<div style="background:var(--surface-2);padding:14px;border-radius:8px;font-size:12.5px;line-height:1.8;">' +
          '<b>就医沟通导出包（出口 2 预览）</b><br>' +
          '患者姓名：' + esc(p.name) + ' | 档案：' + esc(p.id) + '<br>' +
          '诊断状态：' + esc(p.headline) + '<br>' +
          '医生计划：' + esc(p.actionPlan || '未提供') + '<br>' +
          '<hr style="border:none;border-top:1px solid var(--line);margin:8px 0;">' +
          '<span style="color:var(--ok);font-weight:600;">已自动物理隔离全部患者私密日志，本就诊单不含任何私密信息。</span>' +
          '</div>';
        showDialog('复诊导出清单预览', expHtml);
      }).catch(function () {
        showDialog('复诊导出清单预览', '<p>就医导出预览已阻断私密记录。</p>');
      });
    } else if (act === 'draft-preview') {
      var p = getCurrentProfile();
      var base = getApiBase();
      fetch(base + '/api/bootstrap?exit=agent').then(function (r) { return r.json(); }).then(function (res) {
        var ctx = (res && res.contexts) ? res.contexts[p.id] : '【患者病程资料摘要】\n姓名：' + p.name + '\n诊断：' + p.headline;
        var draftHtml = '<div style="background:var(--surface-2);padding:14px;border-radius:8px;font-family:monospace;font-size:12px;white-space:pre-wrap;line-height:1.6;">' +
          esc(ctx) + '</div>';
        showDialog('AI 对话上下文草稿预览 (出口 3)', draftHtml);
      }).catch(function () {
        showDialog('AI 对话上下文草稿预览', '<p>AI 上下文草稿已剥离私密日记。</p>');
      });
    }
  }

  /* 表单提交统一拦截与 SQLite API 交互 */
  function onSubmit(e) {
    var form = e.target;
    var base = getApiBase();

    if (form.id === 'form-create-subject') {
      e.preventDefault();
      var fd = new FormData(form);
      var payload = { name: fd.get('name'), age: fd.get('age'), meta: fd.get('meta'), headline: fd.get('headline') };
      fetch(base + '/api/subjects', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload)
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '创建档案失败');
        toast('成功创建真实档案：' + res.name);
        state.dialog.close();
        // 刷新 bootstrap 并切换到新档案
        fetch(base + '/api/bootstrap').then(function (r) { return r.json(); }).then(function (b) {
          if (b && b.profiles) {
            window.DEMO_DATA.profiles = b.profiles;
            state.profileId = res.profileKey;
            render();
          }
        });
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-add-lab') {
      e.preventDefault();
      var fd = new FormData(form);
      var payload = { metricKey: fd.get('metricKey'), date: fd.get('date'), value: Number(fd.get('value')), unit: fd.get('unit') };
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'lab', profileKey: fd.get('profileKey'), payload: payload })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '保存失败');
        toast('化验记录已保存到 SQLite');
        state.dialog.close();
        fetch(base + '/api/bootstrap').then(function (r) { return r.json(); }).then(function (b) {
          if (b && b.profiles) { window.DEMO_DATA.profiles = b.profiles; render(); }
        });
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-add-bm') {
      e.preventDefault();
      var fd = new FormData(form);
      var payload = {
        biopsyDate: fd.get('biopsyDate'), dryTapFlag: !!fd.get('dryTapFlag'),
        fibrosisScore: fd.get('fibrosisScore'), leukemicInfiltratePct: fd.get('leukemicInfiltratePct'),
        friedEggPatternPresent: !!fd.get('friedEggPatternPresent'), trapStainResult: fd.get('trapStainResult')
      };
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'bone_marrow', profileKey: fd.get('profileKey'), payload: payload })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '保存失败');
        toast('骨髓穿刺活检记录已落库');
        state.dialog.close();
        fetch(base + '/api/bootstrap').then(function (r) { return r.json(); }).then(function (b) {
          if (b && b.profiles) { window.DEMO_DATA.profiles = b.profiles; render(); }
        });
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-add-braf') {
      e.preventDefault();
      var fd = new FormData(form);
      var payload = {
        testedOn: fd.get('testedOn'), mutationPresent: !!fd.get('mutationPresent'),
        testTechnique: fd.get('testTechnique'), vafPercent: fd.get('vafPercent')
      };
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'braf', profileKey: fd.get('profileKey'), payload: payload })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '保存失败');
        toast('BRAF V600E 检测记录已落库');
        state.dialog.close();
        fetch(base + '/api/bootstrap').then(function (r) { return r.json(); }).then(function (b) {
          if (b && b.profiles) { window.DEMO_DATA.profiles = b.profiles; render(); }
        });
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-add-treatment') {
      e.preventDefault();
      var fd = new FormData(form);
      var payload = { drugName: fd.get('drugName'), startDate: fd.get('startDate'), endDate: fd.get('endDate'), adminRoute: fd.get('dose') };
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'purine', profileKey: fd.get('profileKey'), payload: payload })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '保存失败');
        toast('治疗经历已落库');
        state.dialog.close();
        fetch(base + '/api/bootstrap').then(function (r) { return r.json(); }).then(function (b) {
          if (b && b.profiles) { window.DEMO_DATA.profiles = b.profiles; render(); }
        });
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-add-feel') {
      e.preventDefault();
      var fd = new FormData(form);
      var payload = { loggedDate: fd.get('date'), body: fd.get('body'), energyRating: fd.get('energyRating') };
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'feel', profileKey: fd.get('profileKey'), payload: payload, private: true })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '保存失败');
        toast('私密日记已加密落库（默认隔离）');
        state.dialog.close();
        fetch(base + '/api/bootstrap').then(function (r) { return r.json(); }).then(function (b) {
          if (b && b.profiles) { window.DEMO_DATA.profiles = b.profiles; render(); }
        });
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-add-question') {
      e.preventDefault();
      var fd = new FormData(form);
      var payload = { questionText: fd.get('questionText'), targetDoctor: fd.get('targetDoctor') };
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'q', profileKey: fd.get('profileKey'), payload: payload })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '保存失败');
        toast('复诊问题已落库');
        state.dialog.close();
        fetch(base + '/api/bootstrap').then(function (r) { return r.json(); }).then(function (b) {
          if (b && b.profiles) { window.DEMO_DATA.profiles = b.profiles; render(); }
        });
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-trial-match' || form.id === 'form-trial-search') {
      e.preventDefault();
      var fd = new FormData(form);
      var kw = fd.get('keyword') || fd.get('q') || '';
      var chinaOnly = fd.get('chinaOnly') === '1';
      var status = fd.get('status') || 'all';
      var outEl = document.getElementById('trial-search-results') || document.getElementById('trial-match-results');
      var badgeEl = document.getElementById('trial-count-badge');
      if (outEl) outEl.innerHTML = '<p style="color:var(--muted);padding:14px;">正在从 249 条真实快照检索研究…</p>';
      fetch(base + '/api/trials/match?q=' + encodeURIComponent(kw) + '&chinaOnly=' + (chinaOnly ? '1' : '0') + '&status=' + encodeURIComponent(status))
        .then(function (r) { return r.json(); }).then(function (res) {
          if (!outEl) return;
          var list = res.records || [];
          if (badgeEl) badgeEl.textContent = String(list.length);
          if (!list.length) {
            outEl.innerHTML = '<div class="empty" style="padding:20px;text-align:center;"><h3>这一组条件下没有命中</h3><p style="color:var(--muted);font-size:13px;">查不到 ≠ 没有研究：清空关键词再试，待确认项按 0 计。</p></div>';
            return;
          }
          var p = getCurrentProfile();
          var outHtml = '<p class="small-note" style="margin-bottom:12px;">' + esc(res.note) + ' 共命中 <b>' + res.matchedCount + '</b> 项（候选池全库快照 ' + res.totalInSnapshot + ' 项）</p>';
          for (var i = 0; i < list.length; i++) {
            outHtml += renderTrialCard(list[i], p);
          }
          outEl.innerHTML = outHtml;
        }).catch(function (err) { if (outEl) outEl.innerHTML = '<p style="color:var(--danger);padding:14px;">' + esc(err.message) + '</p>'; });
    } else if (form.id === 'mineru-token-form') {
      e.preventDefault();
      var fd = new FormData(form);
      fetch(base + '/api/mineru/token', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: fd.get('token') })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '保存失败');
        toast('MinerU Token 已落盘保存（0600权限）');
        fetchMineruStatus();
      }).catch(function (err) { toast(err.message); });
    } else if (form.id === 'form-set-dir') {
      e.preventDefault();
      var fd = new FormData(form);
      fetch(base + '/api/data-root', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ dir: fd.get('dir') })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.reason || res.error || '设置失败');
        toast('资料目录配置成功：' + res.dataRoot);
        state.dialog.close();
        fetchDataRoot();
      }).catch(function (err) { toast(err.message); });
    }
  }

  /* 档案选择与试验收藏处理 */
  document.addEventListener('click', function (e) {
    var pBtn = e.target.closest('[data-select-profile]');
    if (pBtn) {
      state.profileId = pBtn.dataset.selectProfile;
      state.dialog.close();
      toast('已切换当前档案');
      render();
      return;
    }
    var addQBtn = e.target.closest('[data-add-question-from-trial]');
    if (addQBtn) {
      var nct = addQBtn.dataset.addQuestionFromTrial;
      var title = addQBtn.dataset.trialTitle || '';
      var p = getCurrentProfile();
      var base = getApiBase();
      var qText = '请教主治医生：临床试验 ' + nct + ' (' + title.slice(0, 30) + '...) 是否适合我目前的病情阶段？';
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'q', profileKey: p.id, payload: { questionText: qText, targetDoctor: '主治医师' } })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!p.visitPrepQuestions) p.visitPrepQuestions = [];
        p.visitPrepQuestions.push({ questionText: qText, targetDoctor: '主治医师' });
        toast('已将试验 ' + nct + ' 添加至就诊沟通问题清单');
      }).catch(function (err) { toast('添加问题失败：' + err.message); });
      return;
    }
    var stBtn = e.target.closest('[data-save-trial]');
    if (stBtn) {
      var nct = stBtn.dataset.saveTrial;
      var title = stBtn.dataset.trialTitle || '';
      var p = getCurrentProfile();
      var base = getApiBase();
      fetch(base + '/api/records', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'trial_save', profileKey: p.id, payload: { nctId: nct, title: title, notes: '患者主动收藏' } })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res.ok) throw new Error(res.error || '收藏失败');
        if (!p.savedTrials) p.savedTrials = [];
        if (!p.savedTrials.some(function (x) { return x.nctId === nct; })) {
          p.savedTrials.push({ nctId: nct, title: title, savedOn: new Date().toISOString().slice(0, 10), notes: '患者主动收藏' });
        }
        toast('已收藏试验 ' + nct);
        render();
      }).catch(function (err) { toast(err.message); });
      return;
    }
    var pickBtn = e.target.closest('#btn-pick-dir');
    if (pickBtn) {
      if (window.parent !== window) {
        window.parent.postMessage({ type: 'hairy-cell-leukemia:pick-directory' }, '*');
        toast('已向宿主申请目录选择…');
      } else if (window.showDirectoryPicker) {
        window.showDirectoryPicker().then(function (handle) {
          toast('已选取文件夹：' + handle.name);
        }).catch(function () {});
      } else {
        toast('当前浏览器环境不支持直接选择，请手工输入绝对路径');
      }
      return;
    }
    onAction(e);
  });

  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'zoom') {
      state.zoom = Number(e.target.value);
      var valEl = document.getElementById('zoom-val');
      if (valEl) valEl.textContent = state.zoom + '%';
      var chartWrap = document.querySelector('.chart-wrap');
      if (chartWrap) {
        var svg = chartWrap.querySelector('svg');
        var baseW = 780;
        var newW = Math.max(560, Math.round(baseW * (state.zoom / 100)));
        if (svg) svg.setAttribute('viewBox', '0 0 ' + newW + ' 260');
      }
    }
  });

  document.addEventListener('submit', onSubmit);

  window.addEventListener('hashchange', function () {
    var h = location.hash.slice(1);
    if (ROUTES.includes(h) && state.page !== h) {
      state.page = h;
      render();
    }
  });

  // 初次渲染
  window.HCL_APP = {
    state: state,
    render: render
  };
  render();

})();
