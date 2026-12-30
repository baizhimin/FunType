import './style.css';
import { getCurriculum, getProgress, reportReady } from './api';
import type { Progress, ResultOut, Settings, Task, View } from './types';
import type { EngineStats } from './engine';
import { clear, h } from './dom';
import { setSoundEnabled } from './sound';
import { renderHome } from './views/home';
import { renderLesson } from './views/lesson';
import { renderPractice } from './views/practice';
import { renderResult } from './views/result';
import { renderGuide } from './views/guide';
import { renderStats } from './views/stats';
import { renderSettings } from './views/settings';
import { renderIdioms } from './views/idioms';

export type Route =
  | { name: 'home' }
  | { name: 'lesson'; stageId: string }
  | { name: 'practice'; taskId: string }
  | { name: 'result'; payload: ResultPayload }
  | { name: 'guide' }
  | { name: 'idioms' }
  | { name: 'stats' }
  | { name: 'settings' };

export interface ResultPayload {
  task: Task;
  stats: EngineStats;
  out: ResultOut;
}

export interface ViewInstance {
  el: HTMLElement;
  dispose?: () => void;
}

const NAV: { name: Route['name']; label: string }[] = [
  { name: 'home', label: '关卡' },
  { name: 'guide', label: '指法图' },
  { name: 'idioms', label: '成语词典' },
  { name: 'stats', label: '统计' },
  { name: 'settings', label: '设置' },
];

export class App {
  view!: View;
  progress!: Progress;
  readonly root: HTMLElement;

  private navEl!: HTMLElement;
  private contentEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private current: ViewInstance | null = null;
  private route: Route = { name: 'home' };
  private toastTimer: number | undefined;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  get settings(): Settings {
    return this.progress.settings;
  }

  async start() {
    this.root.appendChild(this.buildShell());
    await this.reload();
    this.render();
    void reportReady(`stages=${this.view.stages.length} tasks=${this.view.totalTasks}`);
  }

  /** 重新拉取课程与进度 */
  async reload() {
    const [view, progress] = await Promise.all([getCurriculum(), getProgress()]);
    this.view = view;
    this.progress = progress;
    setSoundEnabled(progress.settings.sound);
  }

  private buildShell(): HTMLElement {
    this.navEl = h('nav', { class: 'nav' });
    this.contentEl = h('main', { class: 'content' });
    this.toastEl = h('div', { class: 'toast' });

    const header = h(
      'header',
      { class: 'topbar' },
      h(
        'div',
        { class: 'brand' },
        h('span', { class: 'brand-mark', text: '指' }),
        h('div', null, h('div', { class: 'brand-name', text: '趣打字' }), h('div', { class: 'brand-sub', text: '打字进阶训练' })),
      ),
      this.navEl,
      h('div', { class: 'topbar-right' }),
    );

    return h('div', { class: 'shell' }, header, this.contentEl, this.toastEl);
  }

  private renderNav() {
    clear(this.navEl);
    const inStageFlow =
      this.route.name === 'lesson' || this.route.name === 'practice' || this.route.name === 'result';
    for (const item of NAV) {
      const active = this.route.name === item.name || (item.name === 'home' && inStageFlow);
      this.navEl.appendChild(
        h('button', {
          class: active ? 'nav-item is-active' : 'nav-item',
          text: item.label,
          on: { click: () => this.navigate({ name: item.name } as Route) },
        }),
      );
    }
    const right = this.root.querySelector('.topbar-right');
    if (right) {
      clear(right);
      const pct = this.view.maxStars > 0 ? Math.round((this.view.totalStars / this.view.maxStars) * 100) : 0;
      right.appendChild(
        h(
          'div',
          { class: 'progress-pill', title: `已完成 ${this.view.doneTasks}/${this.view.totalTasks} 个任务` },
          h('span', { class: 'pp-stars', text: `★ ${this.view.totalStars}/${this.view.maxStars}` }),
          h('span', { class: 'pp-bar' }, h('span', { class: 'pp-fill', style: { width: `${pct}%` } })),
        ),
      );
    }
  }

  navigate(route: Route) {
    this.route = route;
    this.render();
  }

  private render() {
    this.current?.dispose?.();
    this.current = null;
    clear(this.contentEl);
    this.renderNav();

    let inst: ViewInstance;
    switch (this.route.name) {
      case 'home':
        inst = renderHome(this);
        break;
      case 'lesson':
        inst = renderLesson(this, this.route.stageId);
        break;
      case 'practice':
        inst = renderPractice(this, this.route.taskId);
        break;
      case 'result':
        inst = renderResult(this, this.route.payload);
        break;
      case 'guide':
        inst = renderGuide(this);
        break;
      case 'idioms':
        inst = renderIdioms(this);
        break;
      case 'stats':
        inst = renderStats(this);
        break;
      case 'settings':
        inst = renderSettings(this);
        break;
      default:
        inst = renderHome(this);
    }
    this.current = inst;
    this.contentEl.appendChild(inst.el);
    this.contentEl.scrollTop = 0;
  }

  toast(msg: string) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('is-visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('is-visible'), 2600);
  }

  /** 下一个任务的 ID */
  nextTaskId(taskId: string): string | null {
    const ids: string[] = [];
    for (const st of this.view.stages) for (const t of st.tasks) ids.push(t.id);
    const i = ids.indexOf(taskId);
    if (i < 0 || i >= ids.length - 1) return null;
    return ids[i + 1];
  }

  findTaskMeta(taskId: string) {
    for (const st of this.view.stages) {
      for (const t of st.tasks) {
        if (t.id === taskId) return { stage: st, task: t };
      }
    }
    return null;
  }
}

const appRoot = document.getElementById('app');
if (appRoot) {
  const app = new App(appRoot);
  app.start().catch((err) => {
    console.error(err);
    appRoot.innerHTML = `<div class="fatal">启动失败：${String(err?.message ?? err)}</div>`;
  });
}
