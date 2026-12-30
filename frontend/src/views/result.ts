import type { App, ResultPayload, ViewInstance } from '../main';
import { formatTime, h, starsEl } from '../dom';

export function renderResult(app: App, payload: ResultPayload): ViewInstance {
  const { task, stats, out } = payload;
  const el = h('div', { class: 'result' });
  const passed = out.stars > 0;

  el.appendChild(
    h(
      'div',
      { class: passed ? 'result-head is-pass' : 'result-head is-fail' },
      starsEl(out.stars),
      h('h1', { text: passed ? '任务完成' : '还差一点' }),
      h('p', {
        text: passed
          ? `${task.id} ${task.title} · 获得 ${out.stars} 星`
          : `准确率需要达到 ${task.passAcc}% 才能通过，这次是 ${stats.acc.toFixed(1)}%`,
      }),
      out.newBest ? h('span', { class: 'badge', text: '新纪录' }) : null,
    ),
  );

  el.appendChild(
    h(
      'div',
      { class: 'stat-row' },
      box('速度', `${Math.round(stats.cpm)}`, '字/分'),
      box('准确率', `${stats.acc.toFixed(1)}`, '%'),
      box('用时', formatTime(stats.seconds), ''),
      box('正确字符', `${stats.chars}`, ''),
      box('错误', `${stats.errors}`, '次'),
    ),
  );

  // 星级标准
  const criteria = h('ul', { class: 'criteria' });
  criteria.appendChild(
    h('li', {
      class: out.stars >= 1 ? 'is-met' : '',
      text: `一星：准确率 ≥ ${task.passAcc}%`,
    }),
  );
  criteria.appendChild(
    h('li', {
      class: out.stars >= 2 ? 'is-met' : '',
      text: `二星：准确率 ≥ 95% 且速度 ≥ ${task.star2Cpm} 字/分`,
    }),
  );
  criteria.appendChild(
    h('li', {
      class: out.stars >= 3 ? 'is-met' : '',
      text: `三星：准确率 ≥ 98% 且速度 ≥ ${task.star3Cpm} 字/分`,
    }),
  );
  el.appendChild(h('section', { class: 'card' }, h('h2', { text: '星级标准' }), criteria));

  if (out.unlocked.length > 0) {
    const names = out.unlocked.map((id) => {
      const meta = app.findTaskMeta(id);
      return meta ? `${id} ${meta.task.title}` : id;
    });
    el.appendChild(
      h(
        'section',
        { class: 'card unlock-card' },
        h('h2', { text: '解锁了新任务' }),
        h('ul', { class: 'tips' }, ...names.map((n) => h('li', { text: n }))),
      ),
    );
  }

  // 成语解释
  const notes = task.segments.map((s) => s.note).filter((n): n is NonNullable<typeof n> => !!n);
  if (notes.length > 0) {
    const wrap = h('section', { class: 'card' }, h('h2', { text: '本关成语' }));
    for (const note of notes) {
      wrap.appendChild(idiomCard(note));
    }
    el.appendChild(wrap);
  }

  const nextId = app.nextTaskId(task.id);
  const nextMeta = nextId ? app.findTaskMeta(nextId) : null;
  const foot = h('div', { class: 'page-foot' });
  foot.appendChild(
    h('button', {
      class: 'btn btn-ghost',
      text: '再练一次',
      on: { click: () => app.navigate({ name: 'practice', taskId: task.id }) },
    }),
  );
  if (nextId && nextMeta?.task.unlocked) {
    foot.appendChild(
      h('button', {
        class: 'btn btn-primary',
        text: `下一个：${nextId} ${nextMeta.task.title}`,
        on: { click: () => app.navigate({ name: 'practice', taskId: nextId }) },
      }),
    );
  }
  foot.appendChild(
    h('button', {
      class: 'btn btn-ghost',
      text: '返回关卡',
      on: { click: () => app.navigate({ name: 'home' }) },
    }),
  );
  el.appendChild(foot);

  return { el };
}

export function idiomCard(note: { word: string; pinyin: string; exp: string; der: string; ex: string }): HTMLElement {
  const card = h('article', { class: 'idiom-card' });
  card.appendChild(
    h('div', { class: 'ic-head' }, h('span', { class: 'ic-word', text: note.word }), h('span', { class: 'ic-pinyin', text: note.pinyin })),
  );
  card.appendChild(h('p', { class: 'ic-exp' }, h('b', { text: '释义　' }), note.exp));
  if (note.der) card.appendChild(h('p', { class: 'ic-meta' }, h('b', { text: '出处　' }), note.der));
  if (note.ex) card.appendChild(h('p', { class: 'ic-meta' }, h('b', { text: '例句　' }), note.ex));
  return card;
}

function box(label: string, value: string, unit: string): HTMLElement {
  return h(
    'div',
    { class: 'stat-box' },
    h('div', { class: 'sb-value' }, value, unit ? h('span', { class: 'sb-unit', text: unit }) : null),
    h('div', { class: 'sb-label', text: label }),
  );
}
