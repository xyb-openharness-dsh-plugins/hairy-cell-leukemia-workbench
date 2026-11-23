/* 由 scripts/build-client.mjs 从 src/client.js 生成，勿手改。 */
/* 面板参数来自 lib/layout.js，版本来自 lib/version.js（VERSION 派生）。 */
window.__ModuleLoader__.load({
  id: "@xyb-community/hairy-cell-leukemia-workbench",
  factory(require) {
    const React = require('react')
    /* 注入点：与 lib/layout.js 同源，客户端不许另写一份 0.65 */
    const __PANEL_LAYOUT__ = {"customFrame":true,"businessSide":"left","businessWidth":0.65,"businessWidthMin":0.55,"businessWidthMax":0.7}
    /* 会话面板参数（默认/最小/最大/步进）同源于 lib/layout.js */
    const __AGENT_PANE__ = {"default":0.35,"min":0.25,"max":0.45,"step":0.02,"narrowBelow":900,"drawerMax":420,"hideable":true,"resizable":true}
    const __VERSION__ = "0.1.7"

    const INJECT = ['desktopWorkbenches', 'uiWorkspace']
    const UI_ENTRY = '/api/hairy-cell-leukemia/ui/'
    const META = {"title":"毛细胞白血病患者资料工作台","description":"毛细胞白血病患者本机病程资料与复诊准备工作台，按来源整理检查、治疗经历、症状自述与待问问题；不作诊断或治疗建议。"}
    const theme = "/* Scope to business content; never style host navigation globally. */\n.wb-hairy-cell-leukemia {\n  --wb-paper: #f7faf8; --wb-surface: #ffffff; --wb-ink: #34413c;\n  --wb-muted: #596c62; --wb-line: #dce7df; --wb-mint: #e2f2ea;\n  --wb-mint-ink: #22664e; --wb-action: #b95023; --wb-action-ink: #ffffff;\n  --wb-pink: #f8e8eb; --wb-blue: #eaf1f6; --wb-yellow: #faf2d8;\n  --wb-radius: 18px; --wb-gap: 16px; --wb-group-gap: 24px;\n  color: var(--wb-ink); background: var(--wb-paper); font: 16px/1.65 -apple-system,BlinkMacSystemFont,\"PingFang SC\",\"Microsoft YaHei\",sans-serif;\n  font-variant-numeric: tabular-nums; min-width: 0; min-height: 0; container-type: inline-size;\n}\n.wb-hairy-cell-leukemia[data-font=large] { font-size: 19px; }\n.wb-hairy-cell-leukemia * { box-sizing: border-box; }\n.wb-hairy-cell-leukemia button,.wb-hairy-cell-leukemia input,.wb-hairy-cell-leukemia select { font: inherit; }\n.wb-hairy-cell-leukemia button { min-height: 44px; cursor: pointer; }\n.wb-hairy-cell-leukemia :focus-visible { outline: 3px solid var(--wb-mint-ink); outline-offset: 3px; }\n.wb-hairy-cell-leukemia .wb-primary { background: var(--wb-action); color: var(--wb-action-ink); border: 0; border-radius: 999px; padding: 9px 20px; }\n.wb-hairy-cell-leukemia .wb-flower { display: inline-block; width: 24px; height: 24px; flex: 0 0 auto; margin-inline-end: 10px; animation: wb-flower-turn 12s linear infinite; }\n@keyframes wb-flower-turn { to { transform: rotate(360deg); } }\n@media (prefers-color-scheme: dark) {\n  .wb-hairy-cell-leukemia { --wb-paper:#17231f; --wb-surface:#20322a; --wb-ink:#edf5ef; --wb-muted:#c0d2c6; --wb-line:#496354; --wb-mint:#294f3f; --wb-mint-ink:#a0ddbd; --wb-action:#f3a578; --wb-action-ink:#39200e; --wb-pink:#45333a; --wb-blue:#283d4c; --wb-yellow:#473e25; }\n}\n@media (prefers-reduced-motion: reduce) {\n  .wb-hairy-cell-leukemia .wb-flower { animation:none; }\n}\n"

    /* ---- 原生 AI 对话面板：宽度与草稿常量（家族同一契约） ----
     * 为什么骨架就带这套接线：check-agent-pane-contract 是 init check 链的一员，
     * 骨架若不接线，新仓第一天基线必红（2026-11-12 cidp-workbench 夜班实测，
     * 回流见 docs/LESSONS.md L90）。这里是与家族仓同一套判定：会话归属看
     * service.ownsSession / currentSession，不用 conversation prop 的真值判断
     * （customFrame 下宿主恒传一个隐藏的 conversation 容器，真值判断必误判）。 */
    const AGENT_MIN = 0.25
    const AGENT_MAX = 0.45
    const AGENT_DEFAULT = 0.35
    const AGENT_STEP = 0.02
    const NARROW_BELOW = 900
    const DRAWER_MAX = 420
    const WIDTH_KEY = 'hairy-cell-leukemia.agentWidth'
    const DRAFT_KEY = 'hairy-cell-leukemia.agentDraft'
    const NO_SESSION_CAPABILITY_NOTE = '宿主没有提供会话创建能力（service.newSession 不可用），AI 对话暂时打不开。'

    function loadWidth() {
      try {
        const saved = Number(localStorage.getItem(WIDTH_KEY))
        if (Number.isFinite(saved) && saved >= AGENT_MIN && saved <= AGENT_MAX) return saved
      } catch { /* 隐私模式忽略 */ }
      return AGENT_DEFAULT
    }
    function saveWidth(value) {
      try { localStorage.setItem(WIDTH_KEY, String(value)) } catch { /* 隐私模式忽略 */ }
    }
    const round4 = (n) => Math.round(n * 10000) / 10000
    const snapWidth = (n) => Math.min(AGENT_MAX, Math.max(AGENT_MIN, n))

    function buildPanel(React, host) {
      const h = React.createElement
      const { useState, useEffect, useRef } = React
      const service = host?.desktopWorkbenches

      /* ---------------- 会话归属（与家族各仓同一套判定） ---------------- */

      function currentSession() {
        if (typeof service?.currentSession === 'function') return service.currentSession() || null
        const snapshot = host?.sessions?.list?.getSnapshot?.()
        return snapshot?.current || Object.keys(snapshot?.byId || {}).find((id) =>
          (snapshot.byId[id]?.retainedBy?.mainView ?? 0) > 0) || null
      }
      function ownedSession() {
        const id = currentSession()
        if (!id || typeof service?.ownsSession !== 'function') return null
        return service.ownsSession(currentSession()) ? id : null
      }

      /* ---------------- 原生草稿：只填不发 ---------------- */

      function appendDraft(sessionId, prompt) {
        if (!sessionId || ownedSession() !== sessionId) throw new Error('会话已切换，请回到本工作台再操作')
        const scoped = host.sessions.scope?.(sessionId)
        const conversation = scoped?.get?.('conversation')
        if (!conversation) throw new Error('对话输入不可用')
        const input = conversation.input.for(scoped)
        const snapshot = input.state.getSnapshot()
        if (snapshot.occurrences?.length || (snapshot.phase && snapshot.phase !== 'plain')) {
          throw new Error('当前草稿含引用或正在提交，请先在原生会话里处理')
        }
        const current = snapshot.draft || ''
        input.setDraft(current.trim() ? `${current}\n\n${prompt}` : prompt)
      }

      let pendingDraft = null
      try {
        const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')
        if (saved?.sessionId && saved?.prompt) pendingDraft = saved
      } catch { /* 隐私模式忽略 */ }
      function rememberDraft(entry) {
        pendingDraft = entry
        try {
          if (entry) localStorage.setItem(DRAFT_KEY, JSON.stringify(entry))
          else localStorage.removeItem(DRAFT_KEY)
        } catch { /* 隐私模式忽略 */ }
      }
      function flushDraft() {
        if (!pendingDraft) return false
        try {
          appendDraft(pendingDraft.sessionId, pendingDraft.prompt)
          rememberDraft(null)
          return true
        } catch { return false /* composer 未就绪：留到下一轮 */ }
      }

      function onboardingPrompt() {
        return [
          `你正在协助我使用「${META.title}」。它只整理本机资料，不做诊断、不给处置建议、不做病情判定。`,
          '里面是我自己记录的病程与检查经过；分工：你帮我汇总已记录的内容、指出缺项；判断和处置由我和我的医生决定。',
          '没有记录的项请写"没有"，不要补写或推测；标了私密的内容不要复述。',
        ].join('\n')
      }

      /* ---------------- 样式（骨架阶段内联；M5 移植 public 主题） ---------------- */

      const rootStyle = { flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, background: 'var(--wb-paper, #f7faf8)' }
      const headerStyle = {
        display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', padding: '10px 16px',
        borderBottom: '1px solid var(--wb-line, #dce7df)', minHeight: 38,
        paddingInlineStart: 'var(--dsh-frame-leading-clearance, 0px)',
      }
      const hintStyle = { marginLeft: 'auto', color: 'var(--wb-muted, #596c62)', fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
      const bodyStyle = { position: 'relative', flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }
      const businessStyle = { flex: '1 1 auto', minWidth: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 16, padding: 20 }
      const paneStyle = {
        position: 'relative', flex: '0 0 auto', display: 'flex', flexDirection: 'column',
        minHeight: 0, overflow: 'hidden', background: 'var(--wb-surface, #fff)', borderLeft: '1px solid var(--wb-line, #dce7df)',
      }
      const drawerStyle = { position: 'absolute', inset: '0 0 0 auto', borderLeft: '1px solid var(--wb-line, #dce7df)', boxShadow: '-8px 0 24px rgba(0,0,0,0.14)' }
      const splitterStyle = {
        position: 'absolute', top: 0, bottom: 0, width: 1, marginRight: -0.5,
        zIndex: 2, background: 'var(--wb-line, #dce7df)', cursor: 'col-resize', touchAction: 'none',
      }
      const splitterHoverStyle = { ...splitterStyle, background: 'var(--wb-action, #b95023)', boxShadow: '0 0 6px rgba(185,80,35,0.55)' }
      const splitterDragStyle = { ...splitterHoverStyle, boxShadow: '0 0 10px rgba(185,80,35,0.8)' }
      const splitterHitStyle = { position: 'absolute', top: 0, bottom: 0, left: -5, width: 11, background: 'transparent', cursor: 'col-resize' }
      const dragShieldStyle = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 4, cursor: 'col-resize', background: 'transparent', touchAction: 'none' }
      const buttonStyle = { minHeight: 30, border: 0, borderRadius: 999, padding: '5px 12px', whiteSpace: 'nowrap', background: 'var(--wb-action, #b95023)', color: 'var(--wb-action-ink, #fff)', font: 'inherit', fontWeight: 600, cursor: 'pointer' }
      const ghostStyle = { ...buttonStyle, background: 'transparent', color: 'var(--wb-action, #b95023)', border: '1px solid var(--wb-line, #dce7df)' }
      const padStyle = { display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center', padding: 20, color: 'var(--wb-muted, #596c62)', fontSize: 12.5, lineHeight: 1.75 }
      const cardStyle = { background: 'var(--wb-surface, #fff)', border: '1px solid var(--wb-line, #dce7df)', borderRadius: 'var(--wb-radius, 18px)', padding: 20 }

      return function Panel({ conversation }) {
        const [health, setHealth] = useState(null)
        const [error, setError] = useState('')
        const [large, setLarge] = useState(false)
        const [attempt, setAttempt] = useState(0)
        const [width, setWidth] = useState(loadWidth)
        const [paneOpen, setPaneOpen] = useState(true)
        const [connecting, setConnecting] = useState(false)
        const [narrow, setNarrow] = useState(false)
        const [dragging, setDragging] = useState(false)
        const [hovering, setHovering] = useState(false)
        const [note, setNote] = useState('')
            const [dataDir, setDataDir] = useState('')
            const [subjects, setSubjects] = useState([])
            const [activeSubject, setActiveSubject] = useState('')
            const [subjectName, setSubjectName] = useState('')
            const [records, setRecords] = useState([])
            const [recordKind, setRecordKind] = useState('note')
            const [recordTitle, setRecordTitle] = useState('')
            const [recordContent, setRecordContent] = useState('')
            const [domainError, setDomainError] = useState('')
        const [, setSessionRevision] = useState(0)

        const dragHostRef = useRef(null)
        const frameRef = useRef(null)
        const creatingRef = useRef(false)

        /* customFrame 下宿主始终传 conversation 容器；无会话时只是 display:none。
           用归属服务判断当前工作台是否真的有会话，不能用 prop 是否为真值。 */
        const activeSession = ownedSession()
        const hasConversation = Boolean(activeSession)
        const canOpenSession = typeof service?.newSession === 'function'

            async function apiRequest(path, options = {}) {
              const response = await fetch(`/api/hairy-cell-leukemia/${path}`, {
                credentials: 'same-origin', ...options,
                headers: { 'content-type': 'application/json', ...(options.headers || {}) },
              })
              const result = await response.json().catch(() => ({}))
              if (!response.ok) throw new Error(result.message || result.error || `请求失败 (${response.status})`)
              return result
            }

            async function refreshWorkspace() {
              const [root, result] = await Promise.all([apiRequest('root'), apiRequest('subjects')])
              setDataDir(root.dir)
              setSubjects(result.subjects || [])
              const saved = localStorage.getItem('hairy-cell-leukemia.activeSubject')
              const next = (result.subjects || []).some(item => item.id === saved) ? saved : (result.subjects || [])[0]?.id || ''
              setActiveSubject(next)
              if (next) {
                localStorage.setItem('hairy-cell-leukemia.activeSubject', next)
                const response = await apiRequest(`records?subject_id=${encodeURIComponent(next)}`)
                setRecords(response.records || [])
              }
            }

            function clientRejectRoot(path) {
              const normalized = String(path || '').replaceAll('\\', '/').replace(/\/$/, '')
              const isHome = /^\/(Users|home)\/[^/]+$/.test(normalized) || normalized.startsWith('/Users/') && normalized.split('/').length === 3 || normalized.startsWith('/home/') && normalized.split('/').length === 3 || /^[A-Za-z]:\/Users\/[^/]+$/.test(normalized)
              const leaf = normalized.split('/').pop()?.toLowerCase()
              const isTempRoot = /^\/tmp\/?$/i.test(normalized)
              return normalized === '/' || isHome || isTempRoot || ['desktop', 'downloads', 'tmp', 'temp'].includes(leaf)
            }

            async function pickDataRoot() {
              setDomainError('')
              try {
                let dir
                if (typeof host?.uiWorkspace?.pickDirectory === 'function') dir = await host.uiWorkspace.pickDirectory()
                else if (typeof window.showDirectoryPicker === 'function') {
                  const handle = await window.showDirectoryPicker()
                  dir = handle?.path || handle?.fullPath
                  if (!dir) throw new Error('浏览器目录句柄不提供本机绝对路径；请在 DSH Desktop 中选择目录。')
                } else throw new Error('宿主目录选择能力不可用')
                if (!dir) { setDomainError('已取消目录选择；当前目录不变，可以再次点“配置目录”重试。'); return }
                if (clientRejectRoot(dir)) throw new Error('主目录、桌面、下载根目录和临时目录不能作为资料目录。')
                const result = await apiRequest('root', { method: 'POST', body: JSON.stringify({ dir }) })
                setDataDir(result.dir)
                setDomainError('')
                await refreshWorkspace()
              } catch (failure) { setDomainError(`配置目录失败：${failure.message}`) }
            }

            async function createMySubject() {
              setDomainError('')
              try {
                const result = await apiRequest('subjects', { method: 'POST', body: JSON.stringify({ display_name: subjectName }) })
                const subject = result.subject
                const updated = await apiRequest('subjects')
                setSubjects(updated.subjects || [])
                setActiveSubject(subject.id)
                localStorage.setItem('hairy-cell-leukemia.activeSubject', subject.id)
                setSubjectName('')
                setRecords([])
              } catch (failure) { setDomainError(`新建档案失败：${failure.message}`) }
            }

            async function selectSubject(id) {
              setActiveSubject(id)
              localStorage.setItem('hairy-cell-leukemia.activeSubject', id)
              try { setRecords((await apiRequest(`records?subject_id=${encodeURIComponent(id)}`)).records || []) }
              catch (failure) { setDomainError(`读取档案失败：${failure.message}`) }
            }

            async function createRecord() {
              setDomainError('')
              try {
                await apiRequest('records', { method: 'POST', body: JSON.stringify({ subject_id: activeSubject, kind: recordKind, title: recordTitle, content: recordContent }) })
                setRecordTitle(''); setRecordContent('')
                setRecords((await apiRequest(`records?subject_id=${encodeURIComponent(activeSubject)}`)).records || [])
              } catch (failure) { setDomainError(`保存记录失败：${failure.message}`) }
            }

        useEffect(() => {
          setError('')
          const controller = new AbortController()
          fetch('/api/hairy-cell-leukemia/health', { signal: controller.signal, credentials: 'same-origin' })
            .then(async (response) => {
              if (!response.ok) throw new Error(`服务连接失败 (${response.status})`)
              const result = await response.json()
              if (!controller.signal.aborted) setHealth(result)
            })
            .catch((failure) => { if (!controller.signal.aborted) setError(failure.message) })
          return () => controller.abort()
        }, [attempt])

          useEffect(() => {
            let active = true
            refreshWorkspace().catch(failure => { if (active) setDomainError(`读取工作区失败：${failure.message}`) })
            return () => { active = false }
          }, [attempt])

          useEffect(() => {
            if (!activeSubject) return
            let active = true
            apiRequest(`records?subject_id=${encodeURIComponent(activeSubject)}`).then(result => { if (active) setRecords(result.records || []) }).catch(failure => { if (active) setDomainError(`读取档案失败：${failure.message}`) })
            return () => { active = false }
          }, [activeSubject])

        // 挂载后消化未送达的草稿（composer 就绪一轮一次），并订阅会话变化触发重渲染。
        useEffect(() => {
          const interval = setInterval(() => { if (flushDraft()) setNote('草稿已填入会话，按回车发送') }, 500)
          const unsubscribe = service?.subscribe?.(() => {
            setSessionRevision((revision) => revision + 1)
            setNote('')
          })
          return () => { clearInterval(interval); unsubscribe?.() }
        }, [])

        // 窄屏判定用容器宽度而不是窗口宽度：宿主主区宽度不等于窗口宽度。
        useEffect(() => {
          const node = dragHostRef.current
          if (!node || typeof ResizeObserver !== 'function') return undefined
          const observer = new ResizeObserver((entries) => {
            const w = entries[0]?.contentRect?.width ?? 0
            setNarrow(w > 0 && w < NARROW_BELOW)
          })
          observer.observe(node)
          return () => observer.disconnect()
        }, [])

        const applyWidth = (next) => {
          const snapped = round4(snapWidth(next))
          setWidth(snapped)
          saveWidth(snapped)
        }
        const stopDrag = () => { dragHostRef.current = null; setDragging(false) }

        useEffect(() => {
          if (!dragging) return undefined
          const onMove = (event) => {
            const rect = dragHostRef.current?.getBoundingClientRect?.()
            if (!rect?.width) return
            applyWidth((rect.right - event.clientX) / rect.width)
          }
          document.addEventListener('pointermove', onMove)
          document.addEventListener('pointerup', stopDrag)
          document.addEventListener('pointercancel', stopDrag)
          return () => {
            document.removeEventListener('pointermove', onMove)
            document.removeEventListener('pointerup', stopDrag)
            document.removeEventListener('pointercancel', stopDrag)
          }
        }, [dragging])

        const onSplitterPointerDown = (event) => {
          event.preventDefault()
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 旧宿主无指针捕获 */ }
          dragHostRef.current = dragHostRef.current || event.currentTarget.parentElement
          setDragging(true)
        }
        const onSplitterKeyDown = (event) => {
          const delta = { ArrowLeft: AGENT_STEP, ArrowRight: -AGENT_STEP }[event.key]
          if (delta !== undefined) { event.preventDefault(); applyWidth(width + delta); return }
          if (event.key === 'Home') { event.preventDefault(); applyWidth(AGENT_MAX); return }
          if (event.key === 'End') { event.preventDefault(); applyWidth(AGENT_MIN) }
        }

        /* ---- 打开 / 复用 AI 会话（不自动发送） ---- */

        async function openAgent(prompt = null) {
          setNote('')
          if (!canOpenSession) { setNote(NO_SESSION_CAPABILITY_NOTE); return }
          const existing = ownedSession()
          if (existing) {
            setPaneOpen(true)
            if (prompt) {
              rememberDraft({ sessionId: existing, prompt })
              setNote(flushDraft() ? '已填入会话草稿，按回车发送' : '会话输入框还没就绪；内容已暂存')
            }
            return
          }
          // 快速连点时不并发创建出两条会话。
          if (creatingRef.current) return
          creatingRef.current = true
          setConnecting(true)
          try {
            // 优先用宿主默认工作区；没有可用工作区时把 undefined 交给宿主，
            // 由宿主按它的流程提示选择资料目录，并负责创建、绑定和激活会话。
            let workspaceId
            try { workspaceId = service.defaultWorkspace?.()?.workspaceId } catch { workspaceId = undefined }
            const id = await service.newSession(workspaceId)
            if (!id) {
              setNote('已取消资料目录选择，没有创建会话。可以再次点击「AI 对话」重试。')
              return
            }
            setPaneOpen(true)
            rememberDraft({ sessionId: id, prompt: prompt || onboardingPrompt() })
            setNote(flushDraft()
              ? '会话已就绪：草稿已填入右侧输入框，按回车发送'
              : '会话已就绪；输入框就绪后草稿会自动填入')
          } catch (error) {
            setNote(`没能调起会话：${error?.message ?? error}。可以再次点击「AI 对话」重试。`)
          } finally {
            creatingRef.current = false
            setConnecting(false)
          }
        }

        function onAgentClick() {
          if (!hasConversation) { void openAgent(); return }
          setPaneOpen((open) => !open)
          setNote('')
        }

        async function deliverContext(prompt) {
          const id = ownedSession()
          if (id) {
            setPaneOpen(true)
            rememberDraft({ sessionId: id, prompt })
            setNote(flushDraft() ? '已填入会话草稿，按回车发送' : '会话输入框还没就绪；内容已暂存')
            return
          }
          await openAgent(prompt)
        }

        // 业务页只认「自己 + 同源」发来的消息；handler 每轮换最新闭包，effect 只注册一次。
        const deliverRef = useRef(null)
        deliverRef.current = deliverContext
        useEffect(() => {
          async function onMessage(event) {
            const data = event.data
            if (!data || typeof data !== 'object') return
            if (frameRef.current && event.source !== frameRef.current.contentWindow) return
            if (event.origin !== window.location.origin) return
            if (data.type === 'hairy-cell-leukemia:pick-directory') {
              const source = event.source
              const reply = (payload) => source?.postMessage({ type: 'hairy-cell-leukemia:directory-result', ...payload }, event.origin)
              try {
                if (typeof host?.uiWorkspace?.pickDirectory !== 'function') throw new Error('宿主目录选择能力不可用')
                const dir = await host.uiWorkspace.pickDirectory()
                if (!dir) { reply({ error: '已取消目录选择；当前目录未改变，可再次选择。' }); return }
                const response = await fetch('/api/hairy-cell-leukemia/root', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dir }) })
                const result = await response.json().catch(() => ({}))
                if (!response.ok) throw new Error(result.message || result.error || `目录设置失败 (${response.status})`)
                setDomainError('')
                reply({ dir: result.dir })
              } catch (failure) { setDomainError(`配置目录失败：${failure.message}`); reply({ error: failure.message }) }
              return
            }
            if (data.type === 'hairy-cell-leukemia:agent-open') { void openAgent(); return }
            if (data.type !== 'hairy-cell-leukemia:agent-draft') return
            const prompt = typeof data.prompt === 'string' ? data.prompt.trim() : ''
            if (prompt) void deliverRef.current?.(prompt.slice(0, 8000))
          }
          window.addEventListener('message', onMessage)
          return () => window.removeEventListener('message', onMessage)
        }, [])

        const agentLabel = !canOpenSession
          ? 'AI 对话暂不可用'
          : connecting ? '正在连接…'
            : !hasConversation ? 'AI 对话'
              : paneOpen ? '收起 AI 对话' : '打开 AI 对话'
        // 能力缺失时的说明不能被会话订阅回调里的 setNote('') 冲掉：渲染期兜一层。
        const shownNote = note || (canOpenSession ? '' : NO_SESSION_CAPABILITY_NOTE)

        const percent = Math.round(width * 100)
        const paneVisible = paneOpen && (hasConversation || connecting)
        const currentSubject = subjects.find(subject => subject.id === activeSubject)
        const recordKinds = [['symptom','症状'],['lab','检查'],['diagnosis','诊断资料'],['treatment','治疗经历'],['visit','就诊'],['question','待问问题'],['note','备注'],['document','资料记录']]

        return h('main', { className: 'wb-hairy-cell-leukemia', 'data-font': large ? 'large' : 'standard', style: rootStyle },
          // 首个子元素必须是语义 <header>：避让 macOS 窗口按钮（--dsh-frame-leading-clearance）。
          h('header', { style: headerStyle },
            h('strong', null, META.title),
            h('span', { 'aria-live': 'polite' }, health ? `v${health.version}` : '连接中'),
            h('button', { type: 'button', 'aria-pressed': large, onClick: () => setLarge(!large) }, large ? '标准字' : '大字'),
            h('button', { type: 'button', style: ghostStyle, onClick: pickDataRoot, 'aria-label': dataDir ? `配置目录：当前 ${dataDir}` : '配置资料目录' }, '配置目录'),
            h('span', { style: hintStyle, title: shownNote || '界面由业务区提供' },
              shownNote || '本机数据 · 仅回顾不解读'),
            h('button', {
              type: 'button',
              style: buttonStyle,
              onClick: onAgentClick,
              disabled: !hasConversation && !canOpenSession,
              'aria-label': `AI 对话：${agentLabel}`,
            }, agentLabel),
            hasConversation && paneOpen && h('button', {
              type: 'button', style: ghostStyle, onClick: () => setPaneOpen(false),
              'aria-label': '收起 AI 对话面板',
            }, '×')),
          h('style', null, theme),
          h('div', { ref: dragHostRef, style: bodyStyle },
            h('div', { style: businessStyle },
                h('iframe', { ref: frameRef, src: UI_ENTRY, title: META.title, style: { border: 0, width: '100%', height: '100%', minHeight: 0, flex: 1, background: '#f7faf8' }, onError: () => setDomainError('工作台页面加载失败；请重试或查看服务错误。') })),
            // 分隔线夹在业务区与会话之间；业务区为主列，原生会话固定在右侧。
            !narrow && paneVisible && h('div', {
              role: 'separator',
              'aria-orientation': 'vertical',
              'aria-label': '调整 AI 对话面板宽度',
              'aria-valuemin': Math.round(AGENT_MIN * 100),
              'aria-valuemax': Math.round(AGENT_MAX * 100),
              'aria-valuenow': percent,
              tabIndex: 0,
              style: {
                ...(dragging ? splitterDragStyle : hovering ? splitterHoverStyle : splitterStyle),
                right: `${percent}%`,
              },
              onPointerDown: onSplitterPointerDown,
              onPointerEnter: () => setHovering(true),
              onPointerLeave: () => setHovering(false),
              onKeyDown: onSplitterKeyDown,
            },
              h('span', { style: splitterHitStyle, 'aria-hidden': 'true' })),
            // 原生会话始终挂载：隐藏走 display，不卸载（否则丢输入框与草稿状态）。
            h('aside', {
              style: {
                ...paneStyle,
                ...(narrow ? drawerStyle : null),
                width: narrow ? `min(92%, ${DRAWER_MAX}px)` : `${percent}%`,
                display: paneVisible ? 'flex' : 'none',
              },
              'aria-label': 'AI 对话',
              'aria-hidden': paneVisible ? undefined : 'true',
            }, hasConversation && conversation ? conversation : h('div', { style: padStyle },
              h('b', null, connecting ? '正在准备 AI 对话' : 'AI 对话还没开始'),
              h('span', null, connecting
                ? '宿主正在恢复会话或等待你选择资料目录。'
                : '点顶栏「AI 对话」创建或打开本工作台的原生会话。'),
              h('span', null, '没有会话也不影响记录：业务区的资料整理照常可用。'))),
            dragging && !narrow && h('div', { 'aria-hidden': 'true', style: dragShieldStyle })))
      }
    }

    function apply(ctx) {
      const Panel = buildPanel(React, ctx)
      ctx.effect(() => ctx.desktopWorkbenches.register({"title":"毛细胞白血病患者资料工作台","repository":"https://github.com/xyb-openharness-dsh-plugins/hairy-cell-leukemia-workbench","description":"毛细胞白血病患者本机病程资料与复诊准备工作台，按来源整理检查、治疗经历、症状自述与待问问题；不作诊断或治疗建议。","customFrame":true}, Panel))
    }


    return { apply, inject: INJECT }
  }
})
