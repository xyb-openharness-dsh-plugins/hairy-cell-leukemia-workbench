const norm = value => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase()

function parseCriteria(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    const rows = Array.isArray(parsed) ? parsed : parsed?.criteria
    if (!Array.isArray(rows)) return null
    const valid = rows.filter(row => row && typeof row === 'object' && typeof (row.kind || row.field) === 'string' && typeof (row.expected || row.value) === 'string')
    return valid.length === rows.length && valid.length ? valid : null
  } catch { return null }
}

export function matchTrials(trials, records) {
  const confirmed = (records || []).filter(row => row.review_state === 'confirmed')
  return (trials || []).map(trial => {
    const criteria = parseCriteria(trial.criteria)
    if (!criteria) return { ...trial, matched: 0, compared: 0, waiting: 0, pct: null, tier: '资料不足', note: '条目无法结构化；待确认条件需核对方案原文。' , evidence: [] }
    const evidence = criteria.map(criterion => {
      const kind = criterion.kind || criterion.field
      const expected = criterion.expected || criterion.value
      const record = confirmed.find(row => row.kind === kind)
      if (!record) return { state: '待确认', kind, requirement: expected, note: '需核对患者资料' }
      const actual = `${record.title} ${record.content}`
      const met = norm(actual).includes(norm(expected))
      return { state: met ? '符合' : '不符合', kind, requirement: expected, record: actual, source: record.source_ref || record.title }
    })
    const compared = evidence.filter(row => row.state === '符合' || row.state === '不符合').length
    const matched = evidence.filter(row => row.state === '符合').length
    const waiting = evidence.length - compared
    const pct = compared >= 2 ? Math.round((matched / compared) * 100) : null
    const tier = pct == null ? '资料不足' : pct === 100 ? '字段都对得上' : pct > 0 ? '部分对得上' : '当前暂无符合项'
    return { ...trial, matched, compared, waiting, pct, tier, evidence, note: pct == null ? '可对照项少于 2；不显示百分数。' : '字面资料对照仅供整理，不是入组资格；登记条件需人工核对。' }
  })
}
