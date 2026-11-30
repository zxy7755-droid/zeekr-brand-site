# 实现记录 · REQ-005 门店详情页 `/stores/[id]`

| 项 | 值 |
| --- | --- |
| 需求身份 | 工作项 `issue-1795666518178640656`（来源：本地，外部 ID：无） |
| 执行角色 | 开发实现（后端服务 / 数据与 API 领域节点，本需求实际为前端页面实现） |
| 工作分支 | `feature/requirement-7-20261126-0415`（从 `main` 切出，PR 目标 `main`） |
| 契约基线 | `docs/delivery/design.md` + `docs/api/openapi.yaml` v1.0.0（已签收，本次零改动） |
| 实现结论 | 完成；硬门禁 `bash scripts/hard-gate.sh` 真实 `exit 0`，日志 `reports/hard-gate.log` |

## 1. 改动清单（仅新增 4 个文件）

| 文件 | 用途 |
| --- | --- |
| `apps/web/src/app/stores/[id]/page.tsx` | 动态段详情页：取数、按 `id` 精确匹配、四类状态、语义化渲染 |
| `apps/web/src/app/stores/[id]/store-detail.module.css` | 移动优先单列、桌面端分组、电话链接 `:focus-visible`、长文本防溢出 |
| `apps/web/test/store-detail.test.mjs` | 沿用 `node:test` 静态源码检查，覆盖 FR-005.1～FR-005.3 关键字符串与 `apiUrl` 用法 |
| `apps/web/src/css-modules.d.ts` | CSS Module 环境声明（必要补充，见「已知限制」） |

**零改动（已用 `git diff` 核对，无输出）**：`docs/api/openapi.yaml`、`apps/api/prisma/schema.prisma`、`apps/api/src/**`、
`apps/web/src/lib/contract.ts`、`apps/web/src/app/layout.tsx`、`apps/web/src/app/page.tsx`、
`apps/web/src/app/compare/page.tsx`、`scripts/hard-gate.sh`、`.github/workflows/**`、`package.json`、环境变量与部署契约。
未新增任何后端接口，未向 CNB 推送或开 MR。

## 2. 实现要点

- **取数链路唯一**：`fetch(apiUrl('/stores'))` → 校验 `res.ok` → `res.json() as StoreList` → 显式校验 `Array.isArray(data?.items)`
  （结构异常抛错走 error 态，不静默退化为空列表，见 M2）→ `items.find((item) => item.id === params.id)` 严格相等匹配。
  页面 `import { apiUrl, BASE_PATH } from '@/lib/contract'`，无硬编码域名、无 `fixture` / `mock-data` 回退、无 `GET /stores/{id}` 新接口。
- **客户端组件**：`'use client'` + `useState` / `useEffect`，`useEffect` 用 `cancelled` 标志避免卸载后 setState；
  依赖数组含 `params.id`，换 id 重新进入加载态。
- **五态渲染（四类提示文案）**：加载 `门店信息加载中…`；空列表 `当前暂无门店信息，请稍后再来。`；
  未找到 `未找到该门店，链接可能已失效。`；错误 `门店信息加载失败：${detail}`（`role="alert"`）；
  命中则渲染详情（`data-testid="store-detail-ready"`）。错误态使用 `err instanceof Error ? err.message : '未知错误'` 兜底，不白屏。
- **主标题（M1）**：`<h1>` 无条件渲染于 `<main>` 内，不放在 ready 分支中；ready 态取门店名称（空值 `—`），
  其余四态固定为「门店详情」，保证读屏用户在加载 / 空 / 未找到 / 错误态下仍有唯一页面主标题与定位锚点。
- **字段映射**：名称 `<h1>`（空值 `—`）；地址由 `city · district? · address` 拼接并置于 `<address>`；
  营业时间缺失显示 `暂无营业时间信息`；电话缺失显示 `暂无联系电话`，有值渲染 `<a href={`tel:${digits}`}>`，
  仅保留数字与 `+` 构造 `href`，展示原文；清洗后为空退化为普通文本。不渲染经纬度、不做地图。
- **语义与可访问性**：`<main>` / `<h1>` / `<dl><dt><dd>` / `<address>`；电话与返回链接 `:focus-visible` 有
  3px 焦点环；错误态 `role="alert"`；所有状态均有文本，不靠颜色单独传达；`lang="zh-CN"` 由根布局保证。
- **合规**：固定标注 `以上为官网展示内容 / 示意数据，非量产参数。`；复用根布局常驻 `DISCLAIMER` 页脚，未移除/覆盖；
  未引入第三方 Logo / 车型图 / 官方文案；仅静态展示门店公开营业电话占位值，无埋点、无日志、无 `POST /test-drive-leads`，
  不触碰 `consent` 与手机号脱敏口径。
- **响应式**：`max-width` 居中 + `clamp()` 内边距；长文本 `overflow-wrap: anywhere` + `word-break: break-word`；
  `@media (min-width: 640px)` 下分组为两列。返回链接使用普通 `<a href={BASE_PATH || '/'}>`，避免 Next `<Link>` 与 `basePath` 双前缀。

### 2.1 独立评审修复（M1 / M2）

前端独立评审发现两项低严重度健壮性问题，已在本工作分支修复并提交：

- **M1**：原实现仅在 ready 分支渲染 `<h1>`；当前所有状态统一在 `<main>` 内渲染唯一主标题，
  ready 用门店名称、非 ready 用「门店详情」。对应新增测试 `M1：所有状态（含非 ready 态）都在 <main> 内渲染唯一主标题`。
- **M2**：原实现用 `Array.isArray(data?.items) ? data.items : []` 把合法 JSON 但结构异常的响应静默判为「空列表」；
  当前改为显式 `throw new Error('门店列表数据结构异常')`，交由 error 态 `role="alert"` 承接，避免掩盖契约回退。
  对应新增测试 `M2：合法 JSON 但结构异常走 error 态，不误判为空列表`。

上述修复曾因实现节点 `lease expired` 停留在未提交工作区；交付节点按「仅修复失败项」完成提交闭环，
使 HEAD、工作区与本记录一致（前端独立评审 `review-web.md` 的 B1 阻断项由此消解）。未新增业务逻辑，未触碰契约文件。

## 3. 验证记录（真实命令 / 真实退出码）

所有命令在仓库根 `/workspace/zeekr-brand-site` 执行；依赖通过
`npm ci --prefix apps/web`（exit 0）与 `npm ci --prefix apps/api`（exit 0）安装。

| 顺序 | 命令 | 真实退出码 | 说明 |
| --- | --- | --- | --- |
| 1 | `npm run lint --prefix apps/web` | 0 | `eslint --max-warnings 0`，无警告 |
| 2 | `npm run typecheck --prefix apps/web` | 0 | `tsc --noEmit` |
| 3 | `npm run test --prefix apps/web` | 0 | 19 tests / 19 pass / 0 fail（6 项门店详情静态检查 + M1 / M2 两项回归断言） |
| 4 | `npm run build --prefix apps/web` | 0 | `next build`；路由表出现 `ƒ /stores/[id]`，编译与类型检查通过 |
| 5 | `npm run lint --prefix apps/api` | 0 | 证明 API 侧未破坏 |
| 6 | `npm run typecheck --prefix apps/api` | 0 | 证明 API 侧未破坏 |
| 7 | `npm run test --prefix apps/api` | 0 | 3 suites / 13 tests 全通过 |
| 8 | `npm run test:contract --prefix apps/api` | 0 | 1 suite / 6 tests 全通过，OpenAPI 契约完好 |
| 9 | `bash scripts/hard-gate.sh` | **0** | 末尾 `[gate] ALL PASSED`；日志 `reports/hard-gate.log`（gitignored，不入库） |
| 10 | `git diff main...HEAD -- docs/api/openapi.yaml apps/api/prisma/schema.prisma` | 0 | 无输出，契约零 diff |

补充核对：`npm run typecheck --prefix apps/web` 在 `next build` 生成 `next-env.d.ts` 之后再次执行仍为 exit 0，
确认新增的 CSS Module 声明与 Next 自带声明无冲突。

**未运行**：浏览器端 375px 视口 / 键盘 Tab / ready 态实景截图未做实测。原因：当前后端源码仅实现 `/health` 与
`/vehicles`，`GET /stores` 运行态不可用（需求已预见），且本运行环境不能常驻 dev server 供浏览器跨调用访问。
因此 ready 态端到端视觉验收与电话链接点击验证受阻断，不写为通过；确定性检查均真实通过。
运行时访问详情页会按 FR-005.2 呈现可读错误态（`role="alert"`），不会白屏。

## 4. 已知限制

1. **后端无 `/stores` 控制器**：`apps/api/src` 仅有 `/health` 与 `/vehicles`。按需求约束不新增接口（属契约变更，须另开签收 PR），
   运行态 404 / 网络错误由错误态承接并上报。
2. **无 `/stores` 列表页与导航入口**：本期详情页仅能通过直链 / 分享到达，属需求范围外，未改首页与根布局。
3. **仓库 `docs/delivery/design.md` 既存偏差**：其脚本表把 web `test` 写成 `node --test test/*.test.ts`，
   而 `apps/web/package.json` 实际为 `node --test test/*.test.mjs`。本次不改该文档契约（改动会触发 design.md →
   hard-gate.sh → ci.yml → 两侧 contract.ts 四处同步），按实际脚本执行并记录于此。
4. **新增 `apps/web/src/css-modules.d.ts` 的理由**：仓库 `.gitignore` 排除 `next-env.d.ts`，独立 `tsc --noEmit`
   在 `next build` 之前无法解析 `store-detail.module.css`；该声明形状与 `next/types/global.d.ts` 一致，
   已在「构建前 / 构建后」两次 typecheck 中验证无冲突。
5. **硬门禁不覆盖 web 单测**：`scripts/hard-gate.sh` 与 CI web job 均不执行 `npm run test --prefix apps/web`，
   已单独真实执行并记录（见上表第 3 行）。

## 5. 交付边界

- 只从 `feature/requirement-7-20261126-0415` 开目标分支 `main` 的 PR，**不合并**。
- PR 描述只写已实际验证的结论；未运行项明确标注，不伪造评审 / 门禁 / 签收证据。
- 交付主干仅 GitHub `zxy7755-droid/zeekr-brand-site`；CNB 仅运行与部署镜像，未推送、未开 MR。
- 签收由唯一人工签收人完成；本需求在已签收契约范围内，不触发重新签收。

---

# 实现记录 · 用户注册界面 `/register`（issue-1795750262423282263）

| 项 | 值 |
| --- | --- |
| 需求身份 | 平台工作项 `issue-1795750262423282263`（来源：本地，外部 ID：无） |
| 执行角色 | 开发实现（任务书标注「后端服务 / 数据与 API」领域节点；上游已签收需求/设计明确本需求为纯前端界面演示，实际按前端页面实现） |
| 工作分支 | `feature/requirement-10-20261127-0331`（基线 `af19e6e`，PR 目标 `main`） |
| 契约基线 | 仓库 `docs/delivery/design.md` + `docs/api/openapi.yaml` v1.0.0（本次零实质改动） |
| 实现结论 | 完成；硬门禁 `bash scripts/hard-gate.sh` 真实 `exit 0`，末行 `[gate] ALL PASSED`，日志 `reports/hard-gate.log` |

## A1. 范围判定（为何本节点不写后端）

任务书工作领域为「后端服务、数据与 API」，交付物模板为 `apps/api`；但上游 `requirement.md`、
`prd.md`、已人工批准的 `design.md` 三者一致裁定：本需求为「用户注册（界面演示）」纯前端页面，
**不开放真实账号注册、不新增任何后端接口 / 数据模型 / OpenAPI 路径**（契约冻结，变更须另开签收 PR）。
本节点严格按上游定型执行，不擅自扩大范围；`apps/api` 现有实现零改动，契约侧仅做验证留痕。

## A2. 改动清单（仅 6 个文件）

| 文件 | 类型 | 用途 |
| --- | --- | --- |
| `apps/web/src/app/register/page.tsx` | 新增 | 客户端组件：表单、客户端校验、密码可见性切换、演示提交反馈 |
| `apps/web/src/app/register/layout.tsx` | 新增 | 路由级 Server Component，声明页面 metadata 标题（见 A4-1） |
| `apps/web/src/app/register/register.module.css` | 新增 | 移动优先布局、响应式、焦点环、对比度、减少动态效果 |
| `apps/web/src/app/layout.tsx` | 修改 | **仅**在 `<nav>` 增加一行「注册」链接，`href={`${BASE_PATH}/register`}`；import 增加 `BASE_PATH` |
| `apps/web/test/register-page.test.mjs` | 新增 | `node:test` 静态源码检查（7 组，覆盖字段/边界/文案/a11y/样式/导航） |
| `docs/delivery/design.md` | 修改（仅路由记录） | §3 页面路由表追加 `/register` 行；四处契约路径常量镜像零改动 |

**零改动（已用 `git diff` 对 `main...HEAD` 与工作区双向核对，均无输出）**：
`docs/api/openapi.yaml`、`apps/api/prisma/schema.prisma`、`apps/api/src/**`、
`apps/web/src/lib/contract.ts`、`apps/api/src/contract.ts`、`scripts/hard-gate.sh`、
`.github/workflows/**`、环境变量与部署配置、现有品牌素材。未向 CNB 推送或开 MR。

## A3. 实现要点

- **零副作用提交**：`handleSubmit` 仅 `event.preventDefault()` → 本地 `validate()` → `setState`。
  合规输入后清空 `values`/`errors`/可见性状态并显示 `role="status"` 提示「未创建真实账号，未提交或存储任何信息。」；
  源码无 `fetch(` / `apiUrl(` / `localStorage` / `sessionStorage` / `document.cookie` / `console.`。
- **表单字段**：仅邮箱 `type="email"` + `autoComplete="email"`、密码/确认密码 `autoComplete="new-password"`、
  知悉声明 `type="checkbox"` 四类；无手机号字段。密码规则 8–64 位且同时含字母与数字；确认密码一致性校验。
- **校验与可访问性**：`noValidate` 关闭原生气泡，统一行内文案；`aria-invalid` + `aria-describedby` 关联错误；
  首错 `refs.current[firstInvalid]?.focus()` 聚焦；顶部 `role="alert"` 摘要随错误态挂载；每个 input 有可见 `<label>`；
  密码切换按钮 `aria-label`（显示密码 / 显示确认密码，可区分）+ `aria-pressed`，仅切换 `type`，不清空值。
- **隐私口径**：知悉声明使用上游固定全文；不采集手机号、不放无效政策链接；页脚 `DISCLAIMER` 由根布局常驻未改。
- **响应式/样式**：`.main` 最大宽 720px 居中、`clamp()` 内边距、长文本 `overflow-wrap: anywhere`；
  输入框与按钮 `min-height: 44px`；`:focus-visible` 3px 焦点环；错误色 `#b00020` 与正文 `#0f172a` 白底高对比；
  `@media (min-width: 640px)` 宽屏适配；`prefers-reduced-motion` 下关闭动画。
- **导航入口**：`href={`${BASE_PATH}/register`}`，本地为空前缀即 `/register`，子路径部署自动带前缀，
  未写死 `/penguin` / `/demo` 或任何域名。

## A4. 验证记录（真实命令 / 真实退出码）

所有命令在仓库根 `/workspace/zeekr-brand-site` 执行；依赖 `npm ci --prefix apps/web`（exit 0）与
`npm ci --prefix apps/api`（exit 0）安装。

| 顺序 | 命令 | 真实退出码 | 说明 |
| --- | --- | --- | --- |
| 1 | `npm run lint --prefix apps/web` | 0 | `eslint --max-warnings 0`，无警告 |
| 2 | `npm run typecheck --prefix apps/web` | 0 | `tsc --noEmit` |
| 3 | `npm run test --prefix apps/web` | 0 | 26 tests / 26 pass / 0 fail（原 19 + 新增 7 组注册页静态检查） |
| 4 | `npm run build --prefix apps/web` | 0 | `next build`；路由表出现 `○ /register` |
| 5 | `bash scripts/hard-gate.sh` | **0** | 末行 `[gate] ALL PASSED`；日志 `reports/hard-gate.log`（gitignored，不入库） |
| 6 | `git diff main...HEAD -- docs/api/openapi.yaml apps/api/prisma/schema.prisma apps/web/src/lib/contract.ts apps/api/src/contract.ts scripts/hard-gate.sh .github/workflows/ci.yml` | 0 | 无输出，契约零 diff |

## A5. 已知限制与偏差说明

1. **metadata 放在路由级 `layout.tsx` 而非 `page.tsx`**：上游设计 §3.1 建议两者同文件，但 Next.js 14.2.15
   明确禁止在 `'use client'` 组件导出 `metadata`（`NEXT_RSC_ERR_CLIENT_METADATA_EXPORT`，已在
   `next/dist/build/webpack/plugins/wellknown-errors-plugin/parseRSC.js` 核实）。故拆分为 Server Component
   `layout.tsx` 声明标题 + Client Component `page.tsx` 承载交互；`npm run build` exit 0 证明标题合规且编译通过。
   静态测试相应断言 `layout.tsx` 中的标题字符串。
2. **静态测试边界**：`register-page.test.mjs` 为源码文本检查，不等同浏览器真实交互验收；键盘全流程、
   读屏播报、320/375/768/1440 视口、Network 面板无请求与存储面板无新增条目需由独立评审/QA 节点人工补充，
   本节点未实测，不写为通过。
3. **硬门禁不覆盖 web 单测**：`scripts/hard-gate.sh` 与 CI web job 不含 `npm run test --prefix apps/web`，
   已单独真实执行并记录（A4 表第 3 行）。
4. **未运行 CI / 浏览器运行时**：GitHub Actions 三 job 由推送后平台运行；本节点只记录本地真实命令结果。

## A6. 交付边界

- 只从 `feature/requirement-10-20261127-0331` 开目标分支 `main` 的 PR，**不合并**。
- PR 描述只写已实际验证的结论；未运行项明确标注，不伪造评审 / 门禁 / 签收证据。
- 交付主干仅 GitHub `zxy7755-droid/zeekr-brand-site`；CNB 仅运行与部署镜像，未推送、未开 MR。
- 本需求在已签收契约范围内，不触发重新签收；签收由唯一人工签收人完成。

---

# 实现记录 · 南京门店用户活动页（大转盘抽奖）`/events/nanjing`

| 项 | 值 |
| --- | --- |
| 需求身份 | 平台工作项 `issue-1796014214912342002`（来源：本地，外部 ID：无；补建标记 `entryguard:502406cbdd143c497de4b32b452658f124280321affd23211dc3af1774313c4e`） |
| 执行角色 | 前端开发实现（任务书工作领域：前端页面、交互、可访问性与响应式；交付物 `apps/web`） |
| 工作分支 | `feature/requirement-11-20261130-0450`（基线 `main`，PR 目标 `main`） |
| 契约基线 | 仓库 `docs/delivery/design.md` + `docs/api/openapi.yaml` v1.0.0（本次仅补页面路由记录，四处常量镜像零改动） |
| 实现结论 | 完成；硬门禁 `bash scripts/hard-gate.sh` 真实 `exit 0`，末行 `[gate] ALL PASSED`，日志 `reports/hard-gate.log` |

## B1. 范围判定（纯前端实现，后端零改动）

任务书工作领域为「前端页面、交互、可访问性与响应式」，执行角色「前端开发实现」，交付物为 `apps/web`。
上游 `requirement.md`、`prd.md`、人工批准的两份 `decision.md` 与 `design.md` 一致裁定：本需求为
「南京线下门店用户活动页（大转盘抽奖）」**纯前端界面演示**，不新增接口、不新增表 / 字段 / 枚举、
不修改 OpenAPI / Prisma / 环境变量 / 部署契约。本节点严格按上游定型执行，不擅自扩大范围；
`apps/api` 现有实现零改动，后端只在硬门禁中做 lint / typecheck / 单测 / 契约测试的验证留痕。

## B2. 改动清单（7 个文件，与 `/register` 实现记录同构）

| 文件 | 类型 | 用途 |
| --- | --- | --- |
| `apps/web/src/app/events/nanjing/page.tsx` | 新增 | 客户端组件：8 扇区转盘、三态状态机、示意结果、无障碍与响应式结构 |
| `apps/web/src/app/events/nanjing/layout.tsx` | 新增 | 路由级 Server Component，声明 metadata，规避客户端导出 metadata 报错 |
| `apps/web/src/app/events/nanjing/nanjing.module.css` | 新增 | CSS 绘制盘面 / 指针、移动优先布局、焦点环、减少动态效果与宽屏断点 |
| `apps/web/src/app/layout.tsx` | 修改 | **仅**在 `<nav>` 增加一行「南京活动」链接，``href={`${BASE_PATH}/events/nanjing`}``；`DISCLAIMER` 页脚未改 |
| `apps/web/test/nanjing-event-page.test.mjs` | 新增 | `node:test` 静态源码检查（7 组，覆盖结构 / 文案 / 状态机 / a11y / 合规 / 样式 / 导航） |
| `docs/delivery/design.md` | 修改（仅路由记录） | §3 页面路由表追加 `/events/nanjing` 行及说明；四处契约路径常量镜像零改动 |
| `docs/delivery/implementation.md` | 修改 | 追加本实现记录 |

**零改动（已用 `git diff main...HEAD` 与工作区双向核对，均无输出）**：`docs/api/openapi.yaml`、
`apps/api/prisma/schema.prisma`、`apps/api/src/**`、`apps/web/src/lib/contract.ts`、
`apps/api/src/contract.ts`、`scripts/hard-gate.sh`、`.github/workflows/**`、环境变量与部署配置、
现有品牌素材。未向 CNB 推送或开 MR。

## B3. 实现要点

- **盘面与结果**：`PRIZES` 为 8 项示意文案；CSS `conic-gradient` 绘制 8 扇区，指针为 CSS 三角形，
  标签在 DOM 中逐项渲染。本地 `Math.random()` 选扇区，目标角按 45° 扇区中心对齐；结果文案取同一
  `index` 的示意文案。无真实奖品、无权益承诺、无中奖记录。
- **状态机**：`idle` → `spinning` → `result`。`spinning` 期间按钮 `disabled`，避免重复触发；
  `result` 态显示「再抽一次」并回到 `idle`、角度归零。完成信号由 `setTimeout` 给出，不依赖
  `transitionend`；`useEffect` 卸载清理定时器，重置时清除未完成定时器。
- **减少动态效果**：常规过渡 2600ms；`prefers-reduced-motion: reduce` 下 CSS 过渡缩短到 0.01ms，
  定时器同步缩短到 200ms，结果仍可到达。非视觉传达依赖 `role="status"` 文案。
- **零副作用**：页面源码无 `fetch(` / `apiUrl(` / `localStorage` / `sessionStorage` /
  `document.cookie` / `console.` / 表单输入 / `type="tel"` / 非 localhost 域名；不写网络请求、不采个人信息、
  不写浏览器存储、不进 URL。
- **可访问性**：原生 `<button type="button">`；`<main>` + `<h1>` + `<section>` + `aria-labelledby`；
  盘面 `role="img"` + `aria-label`；状态区 `role="status"` + `aria-live="polite"` + `aria-atomic="true"`；
  `:focus-visible` 3px 焦点环、`min-height: 44px` 触控目标、长文案 `overflow-wrap: anywhere`。
- **响应式**：`max-width: 960px` 居中 + `clamp()` 内边距；盘面 `width: min(88vw, 420px)` +
  `aspect-ratio: 1`；`@media (min-width: 640px)` 下转盘与门店示意卡片并排，间距加大。
- **品牌与合规**：盘面、指针、中心标识均为 CSS / 文本，无外链图片与第三方标识；门店名称 / 区域 /
  营业时间全部标注「工程示意」，无真实电话与预约入口；常驻演示声明；页脚 `DISCLAIMER` 由根布局继承未改。
- **导航入口**：``href={`${BASE_PATH}/events/nanjing`}``，本地为空前缀即 `/events/nanjing`，
  子路径部署自动带前缀，未写死 `/penguin` / `/demo` 或任何域名。

## B4. 验证记录（真实命令 / 真实退出码）

所有命令在仓库根 `/workspace/zeekr-brand-site` 对应的工作分支执行；依赖通过
`npm ci --prefix apps/web`（exit 0）与 `npm ci --prefix apps/api`（exit 0）安装。

| 顺序 | 命令 | 真实退出码 | 说明 |
| --- | --- | --- | --- |
| 1 | `npm run test --prefix apps/web` | 0 | 33 tests / 33 pass / 0 fail（原 26 + 新增 7 组南京活动页静态检查） |
| 2 | `npm run lint --prefix apps/web` | 0 | `eslint --max-warnings 0`，无警告 |
| 3 | `npm run typecheck --prefix apps/web` | 0 | `tsc --noEmit` |
| 4 | `npm run build --prefix apps/web` | 0 | `next build`；路由表出现 `○ /events/nanjing` |
| 5 | `bash scripts/hard-gate.sh` | **0** | 先定位含脚本的仓库根；末尾 `[gate] ALL PASSED`；日志 `reports/hard-gate.log`（gitignored，不入库） |
| 6 | `git diff main...HEAD -- docs/api/openapi.yaml apps/api/prisma/schema.prisma apps/api/src apps/web/src/lib/contract.ts apps/api/src/contract.ts scripts/hard-gate.sh .github/workflows/ci.yml` | 0 | 无输出，契约零 diff |
| 7 | `git diff --check` | 0 | 无空白错误 |

硬门禁内七步均真实 exit 0：web lint → web typecheck → api lint → api typecheck → api unit test
（3 suites / 13 tests）→ web build → api contract test（1 suite / 6 tests）。

## B5. 已知限制

1. **静态测试边界**：`nanjing-event-page.test.mjs` 为源码文本检查，不等同浏览器真实交互验收；
   键盘全流程、读屏播报、`prefers-reduced-motion` 实际效果、320 / 375 / 640 / 1280px 视口、
   Network 面板无请求与存储面板无新增条目需由独立评审 / QA 节点人工补充，本节点未实测，不写为通过。
2. **未运行 CI / 浏览器运行时 / staging**：GitHub Actions 三 job 与 staging 页面访问由推送后平台 / 部署节点执行；
   本节点只记录本地真实命令结果，不声称远端检查已通过。
3. **硬门禁不覆盖 web 单测**：`scripts/hard-gate.sh` 与 CI web job 均不执行 `npm run test --prefix apps/web`，
   已单独真实执行并记录（B4 表第 1 行）。
4. **依赖安全告警**：`npm ci` 输出既有依赖的老版本 / 漏洞告警；本次需求范围不含依赖升级，未修改锁文件，
   硬门禁与全部已运行检查均为真实 exit 0。
5. **`prefers-reduced-motion` 的 200ms 完成信号**为前端定时器分支；源码级测试断言常量与媒体查询存在，
   真实系统偏好切换效果未在本节点浏览器实测。

## B6. 交付边界

- 只从 `feature/requirement-11-20261130-0450` 开目标分支 `main` 的 PR，**不合并**。
- PR 描述只写已实际验证的结论；未运行项明确标注，不伪造评审 / 门禁 / 签收证据。
- 交付主干仅 GitHub `zxy7755-droid/zeekr-brand-site`；CNB 仅运行与部署镜像，未推送、未开 MR。
- 本需求在已签收契约范围内，不触发重新签收；签收由唯一人工签收人完成。

---

# 实现记录 · 独立评审 REJECT 返工（B1 / M1 / M3，M2 口径闭环）

| 项 | 值 |
| --- | --- |
| 需求身份 | 平台工作项 `issue-1796014214912342002`（来源：本地，外部 ID：无） |
| 执行角色 | 前端开发实现（返工节点；工作领域：前端页面、交互、可访问性与响应式） |
| 触发 | 前端独立评审 `review-web.md` 结论 **REJECT**，阻断项 B1；策略「仅修复失败项」 |
| 工作分支 | `feature/requirement-11-20261130-0450`（基线 `main`，PR 目标 `main`） |
| 契约基线 | `docs/delivery/design.md` + `docs/api/openapi.yaml` v1.0.0（本次零改动） |
| 返工结论 | B1 / M1 / M3 已修复；M2 按需求 §0.4 / FR-7 / design §3.6 的既定口径书面闭环并标注待签收确认；`bash scripts/hard-gate.sh` 真实 `exit 0` |

## C1. 阻断项 B1：根布局导航在 320 / 375px 横向溢出

**问题（评审原结论）**：`apps/web/src/app/layout.tsx` 的页头为内联样式
`display:flex` + `padding:'12px 32px'` + `gap:14`，`nav` 为不换行 `display:flex` + `gap:22`，
本次又新增第 7 个导航项「南京活动」。320px 视口下固定 padding(64px) + logo(40px) +
6 个 nav gap(132px) + 7 个中文链接文本宽度必然超过 320px，且页面 CSS 无法消除继承页头的溢出，
违反需求 §8 与 PRD AC-12「320/375/640/1280px 无横向滚动」。

**修复方式（真实代码改动，不是改测试文案）**：内联样式无法表达媒体查询 / `:focus-visible` /
`flex-wrap`，因此把根布局的 header / brand / nav / navLink / footer 抽到同目录 CSS Module
`apps/web/src/app/layout.module.css`（沿用仓库既有 `*.module.css` 约定，已有
`src/css-modules.d.ts` 类型声明）：

- `.header`：`box-sizing:border-box`、`display:flex`、`flex-wrap:wrap`、`width/max-width:100%`、
  `padding:12px clamp(16px,4vw,32px)`、`gap:10px clamp(10px,2vw,22px)`；
- `.brand`：`flex-wrap:wrap`、`min-width:0`、`max-width:100%`，品牌文字 `font-size:clamp(1rem,4vw,18px)`
  + `overflow-wrap:anywhere`；
- `.nav`：`flex-wrap:wrap`、`min-width:0`、`max-width:100%`、`gap:6px clamp(10px,2vw,22px)`；
- `.navLink`：`min-width:0`、`max-width:100%`、`white-space:normal`、`overflow-wrap:anywhere`、
  `min-height:44px`（AC-12 触控目标）、`:focus-visible` 3px 焦点环 + `outline-offset:2px`（AC-9）；
- `.footer`：`box-sizing:border-box`、`max-width:100%`、`padding:28px clamp(16px,4vw,32px)`、
  `overflow-wrap:anywhere`；`DISCLAIMER` 版权仍在根布局常驻，未移除、未在页面内重复；
- `@media (max-width:1024px)`：单行放不下品牌 + 7 项导航时改为换行布局，页头 `position:static`
  避免多行页头 sticky 常驻遮挡正文，`.brand` / `.nav` 各占整行并内部换行。

**未采用的做法**：未用 `body { overflow-x:hidden }` 掩盖溢出（会隐藏可达内容），未隐藏任何导航入口，
未把 nav 变成需横向滚动才能看到全部分项的区域。7 个入口在 DOM 中全部保留且键盘可达。

**验收口径对应**：`>南京活动</a>`、`${BASE_PATH}/events/nanjing`、`DISCLAIMER` 均保留，
无 `/penguin/`、`/demo/` 硬编码；契约文件（`design.md` / OpenAPI / Prisma / 前后端 `contract.ts` /
`hard-gate.sh` / `ci.yml`）零改动。

## C2. 重要项 M1：读屏用户无法获知 8 个示意扇区标签

**问题**：盘面 `wheelStage` 为 `role="img"`，其后代被呈现为图像内容，且 `wheelLabels` 带
`aria-hidden="true"`，8 个扇区标签未进入无障碍树，读屏用户只能听到泛化的「包含 8 个示意扇区」。

**修复**：在盘面外（不受 `role="img"` 影响）新增
`<ul className={styles.srOnly} aria-label="示意奖项列表（共 8 项，均为示意文案）">`，
由 `PRIZES.map` 逐项渲染 `<li>第 N 个扇区：{prize}</li>`。`.srOnly` 用 `position:absolute`
+ 1px + `clip:rect(0,0,0,0)` 做视觉隐藏，**不使用** `display:none` / `visibility:hidden` /
`aria-hidden`，保证进入无障碍树；视觉盘面仍保留 `aria-hidden`，不重复播报。

## C3. 中等项 M3：复位时 2.6s 反向动画与 idle 态并存

**问题**：`resetSpin()` 立即 `setStatus('idle')` 且 `setRotation(0)`，但 `.wheel` 常驻
`transition: transform 2600ms`，视觉盘面仍在反向转回 0°，用户可立即再次点击「开始抽奖」，
状态与视觉不同步。

**修复**：`.wheel` 基础态改为 `transition:none`；新增 `.wheelSpinning`
（`transition: transform 2600ms ...`），仅在 `status === 'spinning'` 时挂载到盘面 className。
因此 idle / result 态改 rotation 均为瞬时归位，不再出现 2.6s 反向动画；
`prefers-reduced-motion: reduce` 规则同步覆盖 `.wheel` 与 `.wheelSpinning`。
完成信号仍以 `setTimeout` 为准、卸载清理定时器不变，功能与结果播报不受影响。

## C4. M2 口径闭环（页脚「常驻」）

评审指出 PRD AC-7「任意滚动位置都能看到」与工程需求 §0.4「沿用根布局 `DISCLAIMER`、
任何视口下可见」/ FR-7「继承根布局 `DISCLAIMER`，测试可从 `layout.tsx` 断言存在」/
design §3.6「页面内不重复、不移除」的表述存在口径分歧，并要求由产品 / 签收人确认。

**本节点处理（不擅自扩大范围）**：按已签收的 `requirement.md` / `design.md` 口径执行——
`DISCLAIMER` 由根布局常驻、全站每页渲染、未移除、未在活动页内重复；本次已让 footer
`box-sizing:border-box` + `max-width:100%` + `clamp()` padding + `overflow-wrap:anywhere`，
保证 320/375/640/1280px 任意视口宽度下版权文字不被裁切、不参与横向溢出。
改为 sticky/fixed 底部条会影响全站所有页面并可能遮挡正文与按钮，属于全站既有模式的变更，
超出本 PR 最小范围，**未在本节点实施**；该口径差异留待唯一签收人 / QA 在 staging 按 AC-7 原文
确认，若确需改动应另开需求。此项如实标注为「待签收确认」，不写成已通过。

## C5. 回归证据（新增，覆盖本次缺陷）

新增 `apps/web/test/root-layout-responsive.test.mjs`（9 组 `node:test` 断言）：

- B1：断言旧的固定 `padding:'12px 32px'` / `gap:22` / `gap:14` 内联样式已移除、已引入 CSS Module；
  断言无 `overflow-x:hidden` 掩盖；断言 `flex-wrap:wrap`（≥3 处）、`min-width:0`、
  `max-width:100%`、`box-sizing:border-box`、`overflow-wrap:anywhere`、`white-space:normal`、
  `clamp(16px,4vw,32px)`、`@media (max-width:1024px)`、`flex:1 1 100%` 均存在；
  断言 7 个导航项均带 `navLink` 类且 `:focus-visible` 3px 焦点环 + `min-height:44px`。
- **确定性布局预算**（非浏览器实测）：对 320/375/640/1280px 逐一求值
  `clamp(16px,4vw,32px)` 得到可用宽度，验证最宽单项（「技术与安全」13/14px + 20px padding）
  与品牌 logo 单元均可单独放入；在 `flex-wrap:wrap` + `min-width:0` + `max-width:100%` 下，
  「单项均可容纳」即证明浏览器可逐行换行、不存在撑破视口的单行。同时给出**反证**：
  按旧实现参数估算的「7 项强制单行」宽度 > 320px，复现缺陷前提。
- §8：从真实 CSS 解析 `.main` / `.wheelStage` 的 `clamp(16px,5vw,40px)`、
  `min(88vw,420px)`、`max-width:100%`、`aspect-ratio:1`，对四个视口验证盘面宽度不超过内容盒。
- M1：断言 8 项 `PRIZES`、视觉隐藏 `<ul>` 由 `PRIZES.map` 生成、列表块无 `aria-hidden` /
  `display:none` / `visibility`、CSS `.srOnly` 用 `position:absolute` + `clip:rect` 而非 `display:none`。
- M3：断言 `.wheel` 基础态 `transition:none`、`.wheelSpinning` 承载 2600ms 过渡、仅 spinning 态挂载、
  reduced-motion 规则覆盖两者。

补充核对：`next build` 产出的 `apps/web/.next/static/css/b6004e1f02599826.css` 中实测包含
`flex-wrap:wrap`（minifier 将 `.brand` 与 `.header` 合并为同一规则）、`.layout_nav__*{flex-wrap:wrap}`、
完整的 `@media (max-width:1024px){...}` 块、`min-height:44px`、
`.layout_navLink__*:focus-visible{outline:3px solid #0b62c4;outline-offset:2px}`，
证明响应式规则真实进入生产 CSS 产物，而非仅存在于源码。

## C6. 验证记录（真实命令 / 真实退出码）

所有命令在仓库根 `/workspace/zeekr-brand-site` 执行，工作分支 `feature/requirement-11-20261130-0450`。

| 顺序 | 命令 | 真实退出码 | 说明 |
| --- | --- | --- | --- |
| 1 | `npm run lint --prefix apps/web` | 0 | `eslint --max-warnings 0`，无警告 |
| 2 | `npm run typecheck --prefix apps/web` | 0 | `tsc --noEmit`，新增 CSS Module import 通过 |
| 3 | `npm run test --prefix apps/web` | 0 | **42 tests / 42 pass / 0 fail**（原 33 + 新增 9 组回归断言） |
| 4 | `npm run build --prefix apps/web` | 0 | `next build`，路由表含 `○ /events/nanjing` |
| 5 | `bash scripts/hard-gate.sh` | **0** | 7 步全 `[ok]`，末行 `[gate] ALL PASSED`；日志 `reports/hard-gate.log`（gitignored） |
| 6 | `git diff main...HEAD -- docs/api/openapi.yaml apps/api/prisma/schema.prisma apps/api/src apps/web/src/lib/contract.ts apps/api/src/contract.ts scripts/hard-gate.sh .github/workflows/ci.yml` | 0 | 无输出，契约零 diff |
| 7 | `git diff --check` | 0 | 无空白错误 |
| 8 | `git ls-files` 禁用产物扫描 | 0（grep 无匹配） | 无 `node_modules` / `dist` / `.next` / `reports` / `.env*` 被跟踪 |

命令原始输出留痕：运行工作区根目录 `_web_lint.log`、`_web_tc.log`、`_web_test_rework.log`、
`_web_build.log`、`_hard_gate_rework.log`；硬门禁日志 `reports/hard-gate.log`（末行 `[gate] ALL PASSED`）。

## C7. 已知限制（如实标注，不写成通过）

1. **未做浏览器真实视口测量**：本环境无 Chromium / Playwright / Puppeteer / jsdom，
   未实测 `document.documentElement.scrollWidth <= innerWidth`、键盘 Tab 全流程、读屏播报、
   `prefers-reduced-motion` 系统偏好切换、Network / Storage 面板与多视口截图。
   C5 的布局预算与源码 / 产物 CSS 断言是**确定性静态证据**，不等同浏览器实测；
   AC-12 / AC-9~AC-11 的真实浏览器验收仍须由 QA / staging 人工完成。
2. **M2 口径待签收确认**：见 C4，未将 footer 改为 sticky/fixed，不宣称 PRD AC-7 字面要求已满足。
3. **未运行 CI / staging**：GitHub Actions 三 job 与 staging 访问由推送后平台 / 部署节点执行，
   本节点仅记录本地真实命令结果，不声称远端检查已通过。
4. **硬门禁不覆盖 web 单测**：`scripts/hard-gate.sh` 与 CI web job 不执行
   `npm run test --prefix apps/web`，已单独真实执行并记录（C6 表第 3 行）。

## C8. 改动清单（本次返工）

| 文件 | 类型 | 用途 |
| --- | --- | --- |
| `apps/web/src/app/layout.module.css` | 新增 | 根布局 header / nav / footer 响应式 CSS Module（B1、footer 视口自适应） |
| `apps/web/src/app/layout.tsx` | 修改 | 内联样式改为 CSS Module 类名；保留 7 个入口、`BASE_PATH`、`DISCLAIMER` |
| `apps/web/src/app/events/nanjing/page.tsx` | 修改 | M1 读屏可读奖项列表；M3 spinning 态过渡挂载 |
| `apps/web/src/app/events/nanjing/nanjing.module.css` | 修改 | 新增 `.srOnly` / `.wheelSpinning`，`.wheel` 基础态 `transition:none`，reduced-motion 同步 |
| `apps/web/test/root-layout-responsive.test.mjs` | 新增 | 9 组回归断言（B1 布局预算 / M1 / M3 / §8） |
| `docs/delivery/implementation.md` | 修改 | 追加本返工记录 |

**零改动**：OpenAPI、Prisma schema、`apps/api/src/**`、前后端 `contract.ts`、
`scripts/hard-gate.sh`、`.github/workflows/ci.yml`、环境变量 / 部署配置、`docs/delivery/design.md`
路径常量、既有品牌素材、`package.json` / 锁文件。未向 CNB 推送或开 MR。

## C9. 交付边界

- 只从 `feature/requirement-11-20261130-0450` 向 GitHub `main` 开 PR（PR #33 已存在且 open / 未合并），
  push 新提交即更新该 PR，**不合并 main**。
- 不自行评审、不伪造评审 / 签收 / 门禁证据；签收由唯一人工签收人（宗雪源）完成。
- 交付主干仅 GitHub `zxy7755-droid/zeekr-brand-site`；CNB 仅运行与部署镜像。
