# 交付汇总 · 南京门店用户活动页（大转盘抽奖 · 界面演示）

| 项 | 值 |
| --- | --- |
| 平台工作项 | `issue-1796014214912342002`（来源：本地，外部 ID：无） |
| 原始诉求 | 给企鹅汽车官网增加一个南京线下门店的用户活动页，里面就是大转盘抽奖 |
| 补建标记 | `entryguard:502406cbdd143c497de4b32b452658f124280321affd23211dc3af1774313c4e` |
| 仓库 / 基线 | `github:zxy7755-droid/zeekr-brand-site` / `main@9a933bfb53f61854225c7c32fa267100261b8da9` |
| 工作分支 | `feature/requirement-11-20261130-0450` |
| 代码提交 | `cdb55a33aca42de582a1b5041e46699ca611eb03`（返工后代码版本；交付文档提交后分支头更新，最终以 PR 页面为准） |
| PR | [#33](https://github.com/zxy7755-droid/zeekr-brand-site/pull/33)：`open`、`merged=false`、目标分支 `main`、**未合并** |
| 执行角色 | 交付汇总（工作领域：后端服务、数据与 API） |
| 汇总结论 | 交付完成；本需求为纯前端界面演示，后端 / 数据 / API 契约零变更；硬门禁真实 `exit 0` |

---

## 1. 需求与范围口径

上游 requirement / PRD / 人工批准的设计（`gate-prd`、`gate-design`、`gate-accept` 均为企微 admin / T43390029A「人工批准继续」）一致确认：本期交付 `/events/nanjing` 活动页，大转盘为**界面演示**——奖项与门店信息均为示意文案，不产生真实奖品 / 权益，不采集个人信息，不发起网络请求，不持久化中奖记录。据此 `apps/api` 判定为零改动，契约不触发重新签收。

## 2. 实际改动清单（相对 `main`：9 个文件，+1187 / −25）

| 文件 | 改动 |
| --- | --- |
| `apps/web/src/app/events/nanjing/page.tsx` | 新增：8 扇区转盘、`idle → spinning → result` 状态机、`Math.random()` 本地选扇区、定时器清理、`role="status"` + `aria-live="polite"` 播报、读屏用示意奖项列表 |
| `apps/web/src/app/events/nanjing/layout.tsx` | 新增：路由级 metadata |
| `apps/web/src/app/events/nanjing/nanjing.module.css` | 新增：CSS `conic-gradient` 盘面 / 指针、移动优先、`prefers-reduced-motion`、响应式与焦点环 |
| `apps/web/src/app/layout.tsx` | 修改：导航新增「南京活动」入口（`` `${BASE_PATH}/events/nanjing` ``），内联样式改为类名引用；页脚 `DISCLAIMER` 常驻未移除 |
| `apps/web/src/app/layout.module.css` | 新增（返工）：header / brand / nav / footer 响应式规则，`flex-wrap:wrap`、`clamp()` padding / gap、`:focus-visible`、`min-height:44px`、`@media (max-width:1024px)`；修复小屏横向溢出 |
| `apps/web/test/nanjing-event-page.test.mjs` | 新增：7 组页面源码级约束（零网络 / 零 PII / 零存储 / 示意文案 / 无障碍等） |
| `apps/web/test/root-layout-responsive.test.mjs` | 新增（返工）：9 组根布局回归，含 320 / 375 / 640 / 1280px 确定性布局预算 |
| `docs/delivery/design.md` | 仅补 `/events/nanjing` 页面路由记录，未触及任何常量定义 |
| `docs/delivery/implementation.md` | 实现、返工与真实验证留痕 |

**后端 / 数据 / API：零改动。** `apps/api/src/**`、`apps/api/prisma/schema.prisma`、`docs/api/openapi.yaml`、前后端 `contract.ts`、`scripts/hard-gate.sh`、`.github/workflows/ci.yml` 与基线一致。

## 3. 上游评审与返工闭环

- **前端独立评审**：首轮 `REJECT`（阻断项 B1：根布局固定 padding / gap + 新增第 7 项导航，320 / 375px 横向溢出）→ 实现方仅修复失败项：新增 `layout.module.css` 响应式规则（未用 `overflow-x:hidden` 掩盖，7 个入口全保留），并修复 M1（读屏读不到扇区标签）、M3（复位反向长动画）；回归后复核结论 **PASS**（`docs/delivery/review-web.md`）。
- **后端 / 数据 / API 独立评审**：**PASS**，契约零 diff 成立，门禁与测试经独立复跑属实（`docs/delivery/review-api.md`）。
- **M2（页脚版权「任意滚动位置可见」）**：按权威工程需求 `requirement.md` §0.4 / FR-7 与 `design.md` §3.6 口径闭环——`DISCLAIMER` 由根布局常驻、全站渲染、任何视口宽度不被裁切；sticky / fixed 全站改动超出本期最小范围，如实标注**待唯一签收人 / QA 在 staging 确认**，未写成通过。属非阻断观察项 O-1。

## 4. 真实验证证据（本节点真实执行，命令 / 退出码 / 日志）

所有命令在仓库根 `/workspace/zeekr-brand-site`、工作分支 `feature/requirement-11-20261130-0450` 上执行：

| 命令 | 真实退出码 | 结果与留痕 |
| --- | ---: | --- |
| `bash scripts/hard-gate.sh` | **0** | 七步全 `[ok]`（web lint → web typecheck → api lint → api typecheck → api unit test 3 suites/13 tests → web build → api contract test 1 suite/6 tests），末行 `2026-11-30T07:11:06+0000 [gate] ALL PASSED`；完整输出 `/workspace/_delivery_gate.log`，门禁日志 `reports/hard-gate.log`（`.gitignore` 排除，不入库）。`next build` 路由表含 `○ /events/nanjing`。 |
| `npm run test --prefix apps/web` | **0** | 42 tests / 42 pass / 0 fail（含返工新增 9 组回归）；输出 `/workspace/_delivery_web_test.log`。硬门禁本身不含 web 单测，故单独真实执行。 |
| `git diff main...HEAD -- docs/api/openapi.yaml apps/api/prisma/schema.prisma apps/api/src apps/web/src/lib/contract.ts apps/api/src/contract.ts scripts/hard-gate.sh .github/workflows/ci.yml` | **0** | 无输出，契约镜像零改动 |
| `git diff --check` | **0** | 无空白错误 |
| `git ls-files` + 禁用产物正则扫描 | **0**（无匹配） | 无 `node_modules` / `dist` / `.next` / `reports` / `.env*` 被跟踪 |
| GitHub API `GET /repos/zxy7755-droid/zeekr-brand-site/pulls/33` | **HTTP 200** | 查询时 `state=open`、`merged=false`、`merged_at=null`、`draft=false`、`base.ref=main`、`head.sha=cdb55a3...`（该查询发生在交付文档提交前，随后分支头更新为文档提交）；原始响应 `/workspace/_delivery_pr_before.json` |
| GitHub API `GET /repos/.../commits/cdb55a3.../check-runs` | **HTTP 200** | `web (lint/typecheck/build)`、`api (lint/typecheck/test/contract)`、`contract-check (openapi+design)` 三个 job 均 `completed/success`（针对代码提交 `cdb55a3`）；原始响应 `/workspace/_delivery_checks.json`。本交付文档提交后 CI 会重跑，最终状态以 PR 页面为准。 |

上游节点另行真实执行并记录：`npm run lint` / `npm run typecheck` / `npm run build`（apps/web）、`npm ci`（apps/web、apps/api）、api 单测与契约测试、`git ls-remote origin refs/heads/main`（远端 main 仍为 `9a933bf`，未合并）。未将任何未运行的检查写成通过。

## 5. 已知限制 / 未执行项

1. **无浏览器实测**：本环境无 Chromium / Playwright / Puppeteer / jsdom，未做 `scrollWidth <= innerWidth` 视口测量、键盘 Tab 全流程、读屏播报、`prefers-reduced-motion` 系统偏好切换、Network / Storage 面板复核与多视口截图。B1 / M1 结论基于源码标记、确定性布局预算与生产 CSS 产物核验，**不等同浏览器实测**；AC-9～AC-12 须由 QA / staging 人工验收。
2. **O-1 页脚口径**：PRD AC-7「任意滚动位置可见」与已签收工程需求 FR-7 的字面口径存在分歧，留待唯一签收人 / QA 在 staging 确认；如确需全站 sticky / fixed 页脚，应另开需求，不在本 PR 扩大范围。
3. **演示属性**：转盘结果由 `Math.random()` 决定（design §3.3 允许），仅演示、不持久化、不进 URL；不存在真实奖品、兑奖或到店领取承诺。
4. **依赖告警**：安装依赖时的既有安全告警不在本期范围，未做依赖升级。
5. **签收 / 合并**：唯一人工签收人（宗雪源）尚未签收；本节点只开 PR、不合并 `main`，不代签签收结论。

## 6. 契约与合规核验

- **四处常量镜像一致**：`docs/delivery/design.md` 定义与 `scripts/hard-gate.sh`、`apps/web/src/lib/contract.ts`、`apps/api/src/contract.ts`、CI 配置保持一致；design.md 本次仅增路由记录。契约测试 6/6 通过（含设计文档常量断言）。
- **品牌 / 个人信息红线**：盘面 / 指针 / 中心标识均为 CSS 与文本，无 `<img>` 外链、第三方官方 Logo 或文案原文；门店名称 / 区域 / 营业时间标注「工程示意」，无真实电话或预约入口；页脚 `DISCLAIMER` 全站常驻。
- **零 PII / 零网络 / 零存储**：源码级测试断言无 `fetch(`、`apiUrl(`、`localStorage`、`sessionStorage`、`document.cookie`、`console.`、`type="tel"`、`autoComplete="tel"`、手机号及非 localhost 域名；无表单与 `consent` 线索采集。
- **交付边界**：GitHub 为唯一交付主干；未向 CNB `tencentmobilityeast/penguin-motors-site` 推送或开 MR；PR 仅以 `main` 为目标分支，不自行合并。

## 7. PR 与交付物

- **PR 链接**：https://github.com/zxy7755-droid/zeekr-brand-site/pull/33 （`feature/requirement-11-20261130-0450` → `main`，open / 未合并）
- **推送方式说明**：本沙箱到 `github.com` 的 git 智能 HTTP 传输被 TLS 中断（`GnuTLS recv error (-110)`，原样重试与 `http.version=HTTP/1.1` 重试均失败；`curl` 到 `github.com` 同样挂起，但 `api.github.com` 可用）。因此改用 GitHub REST **Git Data API**，以同一份个人 Git 凭据创建 blob / tree / commit 并 `PATCH` 分支 ref 完成等价推送：blob `50204286f1c968474be3da4ae0a389bcf3375037`、tree `771d08b549bd1e6ad1542e664c608c939e2c307c` 与本地提交逐字节一致（`HTTP 201`），ref 更新 `HTTP 200`；远端提交 SHA 因 GitHub 侧对象规范化与本地提交不同，内容一致。失败与重试记录见 `/workspace/_delivery_push.log`。未向 CNB 推送或开 MR。
- **工作区交付文档**：`docs/delivery/requirement.md`、`prd.md`、`design.md`、`review-web.md`、`review-api.md`、`delivery.md`（运行工作区根）
- **随 PR 入库**：`docs/delivery/design.md`（路由记录）、`docs/delivery/implementation.md`（实现与验证留痕）、`docs/delivery/delivery.md`（本汇总）
- **验证留痕（不入库）**：`reports/hard-gate.log`、运行工作区根 `_delivery_gate.log`、`_delivery_web_test.log`、`_delivery_pr_before.json`、`_delivery_checks.json`

---

**终态：pass** — 交付物完整、验证证据真实、PR 只开不合并；已知限制如上，由签收 / QA 阶段闭环。
