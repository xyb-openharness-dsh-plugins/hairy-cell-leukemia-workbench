(function () {
  'use strict'
  const SHOW_STYLE_PICKER = false
  const ROUTES = ['overview', 'records', 'labs', 'treatment', 'clinical', 'review', 'settings'];
  const PAGE_META = { overview: ['总览', '总'], records: ['资料箱', '资'], labs: ['检查与指标', '检'], treatment: ['治疗经历', '治'], clinical: ['临床研究', '研'], review: ['复诊准备', '问'], settings: ['设置', '设'] }
  const demo = window.HCL_DEMO
  const state = { page: location.hash.slice(1) || 'overview', profile: 0, eventLane: true, pinned: null, sub: 'match', saved: [], agentWidth: 35, query: '', dialog: document.querySelector('#dialog') }
  const $ = (s, root = document) => root.querySelector(s)
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const profile = () => demo.profiles[state.profile]
  const synthetic = '<span class="synthetic-tag">合成示例 · 非真实病历</span>'
  const toast = (msg) => { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1700) }
  const nav = () => { $('#nav').innerHTML = ROUTES.map((id) => `<button type="button" class="nav-item" data-page="${id}" aria-current="${state.page === id ? 'page' : 'false'}"><span class="nav-glyph">${PAGE_META[id][1]}</span><span>${PAGE_META[id][0]}</span></button>`).join('') }
  const head = (title, desc, extra = '') => `<div class="page-head"><div><div class="eyebrow-line">患者资料 · 按来源整理</div><h1>${title}</h1><p>${desc}</p></div>${extra}</div>`
  const source = (name) => `<span class="status-chip">来源：${esc(name)}</span>`
  const line = (item, action = 'open-record') => `<div class="row"><time class="row-date">${esc(item.date)}</time><div class="row-main"><b>${esc(item.label)}</b><small>${esc(item.kind || '检查记录')} · ${esc(item.source || '合成示例')}</small></div><button class="row-action" data-action="${action}">查看来源</button></div>`
  function spark(values, color) {
    const w = 100, h = 34, pad = 4
    const xs = values.map((_, i) => values.length === 1 ? w / 2 : pad + i * (w - pad * 2) / (values.length - 1))
    const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1
    const ys = values.map(v => h - pad - (v - lo) / span * (h - pad * 2))
    const d = values.length < 2 ? '' : smoothPath(xs.map((x, i) => [x, ys[i]]))
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true">${d ? `<path d="${d}" stroke="${color}"/>` : ''}${values.map((_, i) => `<circle cx="${xs[i]}" cy="${ys[i]}" r="3" fill="${color}"/>`).join('')}</svg>`
  }
  function smoothPath(points) {
    if (points.length < 2) return ''
    let d = `M ${points[0][0]} ${points[0][1]}`
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)]
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6
      d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`
    }
    return d
  }
  function chart() {
    const labs = profile().labs
    const metricDefs = [['WBC', '白细胞', '#39745d'], ['HGB', '血红蛋白', '#c56b45'], ['PLT', '血小板', '#66849b'], ['ANC', '中性粒细胞绝对值', '#a27842']]
    const W = 760, H = 205, left = 34, right = 30, top = 20, bottom = 25
    const xFor = i => labs.length === 1 ? W / 2 : left + i * (W - left - right) / (labs.length - 1)
    const colors = Object.fromEntries(metricDefs.map(m => [m[0], m[2]]))
    const yFor = (metric, value) => {
      const vs = labs.map(x => x.values[metric]), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1
      return H - bottom - ((value - lo) / span) * (H - top - bottom)
    }
    const grid = [top, top + (H - top - bottom) / 2, H - bottom].map(y => `<line class="gridline" x1="${left}" x2="${W-right}" y1="${y}" y2="${y}"/>`).join('')
    const curves = metricDefs.map(([code, label, color]) => {
      const pts = labs.map((row, i) => [xFor(i), yFor(code, row.values[code])])
      const d = smoothPath(pts)
      const path = pts.length > 1 ? `<path class="curve" data-metric="${code}" d="${d}" stroke="${color}"/>` : ''
      const nodes = pts.map((p, i) => `<circle class="point${state.pinned === code + i ? ' pinned' : ''}" data-pin="${code + i}" data-metric="${code}" data-index="${i}" tabindex="0" role="button" aria-label="${label} ${labs[i].date}，合成值 ${labs[i].values[code]}" cx="${p[0]}" cy="${p[1]}" r="5" fill="${color}"/>`).join('')
      return path + nodes
    }).join('')
    const axis = labs.map((row, i) => `<text class="axis" text-anchor="${i === 0 ? 'start' : i === labs.length - 1 ? 'end' : 'middle'}" x="${xFor(i)}" y="${H-5}">${esc(row.date.slice(5))}</text>`).join('')
    const events = profile().events.map(e => {
      const idx = labs.findIndex(l => l.date === e.date), x = xFor(idx < 0 ? Math.min(labs.length - 1, Math.round(labs.length / 2)) : idx)
      return `<span class="event-pin" style="left:${x / W * 100}%" title="${esc(e.date)} · ${esc(e.label)}">${esc(e.kind)}</span>`
    }).join('')
    return `<article class="card chart-card"><div class="chart-head"><div><h2>检查记录时间线</h2><p>每个项目按自己的全期数值范围归一化；曲线高度不可互相比较。</p></div><label class="toggle"><input type="checkbox" data-action="toggle-lane" ${state.eventLane ? 'checked' : ''}>显示治疗与就诊事件</label></div><div class="legend">${metricDefs.map(([c,n,col])=>`<span><i style="background:${col}"></i>${n}</span>`).join('')}</div><svg class="chart-svg" data-testid="lab-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="合成示例检查记录，曲线各自归一化；点选节点查看来源">${grid}${curves}${axis}</svg><div class="swimlane" data-testid="event-lane" ${state.eventLane ? '' : 'hidden'}><div class="lane-head"><span>治疗/就诊事件（独立泳道）</span><span>事件点不改变曲线路径</span></div><div class="lane-row">${events}</div></div><div id="pin-detail" class="source-note" ${state.pinned ? '' : 'hidden'}></div></article>`
  }
  function overview() {
    const p = profile(), latest = p.labs[p.labs.length - 1]
    const stylePicker = SHOW_STYLE_PICKER ? '<div class="style-picker-wrap"><small>预览风格选择器 · 默认 C 键帽 + 暖纸</small><div data-style-picker data-variant="keycap" data-theme="healing-paper" data-tone="" data-variant-targets=".hero-actions,.top-actions"></div></div>' : ''
    const metric = (key, label, unit, color) => `<article class="card metric-card"><div class="metric-top"><span class="metric-label">${label}</span>${spark(p.labs.map(x=>x.values[key]), color)}</div><div class="metric-number">${latest.values[key]}<span class="metric-unit">${unit}</span></div><div class="metric-meta">最近一条 · ${latest.date} · ${esc(latest.source)}</div></article>`
    return `${head('让资料跟着时间走','以来源为线索整理检查、经历和复诊问题。系统不替你解读病情。',synthetic)}<section class="card hero"><div><div class="eyebrow-line">毛细胞白血病资料工作台 <span class="synthetic-tag">示例界面</span></div><h2>先把你手边的记录放好，<br>复诊时再决定带哪些。</h2><p>检查报告、治疗经历和本人感受各自有来源。你可以从空白档案开始，不需要一次填完。</p><div class="hero-actions"><button class="primary" data-action="open-review">整理复诊问题</button><button class="quiet-link" data-primer-open data-primer-entry="home">疾病概要 →</button><button class="quiet-link" data-action="profiles">切换演示档案</button></div>${stylePicker}</div><div class="cell-motif" aria-label="血液记录主题纹理示意，不是显微图像"><div class="cell-orbit"></div><span class="motif-label">图形为界面纹理示意<br>不代表细胞形态</span></div></section><div class="section-title"><h2>最近的检查记录</h2><small>最后更新 ${latest.date} · ${p.labs.length} 条</small></div><div class="grid grid-3">${metric('WBC','白细胞','×10⁹/L','#39745d')}${metric('HGB','血红蛋白','g/L','#c56b45')}${metric('PLT','血小板','×10⁹/L','#66849b')}${metric('ANC','中性粒细胞绝对值','×10⁹/L','#a27842')}</div><div class="grid grid-2"><section><div class="section-title"><h2>最近资料</h2><button class="row-action" data-page="records">查看全部 →</button></div><article class="card list">${p.labs.slice(-2).reverse().map(x=>line({...x,kind:'检查记录'},'open-record')).join('')}</article></section><section><div class="section-title"><h2>下一步可以做什么</h2><small>由你选择</small></div><article class="card info-card"><h3>写下想问的问题</h3><p>把不确定的地方先记下来。问题由你撰写，不会自动变成医疗判断。</p><button class="quiet-link" data-action="open-review">打开复诊准备 →</button></article></section></div><div class="section-title"><h2>时间线回看</h2><small>${p.events.length} 条合成事件</small></div>${chart()}`
  }
  function records() {
    const p = profile()
    return `${head('资料箱','报告原件、核对候选和已确认资料按来源分开。',synthetic)}<div class="grid grid-2"><article class="card info-card"><h3>资料登记</h3><p>原型只演示登记界面；实际导入和储存将在开发版验证。</p><div class="count">${p.labs.length + p.events.length} <span class="metric-unit">条示例记录</span></div><div class="form-row" style="margin-top:13px"><button class="primary" data-action="add-record">登记一份资料</button><button class="soft-btn" data-action="add-patient">新建我的档案</button></div></article><article class="card info-card"><h3>待核对候选</h3><p>导入解析结果要与报告原文逐项核对。未核对前不是个人事实。</p><div class="alert-soft" style="margin-top:12px">本原型没有上传文件，也没有写入真实个人资料。</div></article></div><div class="section-title"><h2>资料记录</h2><small>按时间倒序 · 每项回到其来源</small></div><article class="card list">${[...p.labs.map(x=>({...x,kind:'检查报告'})),...p.events].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>line(x)).join('')}</article>`
  }
  function labs() {
    const p = profile(), latest = p.labs[p.labs.length - 1]
    const metrics = [['WBC','白细胞','×10⁹/L'],['HGB','血红蛋白','g/L'],['PLT','血小板','×10⁹/L'],['ANC','中性粒细胞绝对值','×10⁹/L']]
    return `${head('检查与指标','显示报告中记录的原值、日期、方法与来源；不自动标注正常或异常。',synthetic)}<div class="source-note">示例数字仅用于测试界面布局，不是临床参考范围，不用于比较治疗效果。</div><div class="section-title"><h2>指标摘要</h2><button class="soft-btn" data-action="add-lab">登记一条检查</button></div><div class="grid grid-2">${metrics.map(([k,n,u])=>`<article class="card metric-card"><div class="metric-top"><span class="metric-label">${n}</span><span class="status-chip">${p.labs.length} 条合成记录</span></div><div class="metric-number">${latest.values[k]}<span class="metric-unit">${u}</span></div><div class="metric-meta">${latest.date} · ${latest.source}</div></article>`).join('')}</div><div class="section-title"><h2>一图秀</h2><small>单点只显示离散节点</small></div>${chart()}<div class="section-title"><h2>原始记录</h2></div><div class="table-wrap"><table><thead><tr><th>日期</th><th>名称</th><th>示例数值</th><th>来源</th><th>记录状态</th></tr></thead><tbody>${p.labs.slice().reverse().map(x=>`<tr><td>${x.date}</td><td>${x.label}</td><td>WBC ${x.values.WBC} · HGB ${x.values.HGB} · PLT ${x.values.PLT} · ANC ${x.values.ANC}</td><td>${x.source}</td><td><span class="status-chip">合成示例</span></td></tr>`).join('')}</tbody></table></div>`
  }
  function treatment() {
    const p=profile()
    return `${head('治疗经历','只记录本人提供或报告中已有的事件，不给出方案、剂量或治疗建议。',synthetic)}<div class="grid grid-2"><article class="card info-card"><h3>记录范围</h3><p>时间、来源、事件标题、本人感受及相关报告。治疗类别由用户核对后录入。</p><button class="primary" data-action="add-event" style="margin-top:13px">添加经历</button></article><article class="card info-card"><h3>隐私与回源</h3><p>每条事件可回到原始资料；敏感自述不进入默认摘要。</p><span class="privacy-tag">待开发版核验</span></article></div><div class="section-title"><h2>按事件回顾</h2><small>没有自动疗效判读</small></div><article class="card list">${p.events.map(x=>line(x)).join('')}</article><div class="alert-soft" style="margin-top:13px">治疗经历列表只帮助整理个人记录。任何医疗决策须与专业团队讨论。</div>`
  }
  function clinical() {
    const tab=state.sub, meta=demo.snapshotMeta
    const tabs=[['match','匹配检查'],['search','检索研究'],['saved','我的收藏']]
    let body=''
    if(tab==='match') body=`<article class="card info-card"><h3>建立匹配资料</h3><p>仅使用你已确认的字段；待确认字段按 0 计，不推断入组资格。</p><div class="form-row" style="margin:13px 0"><label class="field"><span>年龄范围</span><select><option>待核对</option><option>成人（演示值）</option></select></label><label class="field"><span>组织学资料</span><select><option>待核对</option><option>已记录（演示值）</option></select></label><button class="soft-btn" data-action="profile-trial">编辑可用资料</button></div></article><div class="alert-soft" style="margin:12px 0">候选池：真实已载 ${meta.realLoaded} 条 · 原型示例 ${meta.fictional} 条 · 返回 ${meta.returned} 条；非全库扫描。无真实快照日期；本页不能说明是否存在研究。</div>${demo.trials.map((t,i)=>`<article class="match-card" style="margin:10px 0"><div class="page-head"><div><div class="eyebrow-line">仅用于界面预览 · 虚构研究 ${i+1}</div><h2 style="font-size:14px;margin:0">${t.title}</h2></div><span class="synthetic-tag">无真实登记号</span></div><div class="match-score">${i?'0 / 2':'1 / 2'}<small> 项资料对得上 · 另有待确认条件 · 演示比例不表示资格</small></div><div class="match-fact"><b>条件示意</b><span>年龄与诊断字段待人工核对<small>记录里是：合成演示值 · 条件要求：研究示例内容</small></span></div><p class="source-note">这不是入组资格判断。示例项目不是实际研究记录。</p><button class="soft-btn" data-save-trial="${i}">${state.saved.includes(i)?'已收藏':'收藏示例'}</button></article>`).join('')}`
    if(tab==='search') body=`<article class="card info-card"><h3>按公开登记条件检索</h3><p>本地原型只有虚构的界面示例；真实通道尚未采集。本页没有真实研究可供返回。</p><div class="form-row" style="margin-top:13px"><label class="field"><span>关键词</span><input id="trial-query" value="${esc(state.query)}" placeholder="输入病名或关键词"></label><label class="field"><span>研究状态</span><select><option>全部</option><option>招募中（示例）</option></select></label><label class="field"><span>研究类型</span><select><option>全部</option><option>观察性（示例）</option></select></label><button class="primary" data-action="trial-search">筛选示例</button></div></article><div class="alert-soft" style="margin:12px 0">候选池：真实已载 ${meta.realLoaded} 条；本原型没有实时连接登记库。相关 0 条不代表没有研究。</div><article class="card list">${demo.trials.filter(t=>!state.query||t.title.toLowerCase().includes(state.query.toLowerCase())).map((t,i)=>`<div class="row"><div class="row-main"><b>${t.title}</b><small>虚构筛选示例 · 不含登记号 · 非实时检索</small></div><span class="synthetic-tag">合成数据</span></div>`).join('')||'<div class="blank-state"><div><b>当前筛选没有示例记录</b><p>清除条件再看演示数据；这个结果不代表真实登记库没有研究。</p></div></div>'}</article>`
    if(tab==='saved') body=`<div class="source-note">收藏仅作用于当前页面内存，刷新即恢复原状；开发版需保存到本机数据库。</div><article class="card list" style="margin-top:12px">${state.saved.length?state.saved.map(i=>`<div class="row"><div class="row-main"><b>${demo.trials[i].title}</b><small>本次预览临时收藏 · ${new Date().toISOString().slice(0,10)}</small></div><button class="row-action" data-save-trial="${i}">移除</button></div>`).join(''):'<div class="blank-state"><div><b>还没有收藏的研究</b><p>先到匹配检查或检索页面查看虚构的交互示例。</p><button class="quiet-link" data-sub="match">查看匹配示例 →</button></div></div>'}</article>`
    return `${head('临床研究','先检查信息来自哪个通道、何时更新；页面示例不是实时检索结果。',synthetic)}<div class="subnav" role="tablist" aria-label="临床研究分区">${tabs.map(([id,label])=>`<button type="button" role="tab" aria-selected="${tab===id}" data-sub="${id}">${label}</button>`).join('')}</div>${body}`
  }
  function review() {
    const p=profile()
    return `${head('复诊准备','先选你愿意带走的内容，再预览来源。AI 草稿默认不发送。',synthetic)}<div class="grid grid-2"><article class="card info-card"><h3>我想问的问题</h3><p>问题由你自己写，不会被改成诊断或治疗结论。</p><div class="grid" style="margin-top:12px">${p.notes.map((n,i)=>`<label class="field" style="width:100%"><span>问题 ${i+1}</span><textarea rows="2">${esc(n)}</textarea></label>`).join('')}</div><button class="soft-btn" data-action="add-question" style="margin-top:10px">新增问题</button></article><article class="card info-card"><h3>已确认材料</h3><p>预览时显示来源和日期。默认排除私密记录与未核对候选。</p><div class="crumb-list" style="margin-top:13px"><button>检查报告 · ${p.labs.length} 条</button><button>治疗/就诊 · ${p.events.length} 条</button></div><button class="primary" data-action="preview-export" style="margin-top:14px">预览资料清单</button><button class="quiet-link" data-action="draft-preview">预览 AI 草稿</button></article></div><div class="section-title"><h2>就诊前可以带什么</h2><small>默认仅列已确认资料</small></div><div class="grid grid-3"><article class="card info-card"><h3>报告原件</h3><p>用户选择并核对的文件。</p></article><article class="card info-card"><h3>本人记录</h3><p>注明“本人自述”，不当作临床审核。</p></article><article class="card info-card"><h3>待问问题</h3><p>标明尚未回答，不生成建议。</p></article></div>`
  }
  function settings() {
    return `${head('设置','目录与密钥由你管理；原型不写本机，也不读取真实文件。',synthetic)}<div class="grid grid-2"><article class="card info-card"><h3>患者资料目录</h3><p>开发版会调用 DSH 宿主目录选择能力，并在服务端再次拒绝主目录、桌面、下载根目录和临时目录。</p><button class="primary" data-action="directory" style="margin-top:12px">查看目录状态</button></article><article class="card info-card"><h3>MinerU 文档解析</h3><p>开发版需提供本机密钥文件、掩码状态、导入登记、本机抽取、云链与人工核对入库。</p><span class="status-chip">当前是原型说明，不上传文件</span></article><article class="card info-card"><h3>临床研究数据</h3><p>每个数据源将显示快照时间、条数与通道终态；失败不记作已检索。</p></article><article class="card info-card"><h3>隐私</h3><p>真实档案按来源与私密标记隔离；默认不把私密资料带入 AI 草稿。</p></article></div>`
  }
  function render() {
    nav(); $('#crumb-title').textContent = PAGE_META[state.page]?.[0] || PAGE_META[ROUTES[0]][0]
    $('#main').innerHTML = ({ overview, records, labs, treatment, clinical, review, settings }[state.page] || overview)()
    if (state.page === 'overview') {
      const card = document.createElement('article')
      card.className = 'card info-card'
      card.innerHTML = '<h2>疾病概要</h2><p>查看公开资料来源与版本，了解内容边界。</p><button class="soft-btn" type="button" data-primer-open data-primer-entry="home" aria-label="疾病概要：定义、医学资料规范和指南情况、治疗全景、发展趋势">了解疾病概要</button><h3>报告与来源</h3><p>打开一份合成示例报告，查看原件路径。</p><button class="primary" type="button" data-open="report">查看报告详情</button> <button class="soft-btn" type="button" data-open="labs">查看化验记录</button> <button class="soft-btn" type="button" data-open="chart">查看检查趋势</button>'
      $('#main').prepend(card)
    }
    window.DiseasePrimer?.mount()
  }
  function showDialog(title, html) { $('#dialog-title').textContent=title; $('#dialog-body').innerHTML=html; state.dialog.showModal() }
  function action(e) {
    const pageBtn=e.target.closest('[data-page]'); if(pageBtn){state.page=pageBtn.dataset.page; if(location.hash!=='#'+state.page)location.hash=state.page; render(); return}
    const sub=e.target.closest('[data-sub]'); if(sub){state.sub=sub.dataset.sub;render();return}
    const act=e.target.closest('[data-action]')?.dataset.action
    if(act==='settings'){state.page='settings';location.hash='settings';render()}
    if(act==='profiles')showDialog('切换合成档案',demo.profiles.map((p,i)=>`<button class="row-action" style="display:block;padding:12px" data-profile="${i}">${p.name} · ${p.tag} · 合成示例</button>`).join(''))
    if(act==='close-dialog')state.dialog.close()
    if(act==='open-review'){state.page='review';location.hash='review';render()}
    if(act==='add-record'||act==='add-lab'||act==='add-event'||act==='add-question')showDialog('登记合成预览',`<p>原型交互不写入数据库，也不代表真实档案保存成功。开发版将接入本机 API 与 SQLite。</p><label class="field"><span>记录标题</span><input placeholder="写下你要整理的资料"></label><button class="primary" data-action="prototype-save" style="margin-top:12px">在预览中添加</button>`)
    if(act==='add-patient')showDialog('新建个人档案',`<p>空白档案也应可用。此原型只展示表单，不创建真实患者记录。</p><label class="field"><span>档案名称</span><input placeholder="由本人填写"></label><button class="primary" data-action="prototype-save" style="margin-top:12px">创建合成预览</button>`)
    if(act==='prototype-save'){state.dialog.close();toast('原型预览未写入真实数据库')}
    if(act==='directory')showDialog('资料目录状态',`<p>当前是独立原型，没有调用宿主选择器。本原型不声称目录已连接或资料已挂载。</p><p class="source-note">开发版接通前，此项不能显示成功状态。</p>`)
    if(act==='trial-search'){state.query=$('#trial-query')?.value||'';render()}
    if(act==='preview-export')showDialog('复诊资料预览',`<p>以下内容仅是合成示例。开发版导出前应逐项展示来源、日期和核对状态。</p><ul><li>检查报告 · 来源 ${esc(profile().labs[0].source)}</li><li>复诊问题 · 本人撰写</li></ul><p class="source-note">本次预览没有导出文件或发送内容。</p>`)
    if(act==='draft-preview')showDialog('AI 草稿预览',`<p>这里不会创建宿主会话，也不会自动发送。</p><blockquote>只整理我选择的资料和问题；缺少的信息请列为“没有记录”。确认不等于医学审核。</blockquote><p class="source-note">宿主模拟 · 非真实 DSH 会话 · 草稿未发送</p>`)
    if(act==='agent-toggle'){const open=!$('#app').classList.contains('agent-open');$('#app').classList.toggle('agent-open',open);$('#agent-pane').hidden=!open;$('#agent-splitter').hidden=!open;$('.top-actions [data-action="agent-toggle"]').setAttribute('aria-expanded',String(open));if(open){$('#agent-pane').style.width=state.agentWidth+'%'} }
    if(act==='agent-hide'){ $('#app').classList.remove('agent-open');$('#agent-pane').hidden=true;$('#agent-splitter').hidden=true;$('.top-actions [data-action="agent-toggle"]').setAttribute('aria-expanded','false') }
  }
  document.addEventListener('click', e => {
    action(e)
    const pin=e.target.closest('[data-pin]')
    if(pin){state.pinned=pin.dataset.pin;render();const detail=$('#pin-detail'),m=profile().labs[Number(state.pinned.slice(-1))],k=state.pinned.replace(/\d+$/,'');detail.hidden=false;detail.textContent=`${k} · ${m.date} · 合成数值 ${m.values[k]} · 来源 ${m.source}；不代表医学判断。`}
    const save=e.target.closest('[data-save-trial]')
    if(save){const i=Number(save.dataset.saveTrial);state.saved=state.saved.includes(i)?state.saved.filter(x=>x!==i):[...state.saved,i];render()}
    const pr=e.target.closest('[data-profile]')
    if(pr){state.profile=Number(pr.dataset.profile);state.dialog.close();$('.profile-mini b').textContent=profile().name+' · 合成示例';$('.profile-mini small').textContent=profile().summary;render()}
  })
  document.addEventListener('change',e=>{if(e.target.matches('[data-action="toggle-lane"]')){state.eventLane=e.target.checked;const lane=$('[data-testid="event-lane"]');lane.hidden=!state.eventLane}})
  document.addEventListener('input',e=>{if(e.target.matches('#trial-query'))state.query=e.target.value})
  window.addEventListener('hashchange',()=>{const page=location.hash.slice(1);if(ROUTES.includes(page)){state.page=page;render()}})
  const splitter=$('#agent-splitter');let drag=false
  if (splitter) {
    splitter.addEventListener('pointerdown',e=>{drag=true;splitter.setPointerCapture(e.pointerId)})
    splitter.addEventListener('pointermove',e=>{if(!drag)return;const pct=Math.max(25,Math.min(45,(window.innerWidth-e.clientX)/window.innerWidth*100));state.agentWidth=Math.round(pct);$('#app').style.setProperty('--agent-width',state.agentWidth+'%');$('#app').style.gridTemplateColumns=`244px minmax(0,1fr) 8px minmax(240px,${state.agentWidth}%)`;splitter.setAttribute('aria-valuenow',state.agentWidth);$('#agent-pane').style.width=state.agentWidth+'%'})
    splitter.addEventListener('pointerup',()=>{drag=false})
    splitter.addEventListener('keydown',e=>{let v=state.agentWidth;if(e.key==='ArrowLeft')v--;else if(e.key==='ArrowRight')v++;else if(e.key==='Home')v=25;else if(e.key==='End')v=45;else return;e.preventDefault();state.agentWidth=Math.max(25,Math.min(45,v));splitter.setAttribute('aria-valuenow',state.agentWidth);$('#app').style.gridTemplateColumns=`244px minmax(0,1fr) 8px minmax(240px,${state.agentWidth}%)`;$('#agent-pane').style.width=state.agentWidth+'%'})
  }
  render()
})()
