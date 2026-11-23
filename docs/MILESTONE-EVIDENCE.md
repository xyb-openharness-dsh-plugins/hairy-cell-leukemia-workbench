# 里程碑证据

## M0 基线（2026-11-23，完成）

- 交付物：starter `scripts/init.mjs` 净起盘生成 275 文件；项目配置仅用于初始化，不含密钥。starter 静态检查 `staticPass=true` 且无脚本 errors；M0 关闭。余下的运行闸门失败不归入静态骨架通过。病种九件已生成草案，见 `SPEC.md`、`DEV-REQUIREMENTS.md`、`DIFF-MATRIX.md`、`PATIENT-FLOW.md`、`SCENARIOS.md`、`USER-RESEARCH.md`、`INTERACTION-DESIGN.md`、`CLINICAL-DATA.md`、`DEV-PLAN.md`。
- 验证：`npm run check` → EXIT=1；检查器摘要 `staticPass=true`、`errors=[]`；后续 `check-data-dir` 报 ①无真实选择动作、②拒绝清单未接、③patch/config.root 与 dsh 读取未接。静态基线可解析，不等于产品检查全绿。
- 未验证：M0 关闭条件要求的领域文档完整原创及真实配置目录实现尚未满足；临床数据快照/原型尚无，两个子检查 SKIP 不算覆盖。

## M1 研究（进行中）

- 交付物：`CLINICAL-DATA.md` 来源台账与十主题初核；`USER-RESEARCH.md` 0 访谈声明；差异化假设见 `DIFF-MATRIX.md`。
- 来源：2023 中国 HCL 指南 PubMed PMID 38503518 / PMCID PMC10834873；NCI 患者与专业 PDQ；BACKLOG NCCN #27 v1.2025 标签。指南专业内容未由临床人员复核；NCCN 全文未取得。
- 未验证：菜单一级重名率、患者重要性、临床安全措辞和 G1 签认均未通过。
