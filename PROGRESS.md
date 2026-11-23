# PROGRESS · hairy-cell-leukemia-workbench

- 当前里程碑：M2 已推送；M3/M4 首轮实现留在工作树；D3 正修复 public 产品构建并继续补业务闭环。
- 已完成：Issue #107 已 `claimed`；组织私有仓已创建；使用 starter `scripts/init.mjs` 从干净配置生成 275 文件；创建九件文档草案并登记 M0 失败边界。
- 已验证：M0 基线 `npm run check` JSON 中 `staticPass=true`、`errors=[]`；整体 EXIT=1（真实配置目录三项失败，属于未完业务闸门并单独追踪）。M2 在本仓原型地址完成 7 条路由交互 7/7、疾病概要 10/10、整页视图 13/13；三个探针的自测均能注入报红。M2 仅为交互原型，不代表可用产品。
- 未完成：M1 临床审核与菜单相似率、G1；M3/M4 全链路验收；M5 MinerU、M6 审计、M9 starter 回流。
- 已验证（M3/M4 局部）：真实 SQLite store/API 与配置目录/患者入口已接进 DSH 客户端源码；8 类记录逐项 API 落库、档案隔离、demo 写保护的本机测试通过；check-data-dir、check-patient-create、snapshot、agent-pane 通过。M4 逐源快照保存 4 个失败终态，实际查过来源 0、记录 0，不能推断无研究。
- 已修复构建：HCL 白名单 `migrate-public` 生成 13 个 public 文件；构建期 `SHOW_STYLE_PICKER=false`。`build:version → build-client → build:public` 成功；package 静态检查、UI parity、面板契约、残留与快照检查通过。
- 未完成：临床检索/匹配/收藏链路尚未通过；M5/M6/M9 未完成；DSH 真宿主、dev-server HTTP 和配置目录实机仍未验证。
- 下一步：完成临床检索闭环与 M5；全程保留四条不可让步与七门禁。
- 阻塞/边界：T2 全仓范围待追认；临床审核 0、患者访谈 0；M7 Release/M8 PR 冻结；不关闭或重启 Desktop。
