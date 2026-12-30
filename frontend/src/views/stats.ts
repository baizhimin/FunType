import type { App, ViewInstance } from '../main';
import { formatTime, h } from '../dom';

export function renderStats(app: App): ViewInstance {
  const p = app.progress;
  const el = h('div', { class: 'stats' });

  el.appendChild(h('h1', { class: 'page-title', text: '练习统计' }));

  const history = p.history;
  const n = history.length;
  const avgCpm = n ? history.reduce((s, e) => s + e.cpm, 0) / n : 0;
  const avgAcc = n ? history.reduce((s, e) => s + e.acc, 0) / n : 0;
  const bestCpm = n ? Math.max(...history.map((e) => e.cpm)) : 0;

  el.appendChild(
    h(
      'div',
      { class: 'stat-row' },
      box('练习时长', formatTime(p.totalSeconds)),
      box('累计字符', String(p.totalChars)),
      box('平均速度', n ? `${Math.round(avgCpm)} 字/分` : '—'),
      box('平均准确率', n ? `${avgAcc.toFixed(1)}%` : '—'),
      box('最高速度', n ? `${Math.round(bestCpm)} 字/分` : '—'),
      box('已练成语', `${p.idiomSeen.length} 个`),
    ),
  );

  // 各关卡进度
  const stageBox = h('section', { class: 'card' }, h('h2', { text: '关卡进度' }));
  for (const st of app.view.stages) {
    const pct = st.maxStars > 0 ? Math.round((st.stars / st.maxStars) * 100) : 0;
    stageBox.appendChild(
      h(
        'div',
        { class: 'stage-bar' },
        h('span', { class: 'sb-name', text: `${st.index}. ${st.title}` }),
        h('span', { class: 'sb-track' }, h('span', { class: 'sb-fill', style: { width: `${pct}%` } })),
        h('span', { class: 'sb-num', text: `${st.doneTasks}/${st.tasks.length}` }),
      ),
    );
  }
  el.appendChild(stageBox);

  // 最近练习
  const recent = history.slice(-20).reverse();
  const table = h('table', { class: 'history-table' });
  table.appendChild(
    h(
      'thead',
      null,
      h(
        'tr',
        null,
        h('th', { text: '时间' }),
        h('th', { text: '任务' }),
        h('th', { text: '速度' }),
        h('th', { text: '准确率' }),
        h('th', { text: '星级' }),
      ),
    ),
  );
  const tbody = h('tbody');
  if (recent.length === 0) {
    tbody.appendChild(h('tr', null, h('td', { attrs: { colspan: '5' }, text: '还没有练习记录' })));
  }
  for (const e of recent) {
    const meta = app.findTaskMeta(e.taskId);
    tbody.appendChild(
      h(
        'tr',
        null,
        h('td', { text: e.at }),
        h('td', { text: meta ? `${e.taskId} ${meta.task.title}` : e.taskId }),
        h('td', { text: `${Math.round(e.cpm)} 字/分` }),
        h('td', { text: `${e.acc.toFixed(1)}%` }),
        h('td', { text: '★'.repeat(e.stars) || '—' }),
      ),
    );
  }
  table.appendChild(tbody);
  el.appendChild(h('section', { class: 'card' }, h('h2', { text: '最近练习' }), table));

  // 已练成语
  if (p.idiomSeen.length > 0) {
    const chips = h('div', { class: 'idiom-chips' });
    for (const w of p.idiomSeen.slice(-120).reverse()) {
      chips.appendChild(h('span', { class: 'idiom-chip', text: w }));
    }
    el.appendChild(
      h(
        'section',
        { class: 'card' },
        h('h2', { text: `已练过的成语（${p.idiomSeen.length}）` }),
        chips,
      ),
    );
  }

  return { el };
}

function box(label: string, value: string): HTMLElement {
  return h('div', { class: 'stat-box' }, h('div', { class: 'sb-value', text: value }), h('div', { class: 'sb-label', text: label }));
}
