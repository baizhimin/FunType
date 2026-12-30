// 端到端回归测试：用浏览器 + mock 数据跑一遍全部页面与四种练习模式。
// 运行前：
//   1) 重新导出 mock 数据：go run . -dump frontend/mock-data.json
//   2) 前端开发服务器：cd frontend && npx vite --port 9245 --strictPort --host 127.0.0.1
//   3) 安装依赖并执行：cd tests && npm install && node e2e.mjs
// 可用 EDGE_PATH 指定 Edge/Chrome，APP_URL 指定被测地址。
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const HERE = import.meta.dirname;
const ROOT = path.resolve(HERE, '..');
const MOCK = JSON.parse(fs.readFileSync(path.join(ROOT, 'frontend/mock-data.json'), 'utf8'));
const BASE = process.env.APP_URL || 'http://127.0.0.1:9245/';
const SHOTS = path.join(HERE, 'shots');
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0;
const failures = [];
function ok(cond, msg) {
  if (cond) {
    pass++;
  } else {
    failures.push(msg);
    console.log('  ✗ ' + msg);
  }
}
function eq(actual, expected, msg) {
  ok(actual === expected, `${msg}（期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}）`);
}
function section(title) {
  console.log('\n## ' + title);
}

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
});
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
// 记录每次音效振荡器的频率，用于验证“打对 / 打错”提示音确实触发
await context.addInitScript(() => {
  window.__audioFreqs = [];
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const origCreate = AC.prototype.createOscillator;
  AC.prototype.createOscillator = function (...args) {
    const osc = origCreate.apply(this, args);
    const origStart = osc.start.bind(osc);
    osc.start = (...a) => {
      window.__audioFreqs.push(Math.round(osc.frequency.value));
      return origStart(...a);
    };
    return osc;
  };
});
const page = await context.newPage();
const consoleErrors = [];
const badResponses = [];
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
page.on('response', (r) => {
  if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`);
});
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push('console.error: ' + m.text());
});

// ---------- 小工具 ----------
async function gotoHome() {
  await page.locator('.nav-item', { hasText: '关卡' }).click();
  await page.waitForSelector('.home');
}
function taskChip(id) {
  return page
    .locator('.task-chip')
    .filter({ has: page.locator('.tc-id', { hasText: new RegExp('^' + id + '$') }) });
}
async function clickTask(id) {
  await taskChip(id).click();
  await page.waitForSelector('.practice-inner');
}
async function statText(i) {
  return (await page.locator('.p-stats .p-stat').nth(i).locator('b').innerText()).trim();
}
async function progress() {
  return statText(0);
}
async function errCount() {
  return parseInt(await statText(4), 10);
}
async function waitProgress(exp) {
  await page.waitForFunction(
    (exp) => document.querySelector('.p-stats .p-stat b')?.textContent?.trim() === exp,
    exp,
    { timeout: 5000 }
  );
}
// 合成 keydown：直接派发到 window，与真实按键经过同一个 onKeyDown 处理器。
// 按真实节奏逐键派发（约 18ms 一键），否则耗时趋近 0，CPM 会被引擎的秒级下限判为 0。
async function keyDispatch(keys, gap = 18) {
  for (const k of keys) {
    await page.evaluate((k) => {
      const SPECIAL = { ' ': 'Space', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab' };
      const codeOf = (k) => {
        if (/^[a-zA-Z]$/.test(k)) return 'Key' + k.toUpperCase();
        if (/^[0-9]$/.test(k)) return 'Digit' + k;
        return SPECIAL[k] || '';
      };
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: k,
          code: codeOf(k),
          bubbles: true,
          cancelable: true,
          shiftKey: /^[A-Z]$/.test(k),
        })
      );
    }, k);
    if (gap) await page.waitForTimeout(gap);
  }
}
// 模拟输入法：compositionstart → compositionupdate → compositionend → input
async function imeCommit(text, opts = {}) {
  await page.evaluate(
    ({ text, viaData }) => {
      const ta = document.querySelector('.ime-input');
      ta.focus();
      ta.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }));
      ta.value = viaData ? '' : text;
      ta.dispatchEvent(new CompositionEvent('compositionupdate', { bubbles: true, data: text }));
      ta.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: text }));
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    },
    { text, viaData: !!opts.viaData }
  );
}
// 模拟英文状态直接敲进隐藏输入框（未走输入法）
async function imeRaw(text) {
  await page.evaluate((text) => {
    const ta = document.querySelector('.ime-input');
    ta.focus();
    ta.value = text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
}
function pinyinTarget(seg) {
  return (seg.units || [])
    .filter((u) => u.k)
    .map((u) => u.k)
    .join(' ');
}

// =====================================================================
section('1. 首页：关卡地图与初始锁定状态');
await page.goto(BASE);
await page.waitForSelector('.home .stage-card');
eq(await page.locator('.stage-card').count(), 10, '首页显示 10 个关卡');
eq(await page.locator('.stage-card.is-locked').count(), 9, '初始 9 个关卡上锁');
eq(await page.locator('.task-chip').count(), 58, '任务总数为 58');
eq(await page.locator('.task-chip.is-locked').count(), 57, '初始只有 1-1 解锁');
{
  const cls = (await taskChip('2-1').getAttribute('class')) || '';
  ok(cls.includes('is-locked'), '锁住的第 2 关里，第一个任务 2-1 也必须是锁定态');
  await taskChip('2-1').click();
  await page.waitForSelector('.toast.is-visible');
  ok((await page.locator('.toast').innerText()).includes('先完成上一个任务'), '点击锁定的 2-1 只给提示，不进入练习');
  eq(await page.locator('.home').count(), 1, '仍停留在首页');
}
{
  const hero = await page.locator('.hero-stats .sb-value').allInnerTexts();
  eq(hero[0].trim(), '0/58', '首页已完成任务 0/58');
  eq(hero[1].trim(), '0/174', '首页星数 0/174');
}
await page.screenshot({ path: SHOTS + '/01-home.png' });

// =====================================================================
section('2. 指法教学页');
await page.locator('.stage-card').first().locator('button', { hasText: '指法教学' }).click();
await page.waitForSelector('.lesson');
ok((await page.locator('.page-title').innerText()).includes('第一课'), '教学页显示第一课');
eq(await page.locator('.lesson .lesson-keys .kb-key').count(), 61, '教学页键位图有 61 个键');
ok((await page.locator('.lesson-section').count()) >= 3, '教学包含多个章节');
await page.keyboard.press('j');
await page.waitForFunction(() => document.querySelector('.tester-out')?.textContent?.includes('右'));
ok((await page.locator('.tester-out').innerText()).includes('右手食指'), '按键试试：J → 右手食指');
await page.keyboard.press('a');
await page.waitForFunction(() => document.querySelector('.tester-out')?.textContent?.includes('左手小指'));
ok(true, '按键试试：A → 左手小指');
await page.screenshot({ path: SHOTS + '/02-lesson.png' });
await page.locator('.page-foot button', { hasText: '开始练习' }).click();
await page.waitForSelector('.practice-inner');

// =====================================================================
section('3. 严格指法模式：1-1 食指与中指（含错误反馈、结算、解锁）');
{
  const task = MOCK.tasks['1-1'];
  const target = task.segments[0].target;
  eq((await page.locator('.p-title .p-id').innerText()).trim(), '1-1', '进入 1-1');
  eq(await page.locator('.drill-text .ch').count(), [...target].length, '练习文本字符数与目标一致');
  ok((await page.locator('.p-hint').innerText()).includes('下一个键'), '提示下一个键');
  ok((await page.locator('.kb-key.is-target').count()) >= 1, '键盘高亮目标键');

  const audioFreqs = () => page.evaluate(() => (window.__audioFreqs || []).slice());

  // 错按一次
  const wrong = target[0] === 'x' ? 'z' : 'x';
  const freqBeforeWrong = (await audioFreqs()).length;
  await keyDispatch([wrong]);
  const wrongNew = (await audioFreqs()).slice(freqBeforeWrong);
  ok(wrongNew.includes(233) && wrongNew.includes(174), '按错键触发错误提示音（低频下行 233/174Hz）: ' + wrongNew.join(','));
  eq(await errCount(), 1, '按错键错误数 +1');
  ok((await page.locator('.drill-text .ch.is-wrong').count()) >= 1, '按错键时当前字符标红');
  ok((await statText(2)) !== '100.0', '按错后准确率低于 100%');

  // 用真实键盘输入前两个字符，验证真实事件链
  const freqBeforeOk = (await audioFreqs()).length;
  await page.keyboard.press(target[0]);
  const okNew = (await audioFreqs()).slice(freqBeforeOk);
  ok(okNew.includes(1568), '打对按键触发正确提示音（高频 1568Hz）: ' + okNew.join(','));
  await waitProgress(`1/${[...target].length}`);
  await page.keyboard.press(target[1]);
  await waitProgress(`2/${[...target].length}`);
  ok(true, '真实键盘输入正确字符，进度按预期推进');

  // 剩余字符用合成事件一次打完
  await keyDispatch([...target].slice(2));
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head h1').innerText(), '任务完成', '结算页标题：任务完成');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '1-1 拿到 3 星');
  eq(await page.locator('.badge').count(), 1, '首次通过显示新纪录');
  eq(await page.locator('.criteria li.is-met').count(), 3, '三条星级标准全部达成');
  ok((await page.locator('.unlock-card').innerText()).includes('1-2'), '结算页显示解锁 1-2');
  ok((await page.locator('.page-foot').innerText()).includes('下一个：1-2'), '结算页提供下一个任务按钮');
  await page.screenshot({ path: SHOTS + '/03-result.png' });

  await page.locator('.page-foot button', { hasText: '下一个：1-2' }).click();
  await page.waitForSelector('.practice-inner');
  eq((await page.locator('.p-title .p-id').innerText()).trim(), '1-2', '点击下一个进入 1-2');
  await page.locator('.p-head button', { hasText: '返回' }).click();
  await page.waitForSelector('.home');
  eq(await page.locator('.task-chip.is-locked').count(), 56, '完成 1-1 后剩余 56 个任务锁定');
  ok((await page.locator('.stage-card').first().innerText()).includes('★ 3/12'), '第 1 关星数 3/12');
  ok((await taskChip('1-1').getAttribute('class')).includes('is-done'), '1-1 标记为已完成');
}

// =====================================================================
section('4. 设置：开启自由练习');
await page.locator('.nav-item', { hasText: '设置' }).click();
await page.waitForSelector('.settings');
{
  let row = page.locator('.toggle-row', { hasText: '自由练习' });
  await row.locator('input[type=checkbox]').check();
  await page.waitForTimeout(500);
  row = page.locator('.toggle-row', { hasText: '自由练习' });
  ok(await row.locator('input[type=checkbox]').isChecked(), '开启后自由练习保持选中');
  await gotoHome();
  eq(await page.locator('.stage-card.is-locked').count(), 0, '自由练习下所有关卡解锁');
  eq(await page.locator('.task-chip.is-locked').count(), 0, '自由练习下所有任务解锁');
}

// =====================================================================
section('5. 键盘识别模式：4-1 字母与大小写（Shift 高亮回归）');
{
  await clickTask('4-1');
  await page.waitForSelector('.practice-inner.mode-recognize');
  eq(await page.locator('.rec-count').innerText(), '第 1 / 24 个', '识别模式第 1 题');
  eq(await progress(), '0/24', '识别模式进度按题数计（24 题）');
  const segs = MOCK.tasks['4-1'].segments;
  let revealTested = false;
  let wrongOnUpper = '';
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (/^[A-Z]$/.test(seg.key) && !revealTested) {
      // 先答错，验证揭示正确键位 + Shift
      await keyDispatch(['!']);
      await page.waitForSelector('.p-banner.is-visible');
      ok((await page.locator('.p-banner').innerText()).includes('应该是：Shift + ' + seg.key.toLowerCase()), '大写字母答错提示 Shift + 字母');
      const targets = await page.locator('.kb-key.is-target').evaluateAll((els) => els.map((e) => e.dataset.code));
      ok(targets.includes('Key' + seg.key), '答错后高亮正确字母键');
      ok(targets.includes('ShiftLeft') || targets.includes('ShiftRight'), '大写字母答错后同时高亮 Shift（回归）');
      eq(await page.locator('.rec-wrap .keycap.is-wrong').count(), 1, '答错时键帽变红');
      eq(await errCount(), 1, '识别模式答错计 1 次错误');
      wrongOnUpper = seg.key;
      revealTested = true;
    }
    await keyDispatch([seg.key]);
    if (i < segs.length - 1) {
      await page.waitForFunction(
        (n) => document.querySelector('.rec-count')?.textContent?.includes(`第 ${n} / 24 个`),
        i + 2,
        { timeout: 3000 }
      );
    }
  }
  ok(revealTested, '4-1 含大写字母题，用于验证 Shift 高亮');
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head .star.is-on').count(), 2, `4-1 只错 1 次（${wrongOnUpper}）→ 准确率 96% 得 2 星`);
  await page.screenshot({ path: SHOTS + '/04-recognize-result.png' });
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');
}

// =====================================================================
section('6. 键盘识别模式：4-4 综合（特殊键 Enter / Tab / Backspace / 空格）');
{
  await clickTask('4-4');
  await page.waitForSelector('.practice-inner.mode-recognize');
  const segs = MOCK.tasks['4-4'].segments;
  eq(await progress(), '0/28', '4-4 共 28 题（含多字符键名，按题数计）');
  let checkedSpecial = false;
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    await keyDispatch([seg.key]);
    if (['Enter', 'Tab', 'Backspace', ' '].includes(seg.key)) {
      eq(await progress(), `${i + 1}/28`, `特殊键 ${seg.label} 只计 1 题（不按键名长度）`);
      checkedSpecial = true;
    }
    if (i < segs.length - 1) {
      await page.waitForFunction(
        (n) => document.querySelector('.rec-count')?.textContent?.includes(`第 ${n} / 28 个`),
        i + 2,
        { timeout: 3000 }
      );
    }
  }
  ok(checkedSpecial, '4-4 覆盖了特殊键');
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '4-4 全对 3 星');
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');
}

// =====================================================================
section('7. 拼音模式：6-5 拼音语句（含标点自动跳过、错键反馈）');
{
  await clickTask('6-5');
  await page.waitForSelector('.practice-inner.mode-pinyin');
  const task = MOCK.tasks['6-5'];
  const total = task.charCount;
  eq(await progress(), `0/${total}`, `6-5 总字符 ${total}`);
  const seg0 = task.segments[0];
  eq(seg0.target, pinyinTarget(seg0), '段落 target 与拼音规则一致');
  eq(await page.locator('.pl').count(), [...seg0.target].length, '拼音格子数与目标串长度一致');
  ok((await page.locator('.py-unit.is-punct').count()) >= 1, '标点单独成块、不需要输入');

  let cum = 0;
  for (let i = 0; i < task.segments.length; i++) {
    const seg = task.segments[i];
    const target = seg.target;
    if (i === 0) {
      const wrong = target[0] === 'q' ? 'w' : 'q';
      await keyDispatch([wrong]);
      await page.waitForSelector('.pl.is-wrong');
      eq(await errCount(), 1, '拼音模式按错计 1 次错误');
      ok(true, '拼音模式按错后当前字母标红');
    }
    await keyDispatch([...target]);
    cum += [...target].length;
    if (i < task.segments.length - 1) {
      eq(await progress(), `${cum}/${total}`, `第 ${i + 1} 段完成，进度 ${cum}/${total}`);
      await page.waitForTimeout(420);
    } else {
      // 最后一段打完会直接进入结算，此时累计字符应等于总字符
      eq(cum, total, `全部段落字符累计 ${cum} 等于总字符 ${total}`);
    }
  }
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '6-5 只错 1 次仍得 3 星');
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');
}

// =====================================================================
section('8. 拼音文章：7-1《悯农》与 7-5《春天》（按句分段）');
{
  await clickTask('7-1');
  await page.waitForSelector('.practice-inner.mode-pinyin');
  ok((await page.locator('.p-title .p-name').innerText()).includes('《悯农》'), '7-1 是《悯农》');
  ok((await page.locator('.p-title .p-desc').innerText()).includes('2 句 · 73 字符'), '7-1 说明：2 句 · 73 字符');
  eq(await progress(), '0/73', '7-1 总字符 73');
  const t71 = MOCK.tasks['7-1'];
  eq(t71.segments.length, 2, '《悯农》按句分为 2 段');
  for (let i = 0; i < t71.segments.length; i++) {
    await keyDispatch([...t71.segments[i].target]);
    if (i < t71.segments.length - 1) await page.waitForTimeout(420);
  }
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '7-1 全对 3 星');
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');

  // 第 7 关应有 8 个任务，任务体量递增
  const s7 = MOCK.view.stages[6];
  eq(s7.tasks.length, 8, '第 7 关 8 个任务（一篇任务一篇文章）');
  ok(s7.tasks.every((t, i) => i === 0 || t.charCount >= s7.tasks[i - 1].charCount), '第 7 关任务字符量递增');

  await clickTask('7-5');
  await page.waitForSelector('.practice-inner.mode-pinyin');
  ok((await page.locator('.p-title .p-name').innerText()).includes('《春天》'), '7-5 是《春天》');
  eq(await progress(), '0/331', '7-5 总字符 331（原文 95 个汉字）');
  const t75 = MOCK.tasks['7-5'];
  for (let i = 0; i < t75.segments.length; i++) {
    await keyDispatch([...t75.segments[i].target]);
    if (i < t75.segments.length - 1) await page.waitForTimeout(420);
  }
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '7-5 全对 3 星');
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');
}

// =====================================================================
section('9. 中文输入：8-1 简单语句（输入法上屏、焦点保持、英文状态、错误修改）');
{
  await clickTask('8-1');
  await page.waitForSelector('.practice-inner.mode-ime');
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => !!document.activeElement?.classList.contains('ime-input')), 'IME 模式初始自动聚焦隐藏输入框');
  const task = MOCK.tasks['8-1'];
  const segs = task.segments;
  eq(await page.locator('.ime-char').count(), [...segs[0].target].length, '第一句显示的字符数正确');
  eq(await progress(), `0/${task.charCount}`, `8-1 总字符 ${task.charCount}`);

  // 英文状态直接输入：不应计入错字和进度
  await imeRaw('nihao');
  await page.waitForSelector('.p-banner.is-visible');
  ok((await page.locator('.p-banner').innerText()).includes('英文输入状态'), '英文状态输入给出提示');
  eq(await errCount(), 0, '英文状态的字母不计为错字');
  eq(await progress(), `0/${task.charCount}`, '英文状态的字母不计入进度');

  // 回车不应把换行提交成字符
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  eq(await errCount(), 0, 'IME 模式按回车不会提交出错误字符');
  eq(await page.locator('.ime-input').inputValue(), '', '回车后隐藏输入框没有残留内容');
  eq(await progress(), `0/${task.charCount}`, '回车不改变进度');

  // 第一句：标准 composition 流程
  const freqBeforeImeOk = await page.evaluate(() => (window.__audioFreqs || []).length);
  await imeCommit('你好');
  const imeOkNew = (await page.evaluate(() => (window.__audioFreqs || []).slice())).slice(freqBeforeImeOk);
  ok(imeOkNew.includes(1568), '输入法整段打对触发正确提示音（1568Hz）: ' + imeOkNew.join(','));
  await waitProgress(`2/${task.charCount}`);
  await page.waitForTimeout(420);
  ok(await page.evaluate(() => !!document.activeElement?.classList.contains('ime-input')), '切换下一句后焦点自动回到输入框（回归）');
  eq(await page.locator('.p-focus-hint.is-visible').count(), 0, '切换后不显示“点击练习区”提示');

  // 第二句：compositionend 时 textarea.value 尚未同步，用 e.data 兜底
  await imeCommit('谢谢', { viaData: true });
  await waitProgress(`4/${task.charCount}`);
  await page.waitForTimeout(420);

  // 第三句：提交错字 → 标红 → 退格改正
  const third = segs[2].target; // 再见
  const freqBeforeImeBad = (await page.evaluate(() => (window.__audioFreqs || []).length));
  await imeCommit(third[0] + '错');
  const imeBadNew = (await page.evaluate(() => (window.__audioFreqs || []).slice())).slice(freqBeforeImeBad);
  ok(imeBadNew.includes(233) && imeBadNew.includes(174), '输入法提交错字触发错误提示音（233/174Hz）: ' + imeBadNew.join(','));
  eq(await page.locator('.ime-unit.is-bad').count(), 1, '提交错字后标红');
  ok((await page.locator('.p-hint').innerText()).includes('退格'), '提示按退格修改');
  eq(await errCount(), 1, '错字计入 1 次错误');
  const freqBeforeBackspace = (await page.evaluate(() => (window.__audioFreqs || []).length));
  await page.keyboard.press('Backspace');
  const bsNew = (await page.evaluate(() => (window.__audioFreqs || []).slice())).slice(freqBeforeBackspace);
  ok(bsNew.includes(1568), '退格改正触发正确提示音（1568Hz）: ' + bsNew.join(','));
  await page.waitForTimeout(50);
  eq(await page.locator('.ime-unit.is-bad').count(), 0, '退格后错误标记消失');
  await imeCommit(third[1]);
  await waitProgress(`6/${task.charCount}`);
  await page.waitForTimeout(420);

  // 剩余句子按目标整句上屏
  for (let i = 3; i < segs.length; i++) {
    await imeCommit(segs[i].target);
    if (i < segs.length - 1) {
      await page.waitForTimeout(420);
    }
  }
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '8-1 错 1 字（48/49=97.96%，准确率按展示值 98.0% 计）→ 3 星');
  eq(await page.locator('.result .idiom-card').count(), 0, '非成语任务结算页没有成语卡片');
  await page.screenshot({ path: SHOTS + '/05-ime-result.png' });
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');
}

// =====================================================================
section('10. 成语专项：9-1（每打完成语弹出释义卡片，最后一个也弹）');
{
  await clickTask('9-1');
  await page.waitForSelector('.practice-inner.mode-ime');
  const segs = MOCK.tasks['9-1'].segments;
  for (let i = 0; i < segs.length; i++) {
    const word = segs[i].target;
    await imeCommit(word);
    await page.waitForSelector('.p-overlay.is-visible', { timeout: 3000 });
    const cardText = await page.locator('.p-overlay .idiom-card').innerText();
    ok(cardText.includes(word), `第 ${i + 1} 个成语卡片显示「${word}」`);
    if (i === 0) {
      ok(/释义/.test(cardText) && /出处/.test(cardText) && /例句/.test(cardText), '成语卡片含拼音、释义、出处、例句');
      ok(/[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/.test(cardText), '成语卡片显示带声调拼音');
      await page.screenshot({ path: SHOTS + '/04-idiom-card.png' });
    }
    await page.keyboard.press('Enter');
    if (i < segs.length - 1) {
      await page.waitForFunction(() => !document.querySelector('.p-overlay.is-visible'), null, { timeout: 2000 });
      await page.waitForTimeout(100);
      ok(await page.evaluate(() => !!document.activeElement?.classList.contains('ime-input')), `回车继续后第 ${i + 2} 个成语输入框获得焦点`);
    }
  }
  await page.waitForSelector('.result');
  eq(await page.locator('.result .idiom-card').count(), 8, '结算页汇总展示本关 8 个成语卡片');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '9-1 全对 3 星');
  await page.screenshot({ path: SHOTS + '/06-result-idioms.png' });
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');
}

// =====================================================================
section('11. 统计页');
{
  await page.locator('.nav-item', { hasText: '统计' }).click();
  await page.waitForSelector('.stats');
  const boxes = await page.locator('.stat-row .stat-box').allInnerTexts();
  ok(boxes.some((t) => t.includes('已练成语') && t.includes('8 个')), '统计页已练成语 8 个');
  ok(boxes.some((t) => t.includes('累计字符')), '统计页包含累计字符');
  const rows = await page.locator('.history-table tbody tr').count();
  ok(rows >= 6, `最近练习有 ${rows} 条记录`);
  eq(await page.locator('.idiom-chip').count(), 8, '已练成语列表 8 个');
  eq(await page.locator('.stage-bar').count(), 10, '关卡进度列出 10 关');
  await page.screenshot({ path: SHOTS + '/07-stats.png' });
}

// =====================================================================
section('12. 中文短文：10-1《静夜思》（按句分段）');
{
  await gotoHome();
  await clickTask('10-1');
  await page.waitForSelector('.practice-inner.mode-ime');
  ok((await page.locator('.p-title .p-name').innerText()).includes('《静夜思》'), '10-1 是《静夜思》');
  const task = MOCK.tasks['10-1'];
  eq(task.segments.length, 2, '《静夜思》按句分为 2 段');
  eq(await progress(), '0/24', '10-1 总字符 24');
  for (let i = 0; i < task.segments.length; i++) {
    await imeCommit(task.segments[i].target);
    if (i < task.segments.length - 1) await page.waitForTimeout(700);
  }
  await page.waitForSelector('.result');
  eq(await page.locator('.result-head .star.is-on').count(), 3, '10-1 全对 3 星');
  await page.locator('.page-foot button', { hasText: '返回关卡' }).click();
  await page.waitForSelector('.home');

  // 第 10 关任务顺序应从短到长
  const s10 = MOCK.view.stages[9];
  ok(s10.tasks.every((t, i) => i === 0 || t.charCount >= s10.tasks[i - 1].charCount), '第 10 关任务按篇幅从短到长排列');
}

// =====================================================================
section('13. 关闭自由练习：解锁状态按进度重新计算');
{
  await page.locator('.nav-item', { hasText: '设置' }).click();
  await page.waitForSelector('.settings');
  const row = page.locator('.toggle-row', { hasText: '自由练习' });
  await row.locator('input[type=checkbox]').uncheck();
  await page.waitForTimeout(500);
  await gotoHome();
  ok((await page.locator('.task-chip.is-locked').count()) > 0, '关闭自由练习后，未完成任务重新上锁');
  ok(!((await taskChip('1-2').getAttribute('class')) || '').includes('is-locked'), '1-1 已通过，1-2 保持解锁');
  ok(((await page.locator('.stage-card').nth(1).getAttribute('class')) || '').includes('is-locked'), '第 1 关尚未全部通过，第 2 关仍锁着');
  ok((await page.locator('.stage-card').nth(1).locator('.task-chip').first().getAttribute('class')).includes('is-locked'), '锁住的第 2 关里 2-1 也是锁定态');
}

// =====================================================================
section('14. 清空进度（二次确认，保留设置）');
{
  await page.locator('.nav-item', { hasText: '设置' }).click();
  await page.waitForSelector('.settings');
  const resetBtn = page.locator('.settings .btn-danger');
  await resetBtn.click();
  ok((await resetBtn.innerText()).includes('再点一次确认清空'), '清空进度需要二次确认');
  await resetBtn.click();
  await page.waitForTimeout(500);
  await gotoHome();
  const hero = await page.locator('.hero-stats .sb-value').allInnerTexts();
  eq(hero[0].trim(), '0/58', '清空后已完成任务回到 0/58');
  eq(hero[1].trim(), '0/174', '清空后星数回到 0/174');
  eq(await page.locator('.task-chip.is-locked').count(), 57, '清空后只有 1-1 解锁');
  eq(await page.locator('.task-chip.is-done').count(), 0, '清空后没有已完成任务');
  await page.locator('.nav-item', { hasText: '设置' }).click();
  await page.waitForSelector('.settings');
  const soundRow = page.locator('.toggle-row', { hasText: '按键音效' });
  ok(await soundRow.locator('input[type=checkbox]').isChecked(), '清空进度后设置项保持原值');
}

// =====================================================================
section('15. 指法图与中途退出');
{
  await page.locator('.nav-item', { hasText: '指法图' }).click();
  await page.waitForSelector('.guide');
  eq(await page.locator('.guide .zone-row').count(), 9, '指法图列出 9 根手指的分工');
  eq(await page.locator('.guide .kb-wrap').first().locator('.kb-key').count(), 61, '指法图键盘完整');
  await page.keyboard.press('k');
  await page.waitForFunction(() => document.querySelector('.tester-out')?.textContent?.includes('右手中指'));
  ok(true, '指法图按键试试：K → 右手中指');
  await page.screenshot({ path: SHOTS + '/08-guide.png' });

  await gotoHome();
  await clickTask('1-1');
  await page.waitForSelector('.practice-inner');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.home');
  ok(true, 'Esc 中途退出练习回到首页');
  await page.locator('.nav-item', { hasText: '统计' }).click();
  await page.waitForSelector('.stats');
  await page.locator('.nav-item', { hasText: '设置' }).click();
  await page.waitForSelector('.settings');
}

// =====================================================================
section('16. 成语词典（全量收录、搜索、常用筛选、展开释义）');
{
  await page.locator('.nav-item', { hasText: '成语词典' }).click();
  await page.waitForSelector('.idioms');
  const waitCount = (text) =>
    page.waitForFunction(
      (t) => document.querySelector('.idiom-count')?.textContent?.trim() === t,
      text,
      { timeout: 5000 }
    );

  await page.waitForSelector('.idiom-item');
  eq(await page.locator('.idiom-item').count(), 48, '成语词典首屏加载 48 条');
  await waitCount('全部成语 29502 条');
  ok(true, '全部成语计数显示 29502 条');
  const summaryText = await page.locator('.idioms .page-summary').innerText();
  ok(summaryText.includes('29502') && summaryText.includes('882'), '页头说明写明全量 29502 条、常用 882 条');

  const search = page.locator('.idiom-search');

  // 汉字精确检索生僻成语（只在全量里）
  await search.fill('阿鼻地狱');
  await waitCount('全部里找到 1 条');
  eq(await page.locator('.idiom-item').count(), 1, '搜索“阿鼻地狱”命中 1 条');
  eq(await page.locator('.idiom-item .ii-word').innerText(), '阿鼻地狱', '命中词条正确');
  eq(await page.locator('.idiom-item .ii-tag').count(), 0, '生僻成语不带“常用”标签');
  await page.locator('.idiom-item').first().click();
  ok(await page.locator('.idiom-item').first().evaluate((el) => el.classList.contains('is-open')), '点击词条展开出处与例句');
  ok((await page.locator('.idiom-item .ii-more').innerText()).includes('出处'), '展开后显示出处');
  await page.locator('.idiom-item').first().click();
  ok(!(await page.locator('.idiom-item').first().evaluate((el) => el.classList.contains('is-open'))), '再次点击收起');

  // 拼音全拼 / 首字母检索（等待首条词条真正刷新，避免旧结果计数恰好相同造成误判）
  const waitFirst = (word) =>
    page.waitForFunction(
      (w) => document.querySelector('.idiom-item .ii-word')?.textContent === w,
      word,
      { timeout: 5000 }
    );
  await search.fill('yimingjingren');
  await waitFirst('一鸣惊人');
  eq(await page.locator('.idiom-item .ii-word').innerText(), '一鸣惊人', '无声调全拼检索命中“一鸣惊人”');
  await search.fill('ymjr');
  await page.waitForTimeout(450); // 等过防抖 + 异步检索，确认列表被这次查询刷新后仍是 1 条“一鸣惊人”
  await waitCount('全部里找到 1 条');
  eq(await page.locator('.idiom-item .ii-word').innerText(), '一鸣惊人', '首字母检索命中“一鸣惊人”');

  // 常用筛选
  await search.fill('');
  await waitCount('全部成语 29502 条');
  await page.locator('.idiom-tab', { hasText: '常用' }).click();
  await waitCount('常用成语 882 条');
  eq(await page.locator('.idiom-item').count(), 48, '常用模式首屏 48 条');
  eq(await page.locator('.idiom-item .ii-tag').count(), 48, '常用模式下每条都带“常用”标签');

  await search.fill('阿鼻地狱');
  await page.waitForSelector('.idiom-empty');
  ok((await page.locator('.idiom-empty').innerText()).includes('常用成语里没有找到'), '常用模式搜生僻成语给出切换提示');
  eq(await page.locator('.idiom-item').count(), 0, '常用模式搜不到生僻成语');

  await search.fill('一心一意');
  await page.waitForSelector('.idiom-item');
  ok((await page.locator('.idiom-item .ii-word').first().innerText()) === '一心一意', '常用模式检索“一心一意”命中');
  ok(await page.locator('.idiom-item .ii-tag').first().isVisible(), '命中的常用成语带标签');

  // 加载更多（切回全部）
  await page.locator('.idiom-tab', { hasText: '全部' }).click();
  await search.fill('');
  await waitCount('全部成语 29502 条');
  await page.locator('.idiom-more .btn').click();
  await page.waitForFunction(() => document.querySelectorAll('.idiom-item').length === 96, null, { timeout: 5000 });
  eq(await page.locator('.idiom-item').count(), 96, '“加载更多”追加到 96 条');
  await page.screenshot({ path: SHOTS + '/09-idioms.png' });
}

// =====================================================================
section('17. 控制台错误检查');
// Vite 开发服务器下 @wailsio/runtime 插件会注入 /wails/runtime 请求，纯浏览器 mock 环境没有该端点，
// 这是开发服务器特有的 404，不属于应用错误；其余任何 pageerror / console.error 都算失败。
{
  const onlyWailsNoise =
    badResponses.length > 0 && badResponses.every((r) => r.includes('/wails/runtime'));
  const real = consoleErrors.filter(
    (e) => !(onlyWailsNoise && e.includes('Failed to load resource') && e.includes('404'))
  );
  ok(real.length === 0, '全程无业务 pageerror / console.error: ' + real.join(' | '));
}

console.log('\n================ 结果 ================');
console.log(`通过 ${pass} 项，失败 ${failures.length} 项`);
if (failures.length) {
  console.log('失败列表：');
  for (const f of failures) console.log(' - ' + f);
}
await browser.close();
process.exit(failures.length ? 1 : 0);
