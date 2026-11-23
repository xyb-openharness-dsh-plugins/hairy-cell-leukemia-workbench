# 里程碑证据

## M0 基线（2026-11-23，完成）

- 交付物：starter `scripts/init.mjs` 净起盘生成 275 文件；项目配置仅用于初始化，不含密钥。starter 静态检查 `staticPass=true` 且无脚本 errors；M0 关闭。余下的运行闸门失败不归入静态骨架通过。病种九件已生成草案，见 `SPEC.md`、`DEV-REQUIREMENTS.md`、`DIFF-MATRIX.md`、`PATIENT-FLOW.md`、`SCENARIOS.md`、`USER-RESEARCH.md`、`INTERACTION-DESIGN.md`、`CLINICAL-DATA.md`、`DEV-PLAN.md`。
- 验证：`npm run check` → EXIT=1；检查器摘要 `staticPass=true`、`errors=[]`；后续 `check-data-dir` 报 ①无真实选择动作、②拒绝清单未接、③patch/config.root 与 dsh 读取未接。静态基线可解析，不等于产品检查全绿。
- 未验证：M0 关闭条件要求的领域文档完整原创及真实配置目录实现尚未满足；临床数据快照/原型尚无，两个子检查 SKIP 不算覆盖。

## M1 研究（进行中）

- 交付物：`CLINICAL-DATA.md` 来源台账与十主题初核；`USER-RESEARCH.md` 0 访谈声明；差异化假设见 `DIFF-MATRIX.md`。
- 来源：2023 中国 HCL 指南 PubMed PMID 38503518 / PMCID PMC10834873；NCI 患者与专业 PDQ；BACKLOG NCCN #27 v1.2025 标签。指南专业内容未由临床人员复核；NCCN 全文未取得。
- 未验证：菜单一级重名率、患者重要性、临床安全措辞和 G1 签认均未通过。

## M2 交互原型（原型证据完成，确认待审）

- 原型：`prototypes/v0.2/index.html`，本仓 served URL `http://127.0.0.1:8128/prototypes/v0.2/index.html`；7 个工作区路由、合成双档案、首页曲线/事件泳道、筛选/收藏示意、疾病概要双入口、AI 宿主模拟、共享整页视图 pattern。
- 疾病概要探针：`node scripts/probe-disease-primer.mjs --url http://127.0.0.1:8128/prototypes/v0.2/index.html` → EXIT=0，10/10；自测 → EXIT=1，注入 P3/P5/P8 三项失败并显示“自测通过”。
- 整页视图探针：`node scripts/probe-page-view.mjs --url http://127.0.0.1:8128/prototypes/v0.2/index.html` → EXIT=0，13/13；自测 → EXIT=0，A1/A9/A10 三个注入缺陷全部报红。
- 路由探针：`node scripts/probe-hairy-cell-leukemia-m2.mjs --url http://127.0.0.1:8128/prototypes/v0.2/index.html` → EXIT=0，9/9，7/7 transitions；自测 → EXIT=0，移除资料箱入口时 M2-ROUTES 报红。
- 待审：0 患者访谈、0 临床复核，0 用户确认；无真实试验池、无真实档案写库、无真实目录挂载、无真实 DSH session；T2 全仓范围覆写待晨审追认。原型不等于业务完工。

## M3/M4 初始实现证据（进行中，未通过硬门禁）

- M3：建立 canonical SQLite v1 migration `schema/0001_initial.sql`（SHA-256 `fb8dc56e64fd8ae6ab9341728c14ce604b59f6d8ba1536390961847c1edf3949`）、共享 API module、DSH 注册服务与开发服务器入口；客户端已接真实目录 picker、subject 创建/切换与 8 类记录写入。测试 `test/workbench-store.test.mjs` 验证 8 类 API 落库、demo 只读、主体隔离及 root 重开持久化；`check-data-dir` / `check-patient-create` 通过。仍未通过 M3 全链路：DSH 真宿主和 dev-server HTTP 路径未实测，产品公开包构建 `migrate-public` 仍失败于旧病种替换点。
- M4：`scripts/fetch-hairy-cell-leukemia-trials-2026.mjs` 通过本机统一试验 MCP stdio initialize / initialized / `get_source_status` / `search_trials` 完成诊断与两次尝试。`get_source_status` 只证明 4 个适配入口 READY，不等于结果检索成功。最终快照 `research/hairy-cell-leukemia/2026-11-23-final/`：attempted=4，SUCCESS/NO_RESULTS=0，实际查过通道=0，返回 records=0；状态：chinadrugtrials DENIED/CHINADRUGTRIALS_NO_RESULT_TABLE；chictr_online FAILED/UPSTREAM_MCP_FAILED；ctv FAILED/UPSTREAM_UNKNOWN_ERROR；ictrp FAILED/UPSTREAM_UNKNOWN_ERROR。不能得出“无相关研究”。含 manifest、逐来源 JSON、完整 MCP response、`trials-2026.jsonl`、`trials.sqlite`、`source-status.json`、README；cutoff 日期未由上游返回，2026-11-23 仅代表检索日。`check-trial-snapshot.mjs research/hairy-cell-leukemia/2026-11-23-final` → EXIT=0，一致性计数 JSONL=0 / SQLite=0 / source status=4。
- M4 状态：研究发现不足，不可为可用临床候选池；重跑后上游终态未改变。页面必须明示 4 个失败通道，不得将失败计为已查或展示匹配百分数。

## D3 原子修复：HCL public UI 构建与入口（2026-11-23）

- 构建：`npm run build:version && node scripts/build-client.mjs && npm run build:public` → EXIT=0；版本 v0.1.1；public 白名单 13 文件；`SHOW_STYLE_PICKER=false` 在构建产物内生效。`scripts/migrate-public.mjs --self-test` → 6/6（单项结果）。
- 接线：DSH 主服务提供 `/api/hairy-cell-leukemia/ui/` 及白名单静态文件；客户端 `UI_ENTRY` 指向同一路径；`data-ui.js` 接入原型页面。`npm run pack:check` 与真实 DSH HTTP iframe 尚待单独验证。
- 静态验证：`check-workbench-package` `staticPass=true/errors=[]`；`check-ui-parity` 通过；`check-agent-pane-contract` pass；`check-derivative-leftovers` 65 文件/25 词表、0 命中；快照一致性通过（1 snapshot，JSONL=0、SQLite=0、sourceStatuses=4）。
- 边界：以上不代表完整 `npm run check` 全绿、DSH Desktop 实机通过或临床功能闭环；患者访谈=0、临床复核=0。

## D3 原子修复：临床试验四段 API/UI（2026-11-23）

- API：`GET /api/hairy-cell-leukemia/trials` 支持 keyword/status/phase/region 筛选，并返回全表 `total`、本次 `returned`、快照日期、4 个逐源终态与 `honestyNote`；`POST /trials/match` 对已由用户核实的 subject 记录与 JSON 结构化登记条件作字面匹配，待核字段按 0 计入 matched、但不增加 compared；`compared < 2` 时 `pct=null`；另返回四档标签和逐条证据；`GET/POST /saved-trials` 以 subject_id 隔离收藏，demo subject 拒绝写入。
- UI：clinical 工作区提供匹配资料、条件检索、当前档案收藏三个视图，结果从本机 API 读取；失败通道显示 DENIED/FAILED 与原因码。当前快照为 0 条，匹配实际没有候选。含合成 DB fixture 的测试验证非空未结构化候选不会生成百分数，并可写入档案收藏。自动比较研究纳入条件尚未实现，不能把此步当作临床可用匹配。
- HTTP：临时 dev-server `http://127.0.0.1:19037` 仅用于本次检查后已停止；UI 200、trial total/returned 0/0、source terminals 4、DENIED/FAILED 4、match total/rows 0/0、saved GET 200。不会留下本地测试配置目录。
- 验证：`npm test` → 6/6；合成 fixture 覆盖 100/50/0% 与 compared<2、确认状态、保存重复无副作用；`check-trial-chain` → PASS；`check-trial-matching` → PASS；`check-placeholder-free` → 0；`check-ui-parity` → PASS；M2 9/9、primer 10/10、page-view 13/13。
- 仍失败项：全量 `npm run check` 在 `check-primer-links` L13 失败，因该通用门禁要求 HCL 治疗全景含固定出口句与 staging 排序语句；HCL NCI 资料明确无一般认可 staging，不能编造排序，故保留失败，不改断言/哈希。`npm run audit` 另报未建 `DEV-REQUIREMENTS-<日期>.md`、README 缺疾病概要节、缺 `schema/freeze-contract.md` 三项和 primer trend 待人工。
