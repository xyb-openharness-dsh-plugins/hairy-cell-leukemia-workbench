/* 唯一演示源：数据为合成的界面测试样例，不是病例或医学数值依据。 */
window.HCL_DEMO = {
  profiles: [
    {
      id: 'demo-recent', name: '林女士', tag: '初次整理', synthetic: true,
      summary: '记录较少 · 用于观察空白档案如何开始',
      labs: [
        { date: '2026-09-12', label: '血常规', source: '合成检查报告 A', values: { WBC: 5.8, HGB: 126, PLT: 168, ANC: 3.1 } }
      ],
      events: [{ date: '2026-09-12', kind: '资料整理', label: '添加合成检查报告' }],
      notes: ['想问医生：下一次复诊需要带哪些报告？']
    },
    {
      id: 'demo-followup', name: '周先生', tag: '长期记录', synthetic: true,
      summary: '记录较多 · 用于展示资料、检查与事件时间线',
      labs: [
        { date: '2025-12-02', label: '血常规', source: '合成检查报告 B1', values: { WBC: 4.8, HGB: 121, PLT: 144, ANC: 2.4 } },
        { date: '2026-03-14', label: '血常规', source: '合成检查报告 B2', values: { WBC: 5.1, HGB: 124, PLT: 151, ANC: 2.7 } },
        { date: '2026-06-16', label: '血常规', source: '合成检查报告 B3', values: { WBC: 4.3, HGB: 119, PLT: 139, ANC: 2.1 } },
        { date: '2026-09-20', label: '血常规', source: '合成检查报告 B4', values: { WBC: 4.6, HGB: 122, PLT: 146, ANC: 2.3 } }
      ],
      events: [
        { date: '2025-12-02', kind: '就诊记录', label: '门诊资料整理' },
        { date: '2026-03-18', kind: '治疗记录', label: '治疗经历（合成条目）' },
        { date: '2026-06-16', kind: '就诊记录', label: '复诊问题已记录' },
        { date: '2026-09-20', kind: '治疗记录', label: '治疗经历（合成条目）' }
      ],
      notes: ['想问医生：这些检查报告应如何一起回顾？', '记下本人对日常状态的描述，不做系统判读。']
    }
  ],
  trials: [
    { fictional: true, title: '研究示例 A · 仅用于检索交互预览', fields: ['成人', '研究阶段未知'], location: '示例地区', state: '示例状态' },
    { fictional: true, title: '研究示例 B · 仅用于匹配卡预览', fields: ['疾病名称待核', '年龄待核'], location: '示例地区', state: '示例状态' }
  ],
  snapshotMeta: { realLoaded: 0, fictional: 2, returned: 2, snapshotDate: null, fullScan: false, channels: [] }
}
