import type { App, ViewInstance } from '../main';
import { clear, formatTime, h } from '../dom';
import { Engine, buildPinyinCells, charsOf } from '../engine';
import { FINGER_NAME, HandsView, KeyboardView, fingerOfCode, keyForChar } from '../keyboard';
import { getTask, saveResult } from '../api';
import { chime, clickOk, clickWrong, finishSound } from '../sound';
import type { Segment, Task } from '../types';
import { idiomCard } from './result';

export function renderPractice(app: App, taskId: string): ViewInstance {
  const el = h('div', { class: 'practice' }, h('div', { class: 'empty', text: '加载中…' }));
  let disposed = false;
  let cleanup: (() => void) | null = null;

  getTask(taskId)
    .then((task) => {
      if (disposed) return;
      clear(el);
      const inst = buildPractice(app, task);
      el.appendChild(inst.el);
      cleanup = inst.dispose ?? null;
    })
    .catch((err) => {
      if (disposed) return;
      clear(el);
      el.appendChild(h('div', { class: 'empty', text: `加载失败：${err?.message ?? err}` }));
    });

  return {
    el,
    dispose: () => {
      disposed = true;
      cleanup?.();
    },
  };
}

interface Renderer {
  el: HTMLElement;
  update(): void;
  wrong?(): void;
  caretEl?(): HTMLElement | null;
}

function buildPractice(app: App, task: Task): ViewInstance {
  const engine = new Engine(task.mode, task.segments);
  const kb = new KeyboardView(44);
  const hands = new HandsView();

  let renderer: Renderer | null = null;
  let disposed = false;
  let transitioning = false;
  let composing = false;
  let composingText = '';
  /** 识别模式答错后，临时揭示正确键位 */
  let reveal: { code: string; shift: boolean; finger?: ReturnType<typeof fingerOfCode> } | null = null;

  // ---------- 骨架 ----------
  const statProgress = h('b', { text: '0' });
  const statCpm = h('b', { text: '0' });
  const statAcc = h('b', { text: '100' });
  const statTime = h('b', { text: '0:00' });
  const statErr = h('b', { text: '0' });
  const barFill = h('span', { class: 'p-bar-fill' });

  const stageEl = h('div', { class: 'p-stage' });
  const hintEl = h('div', { class: 'p-hint' });
  const bannerEl = h('div', { class: 'p-banner' });
  const overlayEl = h('div', { class: 'p-overlay' });
  const focusHintEl = h('div', { class: 'p-focus-hint', text: '点击练习区继续输入' });

  const imeInput = h('textarea', {
    class: 'ime-input',
    attrs: {
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      rows: '1',
    },
  }) as HTMLTextAreaElement;

  const meta = app.findTaskMeta(task.id);
  const head = h(
    'div',
    { class: 'p-head' },
    h('button', {
      class: 'btn btn-ghost',
      text: '← 返回',
      on: { click: () => app.navigate({ name: 'home' }) },
    }),
    h(
      'div',
      { class: 'p-title' },
      h('span', { class: 'p-id', text: task.id }),
      h('span', { class: 'p-name', text: task.title }),
      h('span', { class: 'p-desc', text: task.desc }),
    ),
    h(
      'div',
      { class: 'p-actions' },
      h('button', {
        class: 'btn btn-ghost',
        text: '重练',
        on: { click: () => app.navigate({ name: 'practice', taskId: task.id }) },
      }),
      meta ? h('span', { class: 'p-pass', text: `通过线：准确率 ≥ ${task.passAcc}%` }) : null,
    ),
  );

  const statsEl = h(
    'div',
    { class: 'p-stats' },
    stat('进度', statProgress, ''),
    stat('速度', statCpm, '字/分'),
    stat('准确率', statAcc, '%'),
    stat('用时', statTime, ''),
    stat('错误', statErr, '次'),
    h('div', { class: 'p-bar' }, barFill),
  );

  const el = h(
    'div',
    { class: `practice-inner mode-${task.mode}` },
    head,
    statsEl,
    bannerEl,
    h('div', { class: 'p-stage-wrap' }, stageEl, focusHintEl, imeInput),
    hintEl,
    h('div', { class: 'p-kb-area' }, h('div', { class: 'kb-wrap' }, kb.el), h('div', { class: 'hands-wrap' }, hands.el)),
    overlayEl,
  );

  // ---------- 渲染当前段 ----------
  function renderSegment() {
    clear(stageEl);
    reveal = null;
    const seg = engine.segment;
    if (!seg) return;
    renderer = createRenderer(task, seg, engine, app.settings.showPinyin);
    stageEl.appendChild(renderer.el);
    stageEl.appendChild(imeInput);
    stageEl.classList.remove('is-done-flash');
    update();
  }

  function update() {
    if (!renderer) return;
    renderer.update();

    const s = engine.stats();
    statProgress.textContent = `${engine.doneChars()}/${engine.totalChars()}`;
    statCpm.textContent = String(Math.round(s.cpm));
    statAcc.textContent = s.acc.toFixed(1);
    statTime.textContent = formatTime(s.seconds);
    statErr.textContent = String(s.errors);
    const total = engine.totalChars();
    const pct = total > 0 ? Math.min(100, (engine.doneChars() / total) * 100) : 0;
    barFill.style.width = `${pct}%`;

    updateHint();
    positionIme();
  }

  function updateHint() {
    clear(hintEl);
    const showFinger = app.settings.showFinger;

    if (task.mode === 'ime') {
      if (composingText) {
        hintEl.appendChild(h('span', { class: 'hint-label', text: '正在输入' }));
        hintEl.appendChild(h('span', { class: 'hint-composing', text: composingText }));
      } else if (engine.pos > 0 && engine.mismatchCount() > 0) {
        hintEl.appendChild(h('span', { class: 'hint-warn', text: '有错字，按退格键修改' }));
      } else {
        hintEl.appendChild(h('span', { class: 'hint-label', text: '用输入法输入上面的文字' }));
      }
      kb.setTarget(undefined);
      hands.setActive(undefined);
      return;
    }

    if (task.mode === 'recognize') {
      hintEl.appendChild(h('span', { class: 'hint-label', text: '看键帽，按下对应的键' }));
      if (reveal) {
        kb.setTarget({ code: reveal.code, shift: reveal.shift });
        hands.setActive(reveal.finger);
      } else {
        kb.setTarget(undefined);
        hands.setActive(undefined);
      }
      return;
    }

    if (engine.segDone || engine.allDone) {
      kb.setTarget(undefined);
      hands.setActive(undefined);
      return;
    }

    const exp = engine.expected();
    if (!exp) return;
    const ref = keyForChar(exp);
    const shown = exp === ' ' ? '空格' : exp;
    hintEl.appendChild(h('span', { class: 'hint-label', text: '下一个键' }));
    hintEl.appendChild(h('kbd', { class: 'hint-key', text: shown }));
    if (showFinger && ref) {
      const finger = fingerOfCode(ref.code);
      if (finger) {
        hintEl.appendChild(h('span', { class: 'hint-finger', text: FINGER_NAME[finger] }));
        hands.setActive(finger);
      }
      kb.setTarget(ref);
    } else {
      kb.setTarget(ref);
      hands.setActive(undefined);
    }
  }

  function positionIme() {
    if (task.mode !== 'ime' || !renderer?.caretEl) return;
    const caret = renderer.caretEl();
    if (!caret) return;
    imeInput.style.left = `${caret.offsetLeft}px`;
    imeInput.style.top = `${caret.offsetTop + caret.offsetHeight}px`;
  }

  function showBanner(msg: string) {
    bannerEl.textContent = msg;
    bannerEl.classList.add('is-visible');
    window.clearTimeout(showBannerTimer);
    showBannerTimer = window.setTimeout(() => bannerEl.classList.remove('is-visible'), 3200);
  }
  let showBannerTimer: number | undefined;

  // ---------- 输入处理 ----------
  function onKeyDown(e: KeyboardEvent) {
    if (disposed) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // 成语卡片：回车或空格继续
    if (overlayEl.classList.contains('is-visible')) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        continueFromOverlay();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        app.navigate({ name: 'home' });
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      app.navigate({ name: 'home' });
      return;
    }

    if (task.mode === 'ime') {
      if (composing || e.isComposing) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (engine.backspace()) {
          clickOk();
          update();
        }
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        // 不能让回车/制表符落进隐藏输入框：否则会被 input 事件当成上屏字符提交
        e.preventDefault();
      }
      return;
    }

    // 严格模式
    if (e.isComposing || e.keyCode === 229 || e.key === 'Process') {
      showBanner('检测到中文输入法，请按 Shift 切换到英文状态');
      return;
    }
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta' || e.key === 'CapsLock') {
      return;
    }
    e.preventDefault();
    if (transitioning) return;

    const result = engine.inputKey(e.key);
    if (result === 'ok') {
      clickOk();
      reveal = null;
      if (e.code) kb.flash(e.code, true);
    } else if (result === 'wrong') {
      clickWrong();
      if (e.code) kb.flash(e.code, false);
      renderer?.wrong?.();
      if (task.mode === 'recognize') {
        const seg = engine.segment;
        showBanner(`应该是：${seg?.hint ?? seg?.label ?? ''}`);
        const ref = keyForChar(seg?.key ?? '');
        reveal = ref ? { code: ref.code, shift: ref.shift, finger: fingerOfCode(ref.code) } : null;
      }
    }
    update();
    if (engine.segDone) onSegmentDone();
  }

  function onSegmentDone() {
    update();
    chime();
    const seg = engine.segment;
    // 成语段：先展示释义卡片（包括任务最后一个成语），点继续/回车后再收尾
    if (seg?.note) {
      engine.pause();
      showIdiomOverlay(seg.note);
      return;
    }
    if (engine.allDone) {
      finish();
      return;
    }
    transitionNext();
  }

  function transitionNext() {
    transitioning = true;
    stageEl.classList.add('is-done-flash');
    window.setTimeout(() => {
      if (disposed) return;
      transitioning = false;
      engine.advance();
      renderSegment();
      // 分段切换会重建舞台上的隐藏输入框，焦点会丢，必须补回来（否则每打完一句都要再点一次）
      if (task.mode === 'ime') imeInput.focus();
    }, 280);
  }

  function showIdiomOverlay(note: NonNullable<Segment['note']>) {
    clear(overlayEl);
    const card = h(
      'div',
      { class: 'overlay-card' },
      h('div', { class: 'overlay-tag', text: '成语' }),
      idiomCard(note),
      h(
        'div',
        { class: 'overlay-foot' },
        h('button', {
          class: 'btn btn-primary',
          text: '继续（回车）',
          on: { click: () => continueFromOverlay() },
        }),
      ),
    );
    overlayEl.appendChild(card);
    overlayEl.classList.add('is-visible');
  }

  function continueFromOverlay() {
    if (!overlayEl.classList.contains('is-visible')) return;
    overlayEl.classList.remove('is-visible');
    clear(overlayEl);
    if (engine.allDone) {
      finish();
      return;
    }
    engine.advance();
    engine.resume();
    renderSegment();
    if (task.mode === 'ime') imeInput.focus();
  }

  async function finish() {
    stopTimer();
    finishSound();
    const stats = engine.stats();
    const idiomWords = task.segments.map((s) => s.note?.word).filter((w): w is string => !!w);
    try {
      const out = await saveResult({
        taskId: task.id,
        cpm: stats.cpm,
        acc: stats.acc,
        seconds: stats.seconds,
        errors: stats.errors,
        chars: stats.chars,
        idiomWords,
      });
      app.view = out.view;
      app.progress = out.progress;
      app.navigate({ name: 'result', payload: { task, stats, out } });
    } catch (err) {
      console.error(err);
      app.toast(`保存成绩失败：${String(err)}`);
      app.navigate({ name: 'home' });
    }
  }

  // ---------- 输入法 ----------
  // 中文练习的目标只有汉字和全角标点；纯 ASCII 说明输入法停在英文状态
  // （或者是输入法把没选词的拼音原样上屏）。这种输入直接丢弃并提示，不能计成错字。
  const CJK_OR_FULLWIDTH = /[\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;

  function commitFromInput(fallback = '') {
    const v = imeInput.value || fallback;
    if (!v) return;
    imeInput.value = '';
    composingText = '';
    if (!CJK_OR_FULLWIDTH.test(v)) {
      showBanner('当前是英文输入状态，请按 Shift 切换到中文输入法');
      update();
      return;
    }
    const mismatchBefore = engine.mismatchCount();
    const posBefore = engine.pos;
    engine.commit(v);
    // 输入法整段上屏：本次新增错字按错误音，否则正确推进按正确音
    if (engine.mismatchCount() > mismatchBefore) {
      clickWrong();
    } else if (engine.pos > posBefore) {
      clickOk();
    }
    update();
    if (engine.segDone) onSegmentDone();
  }

  function onCompositionStart() {
    composing = true;
  }
  function onCompositionUpdate(e: CompositionEvent) {
    composing = true;
    composingText = e.data ?? '';
    updateHint();
  }
  function onCompositionEnd(e: CompositionEvent) {
    composing = false;
    // 部分输入法在 compositionend 时 textarea 的值还没同步，用 e.data 兜底
    commitFromInput(e.data ?? '');
  }
  function onInput() {
    if (composing) return;
    commitFromInput();
  }

  // ---------- 计时 ----------
  const timer = window.setInterval(() => {
    if (disposed) return;
    const s = engine.stats();
    statTime.textContent = formatTime(s.seconds);
    statCpm.textContent = String(Math.round(s.cpm));
    if (task.mode === 'ime' && document.activeElement !== imeInput) {
      focusHintEl.classList.add('is-visible');
    } else {
      focusHintEl.classList.remove('is-visible');
    }
  }, 250);

  function stopTimer() {
    window.clearInterval(timer);
  }

  // ---------- 事件绑定 ----------
  window.addEventListener('keydown', onKeyDown);
  imeInput.addEventListener('compositionstart', onCompositionStart);
  imeInput.addEventListener('compositionupdate', onCompositionUpdate);
  imeInput.addEventListener('compositionend', onCompositionEnd);
  imeInput.addEventListener('input', onInput);

  const focusIme = () => {
    if (task.mode === 'ime') imeInput.focus();
  };
  el.addEventListener('mousedown', () => window.setTimeout(focusIme, 0));
  window.addEventListener('focus', focusIme);
  // 按钮不抢焦点：否则练习中按空格/回车会误触发按钮
  el.addEventListener('mousedown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) e.preventDefault();
  });

  renderSegment();
  if (task.mode === 'ime') {
    window.setTimeout(() => imeInput.focus(), 60);
  } else {
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  return {
    el,
    dispose: () => {
      disposed = true;
      stopTimer();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('focus', focusIme);
      imeInput.removeEventListener('compositionstart', onCompositionStart);
      imeInput.removeEventListener('compositionupdate', onCompositionUpdate);
      imeInput.removeEventListener('compositionend', onCompositionEnd);
      imeInput.removeEventListener('input', onInput);
      imeInput.blur();
    },
  };
}

function stat(label: string, valueEl: HTMLElement, unit: string): HTMLElement {
  return h(
    'div',
    { class: 'p-stat' },
    h('span', { class: 'ps-label', text: label }),
    h('span', { class: 'ps-value' }, valueEl, unit ? h('i', { text: unit }) : null),
  );
}

// ---------- 各模式的渲染器 ----------

function createRenderer(task: Task, seg: Segment, engine: Engine, showPinyin: boolean): Renderer {
  switch (task.mode) {
    case 'recognize':
      return recognizeRenderer(seg, engine.segIndex, task.segments.length);
    case 'pinyin':
      return pinyinRenderer(seg, engine);
    case 'ime':
      return imeRenderer(seg, engine, showPinyin);
    default:
      return drillRenderer(seg, engine);
  }
}

function drillRenderer(seg: Segment, engine: Engine): Renderer {
  const chars = charsOf(seg.target);
  const spans = chars.map((ch) => {
    const s = h('span', { class: ch === ' ' ? 'ch is-space' : 'ch' });
    s.textContent = ch === ' ' ? '\u00a0' : ch;
    return s;
  });
  const el = h('div', { class: 'drill-text' }, ...spans);

  return {
    el,
    update() {
      spans.forEach((s, i) => {
        s.classList.toggle('is-done', i < engine.pos);
        s.classList.toggle('is-cur', i === engine.pos);
      });
      const cur = spans[engine.pos];
      cur?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    wrong() {
      const cur = spans[engine.pos];
      if (!cur) return;
      cur.classList.remove('is-wrong');
      void cur.offsetWidth;
      cur.classList.add('is-wrong');
    },
    caretEl: () => spans[engine.pos] ?? null,
  };
}

function recognizeRenderer(seg: Segment, index: number, total: number): Renderer {
  const cap = h('div', { class: 'keycap' }, h('span', { text: seg.label ?? seg.text }));
  const el = h(
    'div',
    { class: 'rec-wrap' },
    h('div', { class: 'rec-count', text: `第 ${index + 1} / ${total} 个` }),
    cap,
    h('div', { class: 'rec-tip', text: '大写字母和上排符号需要配合 Shift' }),
  );
  return {
    el,
    update() {},
    wrong() {
      cap.classList.remove('is-wrong');
      void cap.offsetWidth;
      cap.classList.add('is-wrong');
    },
  };
}

function pinyinRenderer(seg: Segment, engine: Engine): Renderer {
  const units = seg.units ?? [];
  const { cells } = buildPinyinCells(units);

  interface UnitBox {
    el: HTMLElement;
    letters: HTMLElement;
    spans: HTMLElement[];
  }
  const boxes: UnitBox[] = units.map((u) => {
    const letters = h('div', { class: 'py-letters' });
    const el = h('div', { class: u.k ? 'py-unit' : 'py-unit is-punct' }, letters, h('div', { class: 'py-char', text: u.c }));
    return { el, letters, spans: [] };
  });

  const spanByTarget = new Map<number, HTMLElement>();
  const cellUnit = new Map<number, number>();
  for (const c of cells) {
    if (c.kind === 'punct') continue;
    const box = boxes[c.unitIndex];
    if (!box) continue;
    const span = h('span', {
      class: c.kind === 'space' ? 'pl is-space' : 'pl',
      text: c.kind === 'space' ? '␣' : c.char,
    });
    box.letters.appendChild(span);
    box.spans.push(span);
    spanByTarget.set(c.targetIndex, span);
    cellUnit.set(c.targetIndex, c.unitIndex);
  }

  const el = h('div', { class: 'py-text' }, ...boxes.map((b) => b.el));

  return {
    el,
    update() {
      for (const [idx, span] of spanByTarget) {
        span.classList.toggle('is-done', idx < engine.pos);
        span.classList.toggle('is-cur', idx === engine.pos);
      }
      const activeUnit = cellUnit.get(engine.pos);
      boxes.forEach((b, i) => b.el.classList.toggle('is-active', i === activeUnit));
      const cur = spanByTarget.get(engine.pos);
      cur?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    wrong() {
      const cur = spanByTarget.get(engine.pos);
      if (!cur) return;
      cur.classList.remove('is-wrong');
      void cur.offsetWidth;
      cur.classList.add('is-wrong');
    },
    caretEl: () => spanByTarget.get(engine.pos) ?? null,
  };
}

function imeRenderer(seg: Segment, engine: Engine, showPinyin: boolean): Renderer {
  const units = seg.units ?? [];
  const cells = units.map((u) => {
    const ch = h('div', { class: 'ime-char', text: u.c });
    const el = h('div', { class: 'ime-unit' }, h('div', { class: 'ime-py', text: showPinyin ? u.p : '' }), ch);
    return { el, ch, target: u.c };
  });

  const el = h('div', { class: 'ime-text' }, ...cells.map((c) => c.el));

  return {
    el,
    update() {
      cells.forEach((c, i) => {
        const typed = engine.typed[i];
        c.ch.textContent = typed ?? c.target;
        const bad = i < engine.pos && engine.mismatchAt(i);
        c.el.classList.toggle('is-done', i < engine.pos && !bad);
        c.el.classList.toggle('is-bad', bad);
        c.el.classList.toggle('is-cur', i === engine.pos);
      });
      const cur = cells[engine.pos];
      cur?.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
    caretEl: () => cells[engine.pos]?.el ?? null,
  };
}
