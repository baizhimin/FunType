import type { App, ViewInstance } from '../main';
import { h } from '../dom';
import { HandsView, KeyboardView } from '../keyboard';
import { KeyTester } from '../tester';

export function renderLesson(app: App, stageId: string): ViewInstance {
  const st = app.view.stages.find((s) => s.id === stageId);
  if (!st) {
    return { el: h('div', { class: 'empty', text: '关卡不存在' }) };
  }
  const lesson = st.lesson;
  const el = h('div', { class: 'lesson' });

  el.appendChild(
    h(
      'div',
      { class: 'page-head' },
      h('button', {
        class: 'btn btn-ghost',
        text: '← 返回关卡',
        on: { click: () => app.navigate({ name: 'home' }) },
      }),
      h('div', { class: 'page-tag', text: `第 ${st.index} 关 · ${st.title}` }),
    ),
  );

  el.appendChild(h('h1', { class: 'page-title', text: lesson.title }));
  el.appendChild(h('p', { class: 'page-summary', text: lesson.summary }));

  for (const sec of lesson.sections) {
    const block = h('section', { class: 'card lesson-section' }, h('h2', { text: sec.heading }));
    for (const p of sec.body) block.appendChild(h('p', { text: p }));
    if (sec.tips?.length) {
      const tips = h('ul', { class: 'tips' });
      for (const t of sec.tips) tips.appendChild(h('li', { text: t }));
      block.appendChild(tips);
    }
    el.appendChild(block);
  }

  // 键盘与手型
  const kb = new KeyboardView(44);
  if (lesson.keys?.length) kb.setKeys(lesson.keys);
  const hands = new HandsView();
  const keyCard = h(
    'section',
    { class: 'card lesson-keys' },
    h('h2', { text: '键位与手指' }),
    lesson.fingerTip ? h('p', { class: 'finger-tip', text: lesson.fingerTip }) : null,
    h('div', { class: 'kb-wrap' }, kb.el),
    h('div', { class: 'hands-wrap' }, hands.el),
    h('p', { class: 'muted', text: '颜色相同的键由同一根手指负责。' }),
  );
  el.appendChild(keyCard);

  const tester = new KeyTester();
  el.appendChild(h('section', { class: 'card' }, h('h2', { text: '按键试试' }), tester.el));

  const firstTask = st.tasks[0];
  el.appendChild(
    h(
      'div',
      { class: 'page-foot' },
      h('button', {
        class: 'btn btn-primary',
        text: firstTask ? `开始练习：${firstTask.id} ${firstTask.title}` : '开始练习',
        on: {
          click: () => {
            if (!firstTask) return;
            if (!firstTask.unlocked) {
              app.toast('先完成上一个任务，才能解锁这个练习');
              return;
            }
            app.navigate({ name: 'practice', taskId: firstTask.id });
          },
        },
      }),
      h('button', {
        class: 'btn btn-ghost',
        text: '返回关卡',
        on: { click: () => app.navigate({ name: 'home' }) },
      }),
    ),
  );

  return {
    el,
    dispose: () => tester.dispose(),
  };
}
