;(function () {
  'use strict'
  const API = '/api/hairy-cell-leukemia'
  const kinds = [['symptom','症状'],['lab','检查'],['diagnosis','诊断资料'],['treatment','治疗经历'],['visit','就诊'],['question','待问问题'],['note','备注'],['document','资料记录']]
  let activeSubject = ''
  let records = []
  let trialWorkspace = null
  const request = async (path, options = {}) => {
    const response = await fetch(`${API}/${path}`, { credentials: 'same-origin', ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || data.error || `请求失败 (${response.status})`)
    return data
  }
  const el = (tag, attrs = {}, text = '') => { const node = document.createElement(tag); for (const [key, value] of Object.entries(attrs)) { if (key.startsWith('aria-') || key.startsWith('data-')) node.setAttribute(key, value); else node[key] = value } if (text) node.textContent = text; return node }
  async function load() {
    try { await request('health') } catch { return }
    const main = document.querySelector('#main')
    if (!main || main.querySelector('#hcl-record-workspace')) return
    const panel = el('section', { id: 'hcl-record-workspace', className: 'card info-card' })
    panel.innerHTML = '<h2>我的本机档案</h2><p>演示资料只供看界面；新建档案及记录会写入 SQLite。</p><div data-hcl-subjects></div><div data-hcl-records></div>'
    main.prepend(panel)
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
    const content = el('textarea', { maxLength: 20000, rows: 3, placeholder: '内容可留空，稍后补充', 'aria-label': '记录内容' })
    const save = el('button', { type: 'submit', disabled: Boolean(subject?.is_demo), className: 'primary' }, '保存记录')
    const alert = el('p', { role: 'alert' })
    form.append(el('h3', {}, '添加记录'), kind, title, content, save, alert)
    form.addEventListener('submit', async event => {
      event.preventDefault()
      try { await request('records', { method: 'POST', body: JSON.stringify({ subject_id: activeSubject, kind: kind.value, title: title.value, content: content.value }) }); title.value = ''; content.value = ''; await renderRecords(panel) }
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
  const observer = new MutationObserver(() => { if (document.querySelector('#main')) void load(); const workspace = document.querySelector('#trial-workspace'); if (workspace !== trialWorkspace) { trialWorkspace = null; void renderTrials(workspace) } })
  observer.observe(document.documentElement, { childList: true, subtree: true })
  document.addEventListener('DOMContentLoaded', () => void load())
})()
