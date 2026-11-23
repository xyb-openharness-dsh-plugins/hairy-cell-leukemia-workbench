# PROGRESS · hairy-cell-leukemia-workbench

- 当前里程碑：M2、M3/M4 基础与 public 构建已推送；临床四段链 D3 首轮实现通过定向门禁和 HTTP 实测；M5 MinerU/M6/M9 待完成。
- 已完成：Issue #107 已 `claimed`；组织私有仓已创建；使用 starter `scripts/init.mjs` 从干净配置生成 275 文件；创建九件文档草案并登记 M0 失败边界。
- 已验证：M0 基线 `npm run check` JSON 中 `staticPass=true`、`errors=[]`；整体 EXIT=1（真实配置目录三项失败，属于未完业务闸门并单独追踪）。M2 在本仓原型地址完成 7 条路由交互 7/7、疾病概要 10/10、整页视图 13/13；三个探针的自测均能注入报红。M2 仅为交互原型，不代表可用产品。
- 未完成：M1 临床审核与菜单相似率、G1；DSH 实机及数据复核；M5 MinerU、M6 审计、M9 starter 回流。
- 已验证（M3/M4 局部）：真实 SQLite store/API 与配置目录/患者入口已接进 DSH 客户端源码；8 类记录逐项 API 落库、档案隔离、demo 写保护的本机测试通过；check-data-dir、check-patient-create、snapshot、agent-pane 通过。M4 逐源快照保存 4 个失败终态，实际查过来源 0、记录 0，不能推断无研究。
- 已修复构建：HCL 白名单 `migrate-public` 生成 13 个 public 文件；构建期 `SHOW_STYLE_PICKER=false`。`build:version → build-client → build:public` 成功；package 静态检查、UI parity、面板契约、残留与快照检查通过。
- 临床四段链：API/UI 接入本机 `trials`/`saved_trial`，关键词/状态/阶段/地区过滤；GET 返回全表 `total`、返回数、2026-11-23 快照日、逐来源终态与 `honestyNote`；匹配仅对用户已核实记录与结构化条件做字面比较，待确认不计为符合，`compared<2` 无百分比，四档状态和证据链按行返回；这不构成入组判断。收藏按档案隔离。
- 定向验证通过：`npm test` 6/6；`check-trial-chain` / `check-trial-matching` 通过；HTTP 临时 dev-server UI=200、trial total/returned=0/0、sources=4 且 failed/denied=4、match total/rows=0/0、saved GET=200。M2 路由 9/9、概要 10/10、整页视图 13/13。
- 未完成：DSH Desktop/配置目录实机；MinerU 六部件、D2/D3 完整审计、M9 starter 回流。
- 下一步：完成 MinerU 可实现部分和 M9 回流；全程保留四条不可让步与七门禁。
- 阻塞/边界：T2 全仓范围待追认；临床审核 0、患者访谈 0；M7 Release/M8 PR 冻结；不关闭或重启 Desktop。
