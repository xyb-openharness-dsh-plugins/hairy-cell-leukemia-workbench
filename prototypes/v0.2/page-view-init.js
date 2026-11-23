import { createPageView } from '../../assets/patterns/page-view.js'

const pageView = createPageView({ crumbRoot: '毛细胞白血病资料' })
pageView.defineAll([
  {
    key: 'report', title: '报告详情', crumb: '报告详情',
    render: (body) => {
      body.innerHTML = '<section class="pv-inner"><p class="pv-note">合成示例 · 非真实病历</p><h2>血液检查摘要</h2><p>此示例仅演示报告信息回源。数值与结论均为虚构。</p><button class="pv-btn" type="button" data-pv-original>查看报告原文</button></section>'
      body.querySelector('[data-pv-original]').addEventListener('click', () => pageView.open('original'))
    }
  },
  {
    key: 'original', title: '报告原文', crumb: '报告原文',
    render: (body) => { body.innerHTML = '<section class="pv-inner"><h2>报告原文</h2><p>本原型不包含真实报告文件。</p></section>' }
  },
  {
    key: 'labs', title: '化验记录', crumb: '化验记录',
    render: (body) => { body.innerHTML = '<section class="pv-inner"><h2>检查与指标</h2><p>检查记录列表由用户提供的资料支持。</p></section>' }
  },
  {
    key: 'chart', title: '检查趋势图', crumb: '检查趋势图',
    render: (body) => { body.innerHTML = '<section class="pv-inner"><h2>检查趋势图</h2><p>示例曲线按单项全期范围归一化。</p></section>' }
  }
])

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-open]')
  if (!trigger) return
  const key = trigger.dataset.open
  if (['report', 'labs', 'chart'].includes(key)) pageView.open(key)
})

window.addEventListener('hashchange', () => pageView.openFromHash())
pageView.openFromHash()
