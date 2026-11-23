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
