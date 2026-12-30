// 交互式按键演示：按任意键，看看它属于哪根手指。
import { FINGER_NAME, HandsView, KeyboardView, keyByCode } from './keyboard';
import { h } from './dom';

export class KeyTester {
  readonly el: HTMLElement;
  private kb: KeyboardView;
  private hands: HandsView;
  private out: HTMLElement;
  private handler: (e: KeyboardEvent) => void;

  constructor(hint = '按任意键试试：会高亮这个键，并告诉你应该用哪根手指。') {
    this.kb = new KeyboardView(44);
    this.hands = new HandsView();
    this.out = h('div', { class: 'tester-out', text: hint });
    this.el = h(
      'div',
      { class: 'tester' },
      this.out,
      h('div', { class: 'kb-wrap' }, this.kb.el),
      h('div', { class: 'hands-wrap' }, this.hands.el),
    );

    this.handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const def = keyByCode(e.code);
      if (!def) {
        this.out.textContent = `未识别的键：${e.code}`;
        return;
      }
      e.preventDefault();
      this.kb.clear();
      this.kb.setTarget({ code: def.code, shift: e.shiftKey });
      this.kb.flash(def.code, true);
      this.hands.setActive(def.finger);
      const shown = e.key === ' ' ? '空格' : e.key.length === 1 ? e.key : def.label;
      this.out.innerHTML = `你按下了 <kbd>${escapeHtml(shown)}</kbd>，应该用 <b>${FINGER_NAME[def.finger]}</b>`;
    };
    window.addEventListener('keydown', this.handler);
  }

  dispose() {
    window.removeEventListener('keydown', this.handler);
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
