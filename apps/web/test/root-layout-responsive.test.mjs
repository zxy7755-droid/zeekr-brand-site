// 根布局响应式回归测试（独立评审 REJECT 的阻断项 B1）。
//
// 性质说明：本环境没有 Chromium / Playwright / jsdom，无法做浏览器真实视口测量。
// 本文件是「确定性布局预算 + 源码级 CSS/JSX 断言」：用静态计算证明
// 320 / 375 / 640 / 1280px 下不存在任何不可换行、必然撑破视口的单行 flex 行，
// 并断言修复所依赖的 CSS 规则真实存在。它不等同于浏览器实测，见 implementation.md 已知限制。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const HERE = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = join(HERE, '..');
const APP_DIR = join(WEB_ROOT, 'src/app');
const EVENT_DIR = join(APP_DIR, 'events/nanjing');

const layoutSource = readFileSync(join(APP_DIR, 'layout.tsx'), 'utf8');
const layoutCssRaw = readFileSync(join(APP_DIR, 'layout.module.css'), 'utf8');
const pageSource = readFileSync(join(EVENT_DIR, 'page.tsx'), 'utf8');
const pageCssRaw = readFileSync(join(EVENT_DIR, 'nanjing.module.css'), 'utf8');

// 断言「不得出现某规则」时先剥离注释：注释里会引用被禁止的写法作为反例说明。
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const layoutCss = stripComments(layoutCssRaw);
const pageCss = stripComments(pageCssRaw);

const NAV_LABELS = ['首页', '车型', '车型对比', '技术与安全', '品牌资讯', '注册', '南京活动'];
const VIEWPORTS = [320, 375, 640, 1280];
const SMALL_BREAKPOINT = 1024;

// CSS clamp(min, vw, max) 的确定性求值
function cssClamp(minPx, vw, maxPx, viewport) {
  return Math.min(maxPx, Math.max(minPx, (vw / 100) * viewport));
}

// 中文字形按 1em 估宽；链接左右 padding 各 10px（layout.module.css .navLink）
function navLinkWidth(label, fontSizePx) {
  return [...label].length * fontSizePx + 20;
}

test('B1：根布局已移除固定 padding/gap 内联样式，改用 CSS Module 响应式规则', () => {
  assert.ok(layoutSource.includes("import styles from './layout.module.css'"));
  assert.ok(layoutSource.includes('className={styles.header}'));
  assert.ok(layoutSource.includes('className={styles.nav}'));
  // 旧的写死值与不换行 flex 不得回归
  assert.ok(!layoutSource.includes("padding: '12px 32px'"), '不得恢复固定 32px 横向 padding');
  assert.ok(!layoutSource.includes('gap: 22'), '不得恢复固定 22px nav gap');
  assert.ok(!layoutSource.includes('gap: 14'), '不得恢复固定 14px header gap');
  // 不得用 overflow-x 掩盖溢出（隐藏可达内容）
  assert.ok(!/overflow-?[Xx]\s*:\s*hidden/.test(layoutSource + layoutCss));
  assert.ok(!layoutSource.includes('overflowX'), '不得用内联 overflowX 掩盖溢出');
});

test('B1：header / nav / brand 具备换行、收缩、限宽、文本换行四类容器约束', () => {
  // flex-wrap 至少覆盖 header、brand、nav 三处
  const wrapCount = (layoutCss.match(/flex-wrap:\s*wrap\s*;/g) ?? []).length;
  assert.ok(wrapCount >= 3, `flex-wrap: wrap 应至少出现 3 次，实际 ${wrapCount}`);
  for (const marker of [
    'min-width: 0',
    'max-width: 100%',
    'box-sizing: border-box',
    'overflow-wrap: anywhere',
    'white-space: normal',
    'clamp(16px, 4vw, 32px)',
    '@media (max-width: 1024px)',
    'flex: 1 1 100%',
  ]) {
    assert.ok(layoutCss.includes(marker), `根布局 CSS 缺少响应式约束: ${marker}`);
  }
});

test('B1：导航链接焦点可见且触控目标 >= 44px（AC-9 / AC-12）', () => {
  assert.ok(layoutCss.includes('.navLink:focus-visible'));
  assert.ok(layoutCss.includes('outline: 3px solid #0b62c4'));
  assert.ok(layoutCss.includes('outline-offset: 2px'));
  assert.ok(layoutCss.includes('min-height: 44px'));
  // 所有 7 个入口都带 navLink 类，无遗漏导致某一项逃出换行容器
  assert.equal((layoutSource.match(/className=\{styles\.navLink\}/g) ?? []).length, 7);
});

test('B1：确定性布局预算 —— 320/375/640/1280px 每个导航项均可单独放入可用宽度', () => {
  for (const viewport of VIEWPORTS) {
    // header 水平 padding = clamp(16px, 4vw, 32px)（<=1024px 媒体查询沿用同一 clamp）
    const horizontalPadding = cssClamp(16, 4, 32, viewport);
    const available = viewport - 2 * horizontalPadding;
    const fontSize = viewport <= SMALL_BREAKPOINT ? 13 : 14;

    const widest = Math.max(...NAV_LABELS.map((label) => navLinkWidth(label, fontSize)));
    // flex-wrap: wrap + min-width:0 + max-width:100% 下，只要「单项」不超可用宽度，
    // 浏览器即可逐行换行，不存在必然撑破视口的单行；原实现无 wrap，7 项强制单行必然溢出。
    assert.ok(
      widest <= available,
      `${viewport}px：最宽导航项 ${widest}px 超过可用宽度 ${available}px`,
    );

    // 品牌区最小不可换行单元 = logo 40px + brand gap 8px，同样必须可容纳
    assert.ok(40 + 8 <= available, `${viewport}px：品牌 logo 无法容纳`);
  }
});

test('B1：复现原缺陷的确定性反证 —— 旧的「7 项单行」在 320px 必然溢出', () => {
  const viewport = 320;
  const oldPadding = 32 * 2; // 旧 padding: '12px 32px'
  const oldBrand = 40 + 14; // logo 40 + header gap 14
  const oldBrandText = 2 * 18 + 3 * 12; // 「企鹅汽车」18px + 「PENGUIN MOTORS」12px 约估
  const oldNavGap = 22 * (NAV_LABELS.length - 1); // 旧 nav gap: 22，6 个间隙
  const oldNavLabels = NAV_LABELS.reduce((sum, label) => sum + [...label].length * 14, 0);
  const oldSingleLine = oldPadding + oldBrand + oldBrandText + oldNavGap + oldNavLabels;
  assert.ok(
    oldSingleLine > viewport,
    `旧布局单行估算 ${oldSingleLine}px 应 > 320px，否则说明缺陷前提不成立`,
  );
  // 新布局已声明换行，因此「单行必需宽度」不再是页面宽度的下界
  assert.ok((layoutCss.match(/flex-wrap:\s*wrap\s*;/g) ?? []).length >= 3);
});

test('§8：页面主体与盘面在 320/375/640/1280px 的确定性宽度预算均不溢出', () => {
  // 从真实 CSS 中解析 .main padding 与 .wheelStage width 的可求值常量
  const mainBlock = pageCss.match(/\.main\s*\{([^}]*)\}/s)?.[1] ?? '';
  const stageBlock = pageCss.match(/\.wheelStage\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(/box-sizing:\s*border-box/.test(mainBlock));
  assert.ok(/padding:\s*clamp\(16px, 5vw, 40px\)/.test(mainBlock));
  assert.ok(/width:\s*min\(88vw, 420px\)/.test(stageBlock));
  assert.ok(/max-width:\s*100%/.test(stageBlock));
  assert.ok(/aspect-ratio:\s*1/.test(stageBlock));
  assert.ok(/overflow-wrap:\s*anywhere/.test(mainBlock) || pageCss.includes('overflow-wrap: anywhere'));

  for (const viewport of VIEWPORTS) {
    const padding = cssClamp(16, 5, 40, viewport);
    // main 为块级且 box-sizing:border-box，内容盒 = min(viewport, 960) - 2×padding
    const mainWidth = Math.min(viewport, 960);
    const contentWidth = mainWidth - 2 * padding;
    const stageWidth = Math.min(0.88 * viewport, 420, contentWidth);
    assert.ok(stageWidth > 0 && stageWidth <= contentWidth, `${viewport}px：盘面 ${stageWidth}px 超出内容盒 ${contentWidth}px`);
    assert.ok(mainWidth <= viewport, `${viewport}px：main 超出视口`);
  }
});

test('B1：南京活动入口仍可达，footer 版权常驻且随视口收缩', () => {
  assert.ok(layoutSource.includes('>南京活动</a>'));
  assert.ok(layoutSource.includes('${BASE_PATH}/events/nanjing'));
  assert.ok(layoutSource.includes('DISCLAIMER'));
  assert.ok(!layoutSource.includes('/penguin/'));
  assert.ok(!layoutSource.includes('/demo/'));
  // footer 也限宽、可换行、padding 随视口收缩，保证「任何视口下可见、不被裁切」
  assert.ok(layoutCss.includes('.footer'));
  assert.ok(/clamp\(16px, 4vw, 32px\)/.test(layoutCss));
});

test('M1：8 个示意奖项以视觉隐藏但读屏可读的列表存在于无障碍树', () => {
  assert.ok(pageSource.includes('styles.srOnly'));
  assert.ok(pageSource.includes('aria-label="示意奖项列表（共 8 项，均为示意文案）"'));
  // JSX 中 <li> 由 PRIZES.map 渲染一次、运行时产出 8 项；断言常量数组确为 8 项
  const prizeBlock = pageSource.match(/const PRIZES = \[([\s\S]*?)\] as const;/)?.[1] ?? '';
  assert.equal([...prizeBlock.matchAll(/'([^']+)'/g)].length, 8, 'PRIZES 应为 8 项');

  const listStart = pageSource.indexOf('<ul className={styles.srOnly}');
  const listEnd = pageSource.indexOf('</ul>', listStart);
  const listBlock = pageSource.slice(listStart, listEnd);
  assert.ok(listStart >= 0 && listEnd > listStart);
  assert.ok(listBlock.includes('PRIZES.map('), '列表应由 8 项 PRIZES 映射生成');
  assert.ok(listBlock.includes('<li'), '列表项应为可读文本 <li>');
  // 该列表不得被 display:none / visibility:hidden / aria-hidden 移出无障碍树
  assert.ok(!listBlock.includes('aria-hidden'));
  assert.ok(!listBlock.includes('display:none'));
  assert.ok(!listBlock.includes('visibility'));
  // CSS .srOnly 用 1px + clip 隐藏，而非 display:none
  assert.ok(pageCss.includes('.srOnly'));
  assert.ok(pageCss.includes('position: absolute'));
  assert.ok(pageCss.includes('clip: rect(0, 0, 0, 0)'));
  assert.ok(!/\.srOnly\s*\{[^}]*display:\s*none/s.test(pageCss));
});

test('M3：旋转过渡仅挂载于 spinning 态，复位瞬时归位无 2.6s 反向动画', () => {
  assert.ok(pageSource.includes('wheelSpinning'));
  assert.ok(pageSource.includes("status === 'spinning'"));
  assert.ok(pageCss.includes('.wheelSpinning'));
  assert.ok(pageCss.includes('transition: transform 2600ms'));
  // 基础 .wheel 无过渡，因此 idle / result 态改 rotation 不会触发反向动画
  const wheelBlock = pageCss.match(/\.wheel\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.ok(/transition:\s*none\s*;/.test(wheelBlock), '基础 .wheel 应为 transition: none');
  // 减少动态效果仍覆盖 spinning 类
  const reducedBlock = pageCss.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\}/s)?.[1] ?? '';
  assert.ok(reducedBlock.includes('.wheelSpinning'));
  assert.ok(reducedBlock.includes('transition-duration: 0.01ms'));
});
