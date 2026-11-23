# 开发需求与默认值（2026-11-23）

## 一、范围来源

用户授权：从 BACKLOG 领取毛细胞白血病，净起盘，执行 M0–M9；另执行 AI 对话面板 §4 契约核验。BACKLOG 将本病种列为 T2，认领表通常将 T2 列作模块认领；本轮全仓 M0–M9 是用户明确要求的范围扩展，待晨审/维护者追认，不伪称已改变 BACKLOG 分级。

## 二、用户与证据

目标用户暂定成年患者及照护者；0 位患者/家属访谈、0 位临床审核者、0 条一手引语。所有场景是假设，不冒充需求事实。不得使用真实病历、可识别数据或真实患者上传件作为演示内容。

## 三、验收边界

要求真实配置目录入口与双端拒绝、试验建档/检索/匹配/收藏链路、真实患者 SQLite 写入、MinerU 六部件和全部模块零占位。审计、静态检查、原型探针、打包内容、安装和 Desktop 加载分层报告。云解析无 Token 时如实记未实测及原因。

## 四、范围外动作

本地/私有仓开发、里程碑提交与推送按任务提示词执行。冻结 M7 Release 与 M8 BACKLOG PR；不关闭或重启 DSH Desktop。真实试验接口失败、授权或通道不可用均须保留终态。

## 五、待晨审追认的可回退默认值

1. 名称先用“毛细胞白血病患者资料工作台”；品牌不定，不把暂名用于医疗背书。
2. 单病种、成年患者/照护者；不推定患者访谈、家属参与或临床审核已发生。
3. 一周核心任务暂定为“复诊前整理检查/治疗/自述资料并生成可核对问题清单”；若访谈反证，回改。
4. 原型风格用按钮 C keycap + 暖纸色调；构建时隐藏选择器，不以运行时 DOM 删除。
5. 业务主区在中间；CustomFrame Agent 面板默认关闭，宽度暂按 35% 默认、25%–45% 可调；这不是用户确认。
6. 不预选业务资料目录；新建前需用户选本机目录，拒绝主目录/桌面/下载根/tmp。
7. 解析候选默认不入事实层、不含自动发送；原生 AI 草稿先仅填入，除非用户提示词明确要求更改合同且另有可验证授权。
8. 医学来源优先中国 2023 HCL 指南、NCI PDQ 与官方登记；治疗阈值和临床解释待临床审核，不进入产品建议。
9. 预计全周期 token 消耗 80k–140k；这是规划估算，不是实际用量。运行环境未提供剩余配额或实际模型用量接口；实际型号、余量与总量标“未取得”。
10. HCL 为 T2 的全仓 M0–M9 范围扩展待组织维护者追认；Issue #107 已由机器人标记 claimed 并指派。

## 六、M3/M4 当前实现与证据边界（2026-11-23）

- public UI 入口固定为 `/api/hairy-cell-leukemia/ui/`，由 DSH `webServer` exact 路由从随包 `public/` 白名单读取；客户端 `UI_ENTRY` 与服务端路由必须保持同源。
- 数据根和 subject/record REST API 经 `createWorkbenchApi` 在 DSH 与开发服务共用；SQLite schema 为 `schema/0001_initial.sql`，revision 1。DSH profile、HTTP 静态资源及 Desktop 实机仍待验收。
- 临床快照目录 `research/hairy-cell-leukemia/2026-11-23-final/` 的 query date 为 2026-11-23；未获得统一 upstream cutoff。4 个终态均为 DENIED/FAILED，查询覆盖数是 0，结果 0 不解释为无研究。
- Migrate-public 构建产物暂定按钮 C/keycap 视觉，`SHOW_STYLE_PICKER=false` 在构建后生效，公开产物不得包含 picker DOM；实际对照由 `scripts/check-ui-parity.mjs` 和 build 复核。


## 2026-11-23 validation addendum

- Current evidence is in `docs/MILESTONE-EVIDENCE.md`; this dated requirements copy preserves the morning-review defaults and verification boundary.
- M0–M9 scope remains pending ratification because this disease is T2; clinical review and patient interviews remain zero.
