// 南京门店用户活动页静态源码检查（issue-1796014214912342002）。
// 这是源码级约束检查，不等同于浏览器真实交互 / 读屏 / 多视口验收。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const HERE = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = join(HERE, '..');
const EVENT_DIR = join(WEB_ROOT, 'src/app/events/nanjing');

const pageSource = readFileSync(join(EVENT_DIR, 'page.tsx'), 'utf8');
const routeLayoutSource = readFileSync(join(EVENT_DIR, 'layout.tsx'), 'utf8');
const cssSource = readFileSync(join(EVENT_DIR, 'nanjing.module.css'), 'utf8');
const rootLayoutSource = readFileSync(join(WEB_ROOT, 'src/app/layout.tsx'), 'utf8');

function assertNoExternalDomain(source, label) {
  const external = source.match(/https?:\/\/(?!localhost)[a-z0-9.-]+/gi) ?? [];
  assert.deepEqual(external, [], `${label}发现硬编码域名: ${external.join(', ')}`);
}

test('南京活动页为客户端组件，主标题与演示声明正确', () => {
  assert.ok(pageSource.trimStart().startsWith("'use client'"));
  assert.ok(pageSource.includes('data-testid="nanjing-event-page"'));
  assert.ok(pageSource.includes('南京门店用户活动（界面演示）'));
  assert.ok(pageSource.includes('本页为界面演示，奖项与门店信息均为示意，不产生真实奖品或权益。'));
  assert.ok(routeLayoutSource.includes('南京门店用户活动（界面演示） | 企鹅汽车 PENGUIN MOTORS'));
});

test('盘面包含 8 个示意扇区，文案均为示意且不承诺真实权益', () => {
  const prizeBlock = pageSource.match(/const PRIZES = \[([\s\S]*?)\] as const;/)?.[1] ?? '';
  const prizes = [...prizeBlock.matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.equal(prizes.length, 8, '奖项常量应为 8 项');
  assert.ok(prizes.includes('谢谢参与'));
  assert.ok(prizes.some((prize) => prize.includes('示意')));
  assert.ok(pageSource.includes('PRIZES.map((prize, index)'));
  assert.ok(pageSource.includes('aria-label="大转盘示意盘面，包含 8 个示意扇区"'));
  for (const forbidden of ['中奖即领取', '到店兑奖', '领取奖品', '真实奖品已发放']) {
    assert.ok(!pageSource.includes(forbidden), `不应出现真实承诺: ${forbidden}`);
  }
});

test('抽奖状态机为 idle → spinning → result，且有定时器与卸载清理', () => {
  assert.ok(pageSource.includes("type Status = 'idle' | 'spinning' | 'result'"));
  assert.ok(pageSource.includes('Math.random()'));
  assert.ok(pageSource.includes('setTimeout('));
  assert.ok(pageSource.includes('clearTimeout('));
  assert.ok(pageSource.includes('disabled={status !== \'idle\'}'));
  assert.ok(pageSource.includes('status === \'result\''));
  assert.ok(pageSource.includes('再抽一次'));
  assert.ok(pageSource.includes('setRotation(0)'));
  assert.ok(pageSource.includes('抽奖进行中'));
  assert.ok(pageSource.includes('未获得真实奖品'));
});

test('页面具备状态播报、语义结构与键盘可操作标记', () => {
  for (const marker of [
    '<main',
    '<h1',
    '<section',
    'aria-labelledby="nanjing-event-heading"',
    'aria-labelledby="nanjing-store-heading"',
    'role="img"',
    'role="status"',
    'aria-live="polite"',
    'aria-atomic="true"',
    '<button',
    'type="button"',
  ]) {
    assert.ok(pageSource.includes(marker), `缺少可访问性标记: ${marker}`);
  }
  assert.ok(pageSource.includes('南京门店信息（示意）'));
  assert.ok(pageSource.includes('不对应真实网点，不提供真实电话或预约入口。'));
});

test('页面零网络请求、零个人信息、零存储、零第三方素材', () => {
  for (const forbidden of [
    'fetch(',
    'apiUrl(',
    'localStorage',
    'sessionStorage',
    'document.cookie',
    'console.',
    'type="tel"',
    'autoComplete="tel"',
    '手机号',
    '<img',
  ]) {
    assert.ok(!pageSource.includes(forbidden), `活动页不应出现: ${forbidden}`);
  }
  assertNoExternalDomain(pageSource, '活动页');
  assertNoExternalDomain(cssSource, '活动页样式');
});

test('样式覆盖移动优先、响应式、焦点、对比度与减少动态效果', () => {
  for (const marker of [
    'max-width: 960px',
    'padding: clamp(16px, 5vw, 40px)',
    'width: min(88vw, 420px)',
    'aspect-ratio: 1',
    'conic-gradient(',
    ':focus-visible',
    'outline: 3px',
    'outline-offset: 2px',
    'min-height: 44px',
    'overflow-wrap: anywhere',
    '@media (min-width: 640px)',
    'prefers-reduced-motion',
    '#0f172a',
    '#0b62c4',
    '#b00020',
  ]) {
    assert.ok(cssSource.includes(marker), `样式缺少约束: ${marker}`);
  }
});

test('根布局含南京活动入口且使用 BASE_PATH 前缀，页脚版权未移除', () => {
  assert.ok(rootLayoutSource.includes('BASE_PATH'));
  assert.ok(rootLayoutSource.includes('${BASE_PATH}/events/nanjing'));
  assert.ok(rootLayoutSource.includes('>南京活动</a>'));
  assert.ok(rootLayoutSource.includes('DISCLAIMER'));
  assert.ok(!rootLayoutSource.includes('/penguin/'));
  assert.ok(!rootLayoutSource.includes('/demo/'));
});
