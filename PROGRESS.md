# PROGRESS · hairy-cell-leukemia-workbench

- 当前里程碑：M2、M3/M4、临床链、MinerU本机与云链代码已推送；M9 starter gates 已本地回流；D3 当前云链/四类表单原子步验证通过，D2独立复审进行中。
- 已完成：Issue #107 已 `claimed`；组织私有仓已创建；使用 starter `scripts/init.mjs` 从干净配置生成 275 文件；创建九件文档草案并登记 M0 失败边界。
- 已验证：M0 基线 `npm run check` JSON 中 `staticPass=true`、`errors=[]`；整体 EXIT=1（真实配置目录三项失败，属于未完业务闸门并单独追踪）。M2 在本仓原型地址完成 7 条路由交互 7/7、疾病概要 10/10、整页视图 13/13；三个探针的自测均能注入报红。M2 仅为交互原型，不代表可用产品。
- 未完成：M1 临床审核与菜单相似率、G1；DSH Desktop 重开后的UI点击；MinerU 真实上游云端成功实测（无 Token）；D2独立复审结果。
- 已验证（M3/M4 局部）：真实 SQLite store/API 与配置目录/患者入口已接进 DSH 客户端源码；8 类记录逐项 API 落库、档案隔离、demo 写保护的本机测试通过；check-data-dir、check-patient-create、snapshot、agent-pane 通过。M4 逐源快照保存 4 个失败终态，实际查过来源 0、记录 0，不能推断无研究。
- 已修复构建：HCL 白名单 `migrate-public` 生成 13 个 public 文件；构建期 `SHOW_STYLE_PICKER=false`。`build:version → build-client → build:public` 成功；package 静态检查、UI parity、面板契约、残留与快照检查通过。
- 临床四段链：API/UI 接入本机 `trials`/`saved_trial`，关键词/状态/阶段/地区过滤；GET 返回全表 `total`、返回数、2026-11-23 快照日、逐来源终态与 `honestyNote`；匹配仅对用户已核实记录与结构化条件做字面比较，待确认不计为符合，`compared<2` 无百分比，四档状态和证据链按行返回；这不构成入组判断。收藏按档案隔离。
- MinerU：v2 migration 新增 import_batches/metric_defs/lab_results/import_conflicts；Token 写在插件 config root `secrets/mineru-token`，目录 0700、文件 0600，只回显后4位；TXT/MD/CSV 原件登记与本机抽取候选默认 in_use=0；人工核对后写入 lab_results，重复键转 conflicts。PDF/图片已实现 v4 申请、签名上传、轮询、ZIP `full.md` 导入候选；无 Token 返回 401/UNAUTHORIZED，真实上游未实测。
- 定向验证通过：`npm test` 6/6；`check-trial-chain` / `check-trial-matching` 通过；HTTP 临时 dev-server UI=200、trial total/returned=0/0、sources=4 且 failed/denied=4、match total/rows=0/0、saved GET=200。M2 路由 9/9、概要 10/10、整页视图 13/13。
- D1/Starter：MinerU API 本机配置 E2E UI 200；TXT/MD/CSV 各1候选；CSV核实→confirmed，重复→conflict；Token mask 后4位、0600；云Token不存在时 401。Starter M9 commit `dc3cc8f`（仅本地）将 matching gate 默认生成+执行，`check-starter` 266 files PASS，模板自测11/11，starter npm test 74/74，临时新项目初始化验证PASS。
- D1：`npm test` 7/7；`npm run audit` 40/40；七门禁与 agent-pane `--self-test` 均拦截注入缺陷；`pack:check` 75文件；M2/primer/page-view目标探针9/9、10/10、13/13，自测均命中注入红。完整 `npm run check` 唯一失败为 primer-links L13 的 HCL 治疗排序口径，不改断言。
- D4：tarball v0.1.4 已安装目标 `harness/profiles/web`；bundle 登记 96 个；starter `check-profile --profile … --only hairy-cell-leukemia` → 1/1。当前工作树升至 v0.1.5，尚未覆盖 profile 安装副本。Desktop 未重启，UI 人工点击未验证。
- 下一步：等待D2只读复审；之后按清单修复并重跑受影响门禁，真实 MinerU 云链仍需授权 Token。
- 阻塞/边界：T2 全仓范围待追认；临床审核 0、患者访谈 0；M7 Release/M8 PR 冻结；不关闭或重启 Desktop。

## D4 更新安装与原型探针（2026-11-23）

- `npm pack` 生成 `@xyb-community/hairy-cell-leukemia-workbench@0.1.5`，76 files，SHA1 `b0d211150b24cc593588003e353f366bb43ef452`；使用绝对 `.tgz` 路径和 `--legacy-peer-deps` 安装真实 web profile。安装前备份 profile package.json/package-lock；npm EXIT=0，出现现有依赖针对 Node 23.6.1 的 EBADENGINE 提示。
- Starter `scripts/check-profile.mjs --profile "$HOME/Library/Application Support/dsh-desktop/harness/profiles/web" --only hairy-cell-leukemia` → 1/1 PASS；登记 bundles 96、dependencies 91，v0.1.5 public/ 依赖存在。
- 本仓目标 URL `http://127.0.0.1:8128/prototypes/v0.2/index.html`：M2 路由 9/9、转场 7/7；疾病概要 10/10；page-view 13/13。三套 self-test 均命中注入缺陷：M2 8/9 并报资料箱路由缺失，疾病概要 7/10/3 FAIL，page-view 9/13/3 FAIL；对应自测均输出“自测通过”，疾病概要预期退出 1，其余退出 0。
- 未重启或关闭 DSH Desktop；因此真实 Desktop 面板与 UI 点击仍未验证。profile 安装验证不等于 MinerU 上游云端测试。

## D3 原子修复：MinerU 云链与临床专题表单（2026-11-23）

- 云链：`lib/workbench-api.js` 实现 MinerU v4 `/file-urls/batch` 申请、签名 HTTPS URL PUT、batch 轮询与 `full_zip_url` 下载；`lib/mineru-zip.js` 读取 `full.md`，经现有候选流程入库，候选仍为 `in_use=0`。没有 Token 时 API 返回 401 `UNAUTHORIZED`。
- 专题表单：SQLite 记录面板提供症状/感受、检查结果、诊断资料、治疗经历四类快捷选择，保留标题、日期、来源、原始内容字段，提交经真实档案记录 API。
- 验证：mock transport 合同测试覆盖 POST/PUT/GET/GET 顺序、无 Token 401、ZIP Markdown 持久化权限 0600 和候选生成；`npm test` 8/8；`npm run build:version`、`build-client`、`build:public` 成功（0.1.5）；`npm run check` EXIT=0。
- 边界：模拟 transport 不是 MinerU 上游实测；本环境无有效 Token，云端结果为未实测。该次不代表 D2/D1全量复审或新的 D4 profile 安装。
