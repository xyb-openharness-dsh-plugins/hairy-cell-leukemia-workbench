;(function () {
  'use strict'
  const API = '/api/hairy-cell-leukemia'
  const kinds = [['symptom','症状'],['lab','检查'],['diagnosis','诊断资料'],['treatment','治疗经历'],['visit','就诊'],['question','待问问题'],['note','备注'],['document','资料记录']]
  let activeSubject = ''
  let records = []
  let trialWorkspace = null
  let mineruPanel = null
  const request = async (path, options = {}) => {
    const response = await fetch(`${API}/${path}`, { credentials: 'same-origin', ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || data.error || `请求失败 (${response.status})`)
    return data
  }
  const el = (tag, attrs = {}, text = '') => { const node = document.createElement(tag); for (const [key, value] of Object.entries(attrs)) { if (key.startsWith('aria-') || key.startsWith('data-')) node.setAttribute(key, value); else node[key] = value } if (text) node.textContent = text; return node }
  async function load() {
    try { await request('health') } catch { return }
    const mount = document.querySelector('#hcl-backend-data-mount')
    if (!mount || mount.querySelector('#hcl-record-workspace')) return
    const panel = el('section', { id: 'hcl-record-workspace', className: 'card info-card' })
    panel.innerHTML = '<div class="card-head"><h2>我的本机档案与记录管理</h2><span class="status-pill"><span class="status-dot"></span><span>已连接 SQLite 本地库</span></span></div><p style="font-size:12.5px;color:var(--muted);margin:0 0 14px;">演示资料只供看界面；新建档案及专科记录会真实持久化写入 SQLite。</p><div data-hcl-subjects class="hcl-subject-toolbar" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px;"></div><div data-hcl-records></div>'
    mount.appendChild(panel)
    await renderSubjects(panel)
  }
  async function renderSubjects(panel) {
    const host = panel.querySelector('[data-hcl-subjects]')
    const { subjects = [] } = await request('subjects')
    if (!activeSubject || !subjects.some(row => row.id === activeSubject)) activeSubject = subjects[0]?.id || ''
    const select = el('select', { 'aria-label': '切换档案' })
    subjects.forEach(subject => select.add(el('option', { value: subject.id }, `${subject.display_name}${subject.is_demo ? ' · 合成示例' : ''}`)))
    select.value = activeSubject
    select.addEventListener('change', async () => { activeSubject = select.value; await renderRecords(panel) })
    const name = el('input', { placeholder: '档案名称（可留空）', maxLength: 80, 'aria-label': '档案名称' })
    const create = el('button', { type: 'button', className: 'primary' }, '新建我的档案')
    create.addEventListener('click', async () => {
      try { const result = await request('subjects', { method: 'POST', body: JSON.stringify({ display_name: name.value }) }); activeSubject = result.subject.id; await renderSubjects(panel) }
      catch (error) { panel.querySelector('[role=alert]')?.replaceChildren(document.createTextNode(error.message)) }
    })
    const chooseDir = el('button', { type: 'button', className: 'soft-btn', 'data-hcl-pick-dir': 'true' }, '配置目录')
    chooseDir.addEventListener('click', () => window.parent.postMessage({ type: 'hairy-cell-leukemia:pick-directory' }, location.origin))
    host.replaceChildren(select, name, create, chooseDir)
    const selected = subjects.find(row => row.id === activeSubject)
    const profileName = document.querySelector('.profile-mini b')
    const profileStatus = document.querySelector('.profile-mini small')
    if (profileName && selected) profileName.textContent = selected.display_name
    if (profileStatus && selected) profileStatus.textContent = selected.is_demo ? '合成示例档案 · 只读' : '本机 SQLite 档案'
    await renderRecords(panel)
  }
  async function renderRecords(panel) {
    const host = panel.querySelector('[data-hcl-records]')
    host.replaceChildren()
    if (!activeSubject) return
    const subject = (await request('subjects')).subjects.find(row => row.id === activeSubject)
    const form = el('form', { className: 'hcl-record-form' })
    const kind = el('select', { 'aria-label': '记录类型' })
    kinds.forEach(([id, label]) => kind.add(el('option', { value: id }, label)))
    const title = el('input', { required: true, maxLength: 160, placeholder: '记录标题', 'aria-label': '记录标题' })
    const occurredAt = el('input', { type: 'date', 'aria-label': '发生日期' })
    const sourceRef = el('input', { maxLength: 500, placeholder: '来源（报告名称、就诊日期等）', 'aria-label': '记录来源' })
    const content = el('textarea', { maxLength: 20000, rows: 3, placeholder: '内容可留空，稍后补充', 'aria-label': '记录内容' })
    const save = el('button', { type: 'submit', disabled: Boolean(subject?.is_demo), className: 'primary' }, '保存记录')
    const alert = el('p', { role: 'alert' })
    const topics=el('fieldset',{className:'hcl-clinical-topics'})
    topics.append(el('legend',{},'临床记录专题表单'))
    for(const [id,label] of [['symptom','症状与感受'],['lab','检查结果'],['diagnosis','诊断资料'],['treatment','治疗经历']]) {
      const choice=el('button',{type:'button',className:'soft-btn','data-clinical-kind':id},label)
      choice.addEventListener('click',()=>{kind.value=id; title.placeholder=`${label}标题`; content.placeholder=`${label}原始内容；不填参考范围或推断结论`})
      topics.append(choice)
    }
    const kindLabel=el('label',{className:'field'}); kindLabel.append(el('span',{},'记录类型'),kind)
    form.append(el('h3', {}, '添加记录'),topics,kindLabel,title,occurredAt,sourceRef,content,save,alert)
    form.addEventListener('submit', async event => {
      event.preventDefault()
      try { await request('records', { method: 'POST', body: JSON.stringify({ subject_id: activeSubject, kind: kind.value, title: title.value, occurred_at: occurredAt.value || null, source_ref: sourceRef.value, content: content.value }) }); title.value = ''; content.value = ''; occurredAt.value=''; sourceRef.value=''; await renderRecords(panel) }
      catch (error) { alert.textContent = error.message }
    })
    const listing = el('ul')
    const result = await request(`records?subject_id=${encodeURIComponent(activeSubject)}`)
    records = result.records || []
    records.forEach(row => {
      const item = el('li', {}, `${row.occurred_at || '日期未填'} · ${row.title} · ${row.review_state}`)
      item.append(el('button', { type: 'button', className: 'row-action', disabled: Boolean(subject?.is_demo), 'data-hcl-review': row.id, 'data-review-state': row.review_state === 'confirmed' ? 'unreviewed' : 'confirmed' }, row.review_state === 'confirmed' ? '撤销核实' : '核实资料'))
      listing.append(item)
    })
    host.append(form, el('h3', {}, '已保存记录'), listing)
  }
  function showTrialResult(host, data, emptyMessage) {
    host.replaceChildren()
    host.append(el('p', { className: 'alert-soft' }, `${data.honestyNote} 快照日期：${data.snapshotDate}；已载入 ${data.total} 条，本次返回 ${data.returned ?? data.trials?.length ?? 0} 条。`))
    if (Number.isInteger(data.confirmedFieldCount)) host.append(el('p', {}, `当前档案中已核实记录 ${data.confirmedFieldCount} 条；待核实字段按 0 计。`))
    const sources = el('ul')
    ;(data.sourceTerminals || []).forEach(item => sources.append(el('li', {}, `${item.sourceId}: ${item.state} · ${item.reasonCode}`)))
    host.append(el('h3', {}, '来源终态'), sources)
    const rows = data.trials || []
    if (!rows.length) { host.append(el('p', { className: 'blank-state' }, emptyMessage)); return }
    const list = el('ul')
    rows.forEach(row => {
      const item = el('li')
      item.append(el('b', {}, row.title), el('span', {}, ` · ${row.status} · ${row.phase || '阶段未提供'}`))
      if (row.pct == null) item.append(el('p', {}, row.note || '条目无法结构化；待确认条件需核方案原文。可对照条件不足 2 项，不显示百分数；这不是入组资格。'))
      else item.append(el('p', {}, `${row.matched}/${row.compared} 项对得上 · ${row.waiting} 项待确认 · ${row.pct}% · ${row.tier}；不是入组资格。登记状态未核实，需以官方登记页为准。`))
      const evidence = [...(row.evidence || [])].sort((a,b) => ({'不符合':0,'待确认':1,'符合':2}[a.state] - ({'不符合':0,'待确认':1,'符合':2}[b.state])))
      if (evidence.length) {
        const facts = el('ul')
        evidence.forEach(fact => facts.append(el('li', {}, `${fact.state} · ${fact.kind} · ${fact.record || '记录里是：无已核实记录'} · 条件要求：${fact.requirement}${fact.source ? ` · 来源：${fact.source}` : ''}${fact.state === '待确认' ? ' · 需核' : ''}`)))
        item.append(facts)
      }
      const save = el('button', { type: 'button', className: 'soft-btn', disabled: !activeSubject || activeSubject === 'hcl-demo-record', 'data-trial-save': row.id }, '收藏到当前档案')
      item.append(save); list.append(item)
    })
    host.append(list)
  }
  async function renderTrials(workspace) {
    if (!workspace || trialWorkspace === workspace) return
    trialWorkspace = workspace
    const host = workspace.querySelector('#trial-results')
    if (!host) return
    const stage = workspace.dataset.trialStage
    try {
      const subjects = (await request('subjects')).subjects || []
      if (!activeSubject || !subjects.some(row => row.id === activeSubject)) activeSubject = subjects[0]?.id || ''
      if (stage === 'saved') {
        const result = await request(`saved-trials?subject_id=${encodeURIComponent(activeSubject)}`)
        showTrialResult(host, { ...result, total: result.trials.length, returned: result.trials.length, snapshotDate: '2026-11-23', sourceTerminals: [], honestyNote: '收藏保存在当前 SQLite 档案。' }, '当前档案没有已收藏研究。')
      } else if (stage === 'match') {
        const form = workspace.querySelector('#trial-match-form')
        form?.addEventListener('submit', async event => {
          event.preventDefault()
          const keyword = new FormData(form).get('keyword')
          try { showTrialResult(host, await request('trials/match', { method: 'POST', body: JSON.stringify({ keyword, subject_id: activeSubject }) }), '当前本地快照没有可匹配记录；通道失败不表示没有研究。') }
          catch (error) { host.replaceChildren(el('p', { role: 'alert' }, error.message)) }
        })
        showTrialResult(host, await request('trials/match', { method: 'POST', body: JSON.stringify({ subject_id: activeSubject }) }), '当前本地快照没有可匹配记录；条目无法结构化，待确认条件需核方案原文；不是入组资格。登记状态未核实 · 快照 2026-11-23。通道失败不表示没有研究。')
      } else {
        const form = workspace.querySelector('#trial-search-form')
        form?.addEventListener('submit', async event => {
          event.preventDefault()
          const query = new URLSearchParams(new FormData(form))
          try { showTrialResult(host, await request(`trials?${query}`), '相关 0 条仅表示当前本地快照未返回，不等于没有研究。') }
          catch (error) { host.replaceChildren(el('p', { role: 'alert' }, error.message)) }
        })
      }
    } catch (error) { host.replaceChildren(el('p', { role: 'alert' }, `临床研究数据暂不可用：${error.message}`)) }
  }
  function showMineruCandidates(host, rows) {
    host.replaceChildren()
    if (!rows.length) { host.append(el('p', {}, '尚无抽取候选。')); return }
    const list = el('ul')
    rows.forEach(row => {
      const value = JSON.parse(row.candidate_value)
      const item = el('li')
      const selectable = Boolean(value.metricCode && value.valueRaw && value.occurredAt) && row.state === 'candidate'
      if (selectable) item.append(el('input', { type: 'checkbox', value: row.id, 'aria-label': `核对候选 ${value.metricCode}` }))
      item.append(el('b', {}, value.metricCode ? `${value.metricCode} · ${value.valueRaw} ${value.unitRaw || ''} · ${value.occurredAt}` : '未结构化文本候选'))
      item.append(el('p', {}, `${row.state} · in_use=${row.in_use} · ${value.sourceLocator} · ${row.source_excerpt}`))
      list.append(item)
    })
    const confirm = el('button', { type: 'button', className: 'primary' }, '核实选中候选并入库')
    confirm.addEventListener('click', async () => {
      const candidateIds = [...host.querySelectorAll('input[type=checkbox]:checked')].map(input=>input.value)
      if (!candidateIds.length) { confirm.title='请先勾选有结构化字段的候选'; return }
      try { const result=await request('mineru/verify',{method:'POST',body:JSON.stringify({candidateIds})}); confirm.textContent=`已处理 ${result.results.length} 项`; await refreshMineru() }
      catch(error) { confirm.title=error.message; confirm.textContent='核对失败' }
    })
    host.append(list,confirm)
  }
  async function refreshMineru() {
    const panel=mineruPanel
    if (!panel) return
    const statusHost=panel.querySelector('[data-mineru-status]')
    try {
      const status=await request('mineru/status')
      statusHost.textContent=`Token：${status.token.configured?`${status.token.masked}（${status.token.source}）`:'未配置'}；本机路径：${status.token.path}；导入批次：${status.batches.map(row=>`${row.status}/${row.candidate_count}`).join('，')||'无'}；候选状态：${status.candidates.map(row=>`${row.state} ${row.count}`).join(' / ')||'无'}；云解析：${status.cloudState==='NOT_TESTED_NO_TOKEN'?'未实测-未配置Token':'未实测-云端返回前未验证成功路径'}`
    } catch(error) { statusHost.textContent=`MinerU 状态读取失败：${error.message}` }
  }
  async function loadMineru(panel) {
    if (!panel || mineruPanel===panel) return
    mineruPanel=panel
    const tokenForm=panel.querySelector('#mineru-token-form')
    tokenForm?.addEventListener('submit',async event=>{
      event.preventDefault()
      try { await request('mineru/token',{method:'POST',body:JSON.stringify({token:new FormData(tokenForm).get('token')})}); tokenForm.reset(); await refreshMineru() }
      catch(error) { panel.querySelector('[data-mineru-status]').textContent=`Token 保存失败：${error.message}` }
    })
    panel.querySelector('[data-mineru-import]')?.addEventListener('click',async event=>{
      const button=event.currentTarget, file=panel.querySelector('[data-mineru-file]').files[0]
      if (!file) { button.title='请先选择支持的 TXT、MD、CSV、PDF 或图片'; return }
      if (!activeSubject || activeSubject==='hcl-demo-record') { button.title='请选择或新建真实档案'; return }
      if (file.size>20*1024*1024) { button.title='文件超过 20 MiB'; return }
      try {
        const bytes=new Uint8Array(await file.arrayBuffer()); let binary=''; for(const byte of bytes) binary+=String.fromCharCode(byte)
        const result=await request('mineru/import',{method:'POST',body:JSON.stringify({subject_id:activeSubject,fileName:file.name,contentBase64:btoa(binary)})})
        if (result.status==='pending') {
          button.disabled=true; button.textContent='MinerU 正在申请、上传并解析…'
          const cloud=await request('mineru/extract-cloud',{method:'POST',body:JSON.stringify({documentId:result.documentId})})
          button.disabled=false; button.textContent='导入并抽取候选'
          if (cloud.state!=='extracted') throw new Error(`${cloud.state}: ${cloud.reason}${cloud.detail?` · ${cloud.detail}`:''}`)
          showMineruCandidates(panel.querySelector('[data-mineru-candidates]'),cloud.candidates||[]); await refreshMineru(); return
        }
        showMineruCandidates(panel.querySelector('[data-mineru-candidates]'),result.candidates||[]); await refreshMineru()
      } catch(error) { button.disabled=false; button.title=error.message; button.textContent='导入失败' }
    })
    await refreshMineru()
  }
  document.addEventListener('click', async event => {
    const review = event.target.closest('[data-hcl-review]')
    if (review) {
      try { await request('records/review', { method: 'POST', body: JSON.stringify({ record_id: review.dataset.hclReview, review_state: review.dataset.reviewState }) }); trialWorkspace = null; const panel = document.querySelector('#hcl-record-workspace'); if (panel) await renderSubjects(panel); return }
      catch (error) { review.title = error.message; return }
    }
    const button = event.target.closest('[data-trial-save]')
    if (!button) return
    try {
      await request('saved-trials', { method: 'POST', body: JSON.stringify({ subject_id: activeSubject, trial_id: button.dataset.trialSave }) })
      button.textContent = '已收藏'
      button.disabled = true
    } catch (error) { button.title = error.message; button.textContent = '收藏失败' }
  })
  window.addEventListener('message', async event => {
    if (event.source !== window.parent || event.origin !== location.origin) return
    if (event.data?.type !== 'hairy-cell-leukemia:directory-result') return
    if (event.data.error) { const panel = document.querySelector('#hcl-record-workspace'); if (panel) panel.setAttribute('data-directory-error', event.data.error); return }
    try { await request('root', { method: 'POST', body: JSON.stringify({ dir: event.data.dir }) }) }
    catch (error) { const panel = document.querySelector('#hcl-record-workspace'); if (panel) panel.setAttribute('data-directory-error', error.message) }
  })
  const observer = new MutationObserver(() => { if (document.querySelector('#hcl-backend-data-mount')) void load(); const workspace = document.querySelector('#trial-workspace'); if (workspace !== trialWorkspace) { trialWorkspace = null; void renderTrials(workspace) }; const mineru=document.querySelector('#mineru-panel'); if(mineru!==mineruPanel){mineruPanel=null;void loadMineru(mineru)} })
  observer.observe(document.documentElement, { childList: true, subtree: true })
  document.addEventListener('DOMContentLoaded', () => void load())
})()
