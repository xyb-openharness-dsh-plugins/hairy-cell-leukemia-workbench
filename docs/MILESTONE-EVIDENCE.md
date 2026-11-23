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

- M3：建立 canonical SQLite v1 migration `schema/0001_initial.sql`（SHA-256 `fb8dc56e64fd8ae6ab9341728c14ce604b59f6d8ba1536390961847c1edf3949`）、共享 API module、DSH 注册服务与开发服务器入口；客户端已接真实目录 picker、subject 创建/切换与 8 类记录写入。测试 `test/workbench-store.test.mjs` 验证 8 类 API 落库、demo 只读、主体隔离及 root 重开持久化；`check-data-dir` / `check-patient-create` 通过。HCL `migrate-public` 后已修复并构建通过；dev-server 的 UI/API HTTP 路径有后续端到端实测，DSH Desktop 真宿主仍未核验。
- M4：`scripts/fetch-hairy-cell-leukemia-trials-2026.mjs` 通过本机统一试验 MCP stdio initialize / initialized / `get_source_status` / `search_trials` 完成诊断与两次尝试。`get_source_status` 只证明 4 个适配入口 READY，不等于结果检索成功。最终快照 `research/hairy-cell-leukemia/2026-11-23-final/`：attempted=4，SUCCESS/NO_RESULTS=0，实际查过通道=0，返回 records=0；状态：chinadrugtrials DENIED/CHINADRUGTRIALS_NO_RESULT_TABLE；chictr_online FAILED/UPSTREAM_MCP_FAILED；ctv FAILED/UPSTREAM_UNKNOWN_ERROR；ictrp FAILED/UPSTREAM_UNKNOWN_ERROR。不能得出“无相关研究”。含 manifest、逐来源 JSON、完整 MCP response、`trials-2026.jsonl`、`trials.sqlite`、`source-status.json`、README；cutoff 日期未由上游返回，2026-11-23 仅代表检索日。`check-trial-snapshot.mjs research/hairy-cell-leukemia/2026-11-23-final` → EXIT=0，一致性计数 JSONL=0 / SQLite=0 / source status=4。
- M4 状态：研究发现不足，不可为可用临床候选池；重跑后上游终态未改变。页面必须明示 4 个失败通道，不得将失败计为已查或展示匹配百分数。

## D3 原子修复：HCL public UI 构建与入口（2026-11-23）

- 构建：`npm run build:version && node scripts/build-client.mjs && npm run build:public` → EXIT=0；版本 v0.1.1；public 白名单 13 文件；`SHOW_STYLE_PICKER=false` 在构建产物内生效。`scripts/migrate-public.mjs --self-test` → 6/6（单项结果）。
- 接线：DSH 主服务提供 `/api/hairy-cell-leukemia/ui/` 及白名单静态文件；客户端 `UI_ENTRY` 指向同一路径；`data-ui.js` 接入原型页面。`npm run pack:check` 与真实 DSH HTTP iframe 尚待单独验证。
- 静态验证：`check-workbench-package` `staticPass=true/errors=[]`；`check-ui-parity` 通过；`check-agent-pane-contract` pass；`check-derivative-leftovers` 65 文件/25 词表、0 命中；快照一致性通过（1 snapshot，JSONL=0、SQLite=0、sourceStatuses=4）。
- 边界：以上不代表完整 `npm run check` 全绿、DSH Desktop 实机通过或临床功能闭环；患者访谈=0、临床复核=0。

## D3 原子修复：临床试验四段 API/UI（2026-11-23）

- API：`GET /api/hairy-cell-leukemia/trials` 支持 keyword/status/phase/region 筛选，并返回全表 `total`、本次 `returned`、快照日期、4 个逐源终态与 `honestyNote`；`POST /trials/match` 对已由用户核实的 subject 记录与 JSON 结构化登记条件作字面匹配，待核字段按 0 计入 matched、但不增加 compared；`compared < 2` 时 `pct=null`；另返回四档标签和逐条证据；`GET/POST /saved-trials` 以 subject_id 隔离收藏，demo subject 拒绝写入。
- UI：clinical 工作区提供匹配资料、条件检索、当前档案收藏三个视图，结果从本机 API 读取；失败通道显示 DENIED/FAILED 与原因码。当前快照为 0 条，匹配实际没有候选。含合成 DB fixture 的测试验证 100/50/0 四档与 `compared<2` 不生成百分数、候选核实和收藏幂等。比较采用结构化条件与已核实记录的字面比较，不作临床判断。
- HTTP：临时 dev-server `http://127.0.0.1:19037` 仅用于本次检查后已停止；UI 200、trial total/returned 0/0、source terminals 4、DENIED/FAILED 4、match total/rows 0/0、saved GET 200。不会留下本地测试配置目录。
- 验证：`npm test` → 6/6；合成 fixture 覆盖 100/50/0% 与 compared<2、确认状态、保存重复无副作用；`check-trial-chain` → PASS；`check-trial-matching` → PASS；`check-placeholder-free` → 0；`check-ui-parity` → PASS；M2 9/9、primer 10/10、page-view 13/13。
- 仍失败项：全量 `npm run check` 仅在 `check-primer-links` L13 失败：已加入规定的患者安全免责声明，但通用检查器仍要求将治疗全景按病期/线序或受累器官/病情轻重排列。NCI 资料明确 HCL 无一般认可 staging，也不支持后两种排序；未编造排序或修改断言/哈希。`npm run audit` 后续复跑 40/40，primer trend 已解析通过。

## D3 原子修复：MinerU 本机链切片（2026-11-23）

- Migration：`schema/0002_mineru.sql` 新建 import_batches / metric_defs / lab_results / import_conflicts；v1 `schema/0001_initial.sql` 哈希冻结不变。
- 密钥：配置根 `secrets/mineru-token`，目录权限 0700、文件权限 0600；状态只回显后4位、来源和绝对路径；不记录实际 Token。若环境变量设置则仅作文件缺失时的兜底。
- 导入与抽取：服务登记真实档案的 TXT/MD/CSV，原件本地保存；CSV 结构行映射到 `import_candidates`，非结构文本作为原始文本候选；候选默认 `in_use=0`、`state=candidate`。
- 核对：用户勾选后验证结构字段，写入 metric_defs/lab_results；同档案/指标/日期/值重复保留候选 `in_use=0` 并记录 import_conflicts。
- Dev-server HTTP E2E：UI=200；TXT/MD/CSV 导入均 201 且各生成1候选；CSV核对→confirmed；重复行→conflict；Token mask=`••••test`、文件 mode=`600`；无 Token 云调用→401/UNAUTHORIZED；已有合成Token时→501/NOT_TESTED（未调用云端）。测试配置目录已清理。
- 验证：`npm test` → 7/7；包格式与schema快照门禁待D1全量复跑。DSH 注册路径与 dev-server 调用同一 `createWorkbenchApi`；目标 Desktop 尚未启动/装机验证。
- 未实现/未实测：PDF/图像 MinerU 申请、上传、轮询、full.md 解包成功链；当前 HTTP E2E 不代表 DSH 实机安装。

## M9 starter 回流（2026-11-23，本地未推送）

- Starter commit `dc3cc8f`：初始化器默认生成 `check-trial-matching.mjs` 并集成 npm check；check-starter 校验模板和链路；新增 `trial-matching-gate-integration.test.mjs`。
- 验证：`check-starter` 266 files / PASS；模板 `--self-test` 11/11；Starter `npm test` 74/74；临时配置净起盘后确认脚本生成、默认命令集成并自测通过。远端未推送。

## D1 全量自检（2026-11-23）

- `npm run check`：除 `check-primer-links` L13 外，其余 check 链通过；唯一失败为模板要求的治疗景观排序语句与 HCL 无一般认可 staging 的来源事实冲突。四段患者安全免责声明已加入；没有改断言或哈希。
- `npm test`：7/7；`npm run audit`：40/40，0 失败、0 待人工；`npm run pack:check`：75 文件，版本 v0.1.4。
- 七门禁 `--self-test`：data-dir badFails=4/goodPass；trial-chain 正反例 PASS；patient-create 4项反例均抓取；trial-snapshot badFails=7；trial-matching self-test 11/11；placeholder-free 注入占位符被抓；derivative-leftovers 反例与元断言 PASS。Agent-pane self-test 8条反例均抓取。
- 目标原型探针：M2 routes 9/9、transitions 7/7；disease-primer 10/10；page-view 13/13。三套 probe self-test 都注入了设计缺陷并正确报红。

## D4 装机层核验（2026-11-23）

- Profile package 与 lockfile 在安装前备份；`.tgz` 通过绝对路径和 `--legacy-peer-deps` 安装，v0.1.4 登记进 `dsh.profile.bundles`，bundle 总数 96。
- Starter `check-profile --profile <harness/profiles/web> --only hairy-cell-leukemia` → 1/1 PASS。
- npm install EXIT=0；提示现有 `dsh-xdpool`/`nanoid` 对 Node 23.6.1 的 EBADENGINE warning；审计提示 profile 现有 high findings（未运行 fix）。
- 按要求未关闭/重启 DSH Desktop；所以真实 UI 加载、AI 对话、目录、新建档案与 MinerU 的鼠标点验都未验证。

## D3 原子修复：MinerU 云链与临床专题表单（2026-11-23）

- 云 API 代码：`lib/workbench-api.js` 按 MinerU v4 依次申请 `/file-urls/batch`、向签名 HTTPS URL PUT 文件字节、轮询 `/extract-results/batch/{batch_id}`、从安全校验后的结果 ZIP 取 `full.md`。解析内容沿现有管线写为待核实候选，`in_use=0`；无 Token 返回 HTTP 401 `UNAUTHORIZED`。
- ZIP 与落盘：`lib/mineru-zip.js` 解压读取 `full.md`；应用层测试确认 Markdown 文件落盘 mode 0600，候选数 2 且均未启用。
- 表单：SQLite 记录 UI 可快捷选择症状、检查、诊断、治疗四类，仍经 `/api/hairy-cell-leukemia/records` 写入当前真实档案，并收集日期、来源及原始记录。
- 合同测试：mock fetch transport 断言 POST→PUT→GET→GET、Bearer 只用于 API/轮询、上传不带 Authorization、`full.md` 保存及候选结果；`npm test` 8/8。此为模拟传输合同，不是 MinerU 上游成功实测。
- 构建版本：`VERSION/package.json/lib/version.js` 升至 0.1.5；执行 `npm run build:version`、`node scripts/build-client.mjs`、`npm run build:public`，public 白名单 13 文件且 build 产物关闭 style-picker；全量 `npm run check` EXIT=0。
- 未实测：无有效真实 MinerU Token，未向上游发送任务；云端正式成功结果、profile v0.1.5 安装和 DSH 实机交互均未验证。

## D4 更新安装与目标原型探针（2026-11-23）

- 归档：`npm pack` 生成 v0.1.5 tgz，76 files，SHA1 `b0d211150b24cc593588003e353f366bb43ef452`。安装前备份 web profile 的 package.json 与 package-lock.json；以 tgz 绝对路径运行 `npm install --legacy-peer-deps --no-audit --no-fund`，EXIT=0，更新 1 package。Node v23.6.1 收到 `dsh-xdpool` 与 `nanoid` EBADENGINE 提示。
- Profile：Starter `scripts/check-profile.mjs --profile <harness/profiles/web> --only hairy-cell-leukemia` → 1/1 PASS；已登记 bundles 96，dependencies 91，HCL v0.1.5，`public/` 与 bundle 均存在。
- 三套浏览器探针均指向本仓原型 `http://127.0.0.1:8128/prototypes/v0.2/index.html`：M2 路由 9/9 且 7/7 transitions；疾病概要 10/10；page-view 13/13。目标探针均 EXIT=0。
- Self-test：M2 注入移除 records 入口，8/9 并正确报红，脚本输出自测通过、EXIT=0；primer 自测注入 3 缺陷，7/10 并报红，脚本自测通过、EXIT=1（预期）；page-view 自测注入 3 缺陷，9/13 并报红，脚本输出自测通过、EXIT=0。
- 按要求未重启或关闭 DSH Desktop；实际 Desktop 加载和手工点击未验证。profile 安装不是 MinerU 上游云链实测。
