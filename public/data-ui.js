;(function () {
  'use strict'
  const API = '/api/hairy-cell-leukemia'
  const kinds = [['symptom','症状'],['lab','检查'],['diagnosis','诊断资料'],['treatment','治疗经历'],['visit','就诊'],['question','待问问题'],['note','备注'],['document','资料记录']]
  let activeSubject = ''
  let records = []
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
    records.forEach(row => listing.append(el('li', {}, `${row.occurred_at || '日期未填'} · ${row.title} · ${row.review_state}`)))
    host.append(form, el('h3', {}, '已保存记录'), listing)
  }
  window.addEventListener('message', async event => {
    if (event.source !== window.parent || event.origin !== location.origin) return
    if (event.data?.type !== 'hairy-cell-leukemia:directory-result') return
    if (event.data.error) { const panel = document.querySelector('#hcl-record-workspace'); if (panel) panel.setAttribute('data-directory-error', event.data.error); return }
    try { await request('root', { method: 'POST', body: JSON.stringify({ dir: event.data.dir }) }) }
    catch (error) { const panel = document.querySelector('#hcl-record-workspace'); if (panel) panel.setAttribute('data-directory-error', error.message) }
  })
  const observer = new MutationObserver(() => { if (document.querySelector('#main')) void load() })
  observer.observe(document.documentElement, { childList: true, subtree: true })
  document.addEventListener('DOMContentLoaded', () => void load())
})()
