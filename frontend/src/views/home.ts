import type { App, ViewInstance } from '../main';
import { formatTime, h } from '../dom';
import type { StageView, TaskMeta } from '../types';

function statBox(label: string, value: string): HTMLElement {
  return h('div', { class: 'stat-box' }, h('div', { class: 'sb-value', text: value }), h('div', { class: 'sb-label', text: label }));
}

export function renderHome(app: App): ViewInstance {
  const el = h('div', { class: 'home' });
  const v = app.view;

  el.appendChild(
    h(
      'section',
      { class: 'hero' },
      h(
        'div',
        { class: 'hero-main' },
        h('h1', { text: '从零开始，把打字练成肌肉记忆' }),
        h('p', {
          text: '十个关卡：先学指法，再练拼音，最后用输入法打成语和文章。每完成一个任务都会解锁下一个。',
        }),
      ),
      h(
        'div',
        { class: 'hero-stats' },
        statBox('已完成任务', `${v.doneTasks}/${v.totalTasks}`),
        statBox('获得星数', `${v.totalStars}/${v.maxStars}`),
        statBox('练习时长', formatTime(app.progress.totalSeconds)),
        statBox('已练成语', `${app.progress.idiomSeen.length}`),
      ),
    ),
  );

  const grid = h('div', { class: 'stage-grid' });
  for (const st of v.stages) {
    grid.appendChild(stageCard(app, st));
  }
  el.appendChild(grid);

  return { el };
}

function stageCard(app: App, st: StageView): HTMLElement {
  const locked = !st.unlocked;
  const card = h('section', { class: locked ? 'stage-card is-locked' : 'stage-card' });

  card.appendChild(
    h(
      'div',
      { class: 'sc-head' },
      h('div', { class: 'sc-index', text: String(st.index) }),
      h(
        'div',
        { class: 'sc-titles' },
        h('h3', { text: st.title }),
        h('p', { text: st.subtitle }),
      ),
      h(
        'div',
        { class: 'sc-meta' },
        h('span', { class: 'sc-stars', text: `★ ${st.stars}/${st.maxStars}` }),
        h('span', { class: 'sc-done', text: `${st.doneTasks}/${st.tasks.length}` }),
      ),
    ),
  );

  card.appendChild(
    h(
      'div',
      { class: 'sc-actions' },
      h('button', {
        class: 'btn btn-ghost',
        text: '指法教学',
        on: { click: () => app.navigate({ name: 'lesson', stageId: st.id }) },
      }),
      locked ? h('span', { class: 'sc-lock', text: '完成上一关后解锁练习' }) : null,
    ),
  );

  const tasks = h('div', { class: 'sc-tasks' });
  for (const t of st.tasks) {
    tasks.appendChild(taskChip(app, t));
  }
  card.appendChild(tasks);
  return card;
}

function taskChip(app: App, t: TaskMeta): HTMLElement {
  const cls = ['task-chip'];
  if (!t.unlocked) cls.push('is-locked');
  if (t.stars > 0) cls.push('is-done');
  const tip = t.unlocked
    ? `${t.desc}｜${t.charCount} 字符｜三星标准：准确率 ≥98% 且速度 ≥${t.star3Cpm}`
    : '完成上一个任务后解锁';

  return h(
    'button',
    {
      class: cls.join(' '),
      title: tip,
      on: {
        click: () => {
          if (!t.unlocked) {
            app.toast('先完成上一个任务，才能解锁这个练习');
            return;
          }
          app.navigate({ name: 'practice', taskId: t.id });
        },
      },
    },
    h('span', { class: 'tc-id', text: t.id }),
    h('span', { class: 'tc-title', text: t.title }),
    h('span', { class: 'tc-stars' }, ...starSpans(t.stars)),
    t.stars > 0 && t.bestCpm > 0
      ? h('span', { class: 'tc-best', text: `${Math.round(t.bestCpm)}/分` })
      : null,
  );
}

function starSpans(n: number): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let i = 1; i <= 3; i++) {
    out.push(h('span', { class: i <= n ? 'star is-on' : 'star', text: '★' }));
  }
  return out;
}
