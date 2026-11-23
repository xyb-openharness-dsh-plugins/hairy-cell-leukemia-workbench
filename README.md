# 毛细胞白血病患者资料工作台

毛细胞白血病患者本机病程资料与复诊准备工作台，按来源整理检查、治疗经历、症状自述与待问问题；不作诊断或治疗建议。

这是正在实现的 M0–M9 工作台。当前实现本机 SQLite/API、临床四段界面、四类临床记录表单，以及 MinerU 本机 TXT/MD/CSV 和 PDF/图片云任务代码路径。云链只通过 mock transport 合同测试，真实 MinerU 上游因无 Token 未实测；四个在线试验来源 DENIED/FAILED，临床复核尚未完成。请阅读 [PROGRESS](PROGRESS.md) 与 [MILESTONE-EVIDENCE](docs/MILESTONE-EVIDENCE.md) 了解验证边界。癌种项目的设计合同见 [完整专用提示词](prompts/NEW-CANCER-WORKBENCH.md)；需求见 [DEV-REQUIREMENTS](docs/DEV-REQUIREMENTS.md)，规格见 [SPEC](docs/SPEC.md)，设计路径见 [DESIGN-PROMPT](docs/DESIGN-PROMPT.md)。

## 疾病概要

### 定义

毛细胞白血病是少见的 B 细胞慢性淋巴增殖性疾病；定义和个人诊断以医疗团队资料为准。

### 医学资料规范和指南情况

本工作台列出 2023 中国指南、NCI 患者版与专业版 PDQ 来源；指南内容未由临床人员审核，NCCN 全文未取得。

### 目前治疗全景概要

只介绍公开资料中的主题，不呈现个人方案、剂量、顺序或适用条件。内容不代表任何一项适合你；具体适用性需要问你的医生。

### 发展趋势

仅保留有日期和来源的已发表资料更新，不推断疗效或未来治疗变化。

来源、版本与复核边界见 [临床资料台账](docs/CLINICAL-DATA.md)。

## 开发顺序

先共创SPEC和候选数据关系，再交付HTML交互工作台；由用户确认对应版本/模块后，复核SCHEMA/API并实现生产功能。确认记录见docs/PROTOTYPE-REVIEW.md；模型不依赖前端Tab/流程。模板骨架不是业务已确认。

## 当前能力

- DSH `customFrame` 外壳通过 `UI_ENTRY=/api/hairy-cell-leukemia/ui/` 加载随包 HTML；右侧 AI 面板使用宿主原生 conversation。
- SQLite v1 schema、配置目录接口、subject 创建和八类 records API 已有本地代码及测试；演示 subject 标记只读。
- 工作区示例页面仅含合成内容。真实患者/临床审核尚未进行；M4 搜索的四个来源终态均为 DENIED/FAILED，0 个来源成功查过、0 条结果，不代表没有相关试验。
- MinerU 本机 Token（0600）、TXT/MD/CSV 登记抽取、候选核实入库与重复冲突有本地实现；PDF/图像云链实现任务申请/签名上传/轮询/ZIP Markdown 导入。模拟传输合同测试不等于上游实测；真实云端因无 Token 标为未实测。

## 开发与本地验收

需要 Node.js 22+、Git、包管理器和可用 DSH Desktop；采用 SQLite 时另核验 node:sqlite 版本条件。宿主 peers 的范围仅是模板基线，请与目标 Desktop 实际依赖核对。

```bash
npm install
npm run build:version
node scripts/build-client.mjs
npm run build:public
npm run check
npm run pack:check
npm pack
```

`npm run check` 只保证"能装"（语法 + 装包合同），第一天就该是绿的。`npm run audit` 管"还是不是家族里的一员"：版本三处一致、`lib/layout.js` 面板参数单一来源、检查链完整、文档与密钥卫生，**只看代码与文件，不看文档自述**。新项目刚生成时 audit 必然有 fail，那是待办清单；交付/发布前必须清零，存在 fail 不得发布（`npm run release:check` 一次跑完两者）。

跑的时间点：**每次改完**跑 `check`；**G2 原型确认后、写业务代码前**先跑一次 `audit`（这时缺的多是 `lib/layout.js`、`VERSION` 这类结构，越早补越便宜）；**交付/装机前**必须跑 `release:check`；**发布或投稿前**把 `npm run audit --json` 的 `xx/xx 通过 · N 失败 · M 待人工` 抄进 `docs/RELEASE.md` 的「家族一致性」一行。`✗` 是结构缺口（补齐，或在 `docs/DEV-REQUIREMENTS-<日期>.md` 写明偏离理由并由用户确认），`!` 是需人工判断的项（逐条给「已人工确认 / 确实没有」）。

`npm install` 可能按 npm 策略解析 peer；勿为消警告重复打包宿主 runtime。客户端本身是单文件；引入 TS/组件库后需添加构建步骤并保留单文件导出。

本地安装入口以当前 Desktop/CLI 帮助为准。安装后按 [docs/06-VALIDATION-AND-RELEASE.md](docs/06-VALIDATION-AND-RELEASE.md) 与官方自测完成真实 UI 验收，并填写 [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)。静态检查不代表已加载。

Logo 来源与使用限制见 assets/README.md。许可证、作者、仓库/发布策略由本项目维护者确认后填写；模板默认为 private/UNLICENSED。

感谢小x宝社区、DataElement 社区，以及 sam / hhx / 繁华的 ❤️ 贡献。

初始化来源记录见 `.dsh-wb-starter.json`。更新社区脚手架不会覆盖本项目；需要升级时先用相同确认配置在临时目录生成，再审阅差异。CLI 用法见 [docs/CLI-GIT.md](docs/CLI-GIT.md)。

## HTML先行与数据演进

业务开发前先交付HTML交互工作台原型、实际预览并由用户确认版本/hash和范围。数据设计先区分领域事实、流程状态和页面读模型，走查前端/流程变化、兼容与迁移；原型对象不直接作为表。见[规范](docs/14-HTML-AND-DATA-CONTRACT.md)。
