import type { App, ViewInstance } from '../main';
import { h } from '../dom';
import { FINGER_NAME, FINGER_ZONES, HandsView, KeyboardView } from '../keyboard';
import { KeyTester } from '../tester';

export function renderGuide(_app: App): ViewInstance {
  const el = h('div', { class: 'guide' });

  el.appendChild(h('h1', { class: 'page-title', text: '指法图' }));
  el.appendChild(
    h('p', {
      class: 'page-summary',
      text: '键盘上每个键都有固定的手指负责。击键后手指立刻回到基准键位（A S D F 和 J K L ;），这是盲打的基础。',
    }),
  );

  const kb = new KeyboardView(46, true);
  const hands = new HandsView();
  el.appendChild(
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'kb-wrap' }, kb.el),
      h('div', { class: 'hands-wrap' }, hands.el),
      h(
        'p',
        { class: 'muted' },
        'F 和 J 键上各有一个小凸起，闭着眼也能摸到，它们是双手食指的“家”。',
      ),
    ),
  );

  const zoneTable = h('div', { class: 'zone-table' });
  for (const z of FINGER_ZONES) {
    zoneTable.appendChild(
      h(
        'div',
        { class: 'zone-row' },
        h('span', { class: `zone-chip f-${z.finger}` }),
        h('span', { class: 'zone-name', text: FINGER_NAME[z.finger] }),
        h('span', { class: 'zone-keys', text: z.keys }),
      ),
    );
  }
  el.appendChild(h('section', { class: 'card' }, h('h2', { text: '手指分工' }), zoneTable));

  el.appendChild(
    h(
      'section',
      { class: 'card' },
      h('h2', { text: '三个要点' }),
      h(
        'ul',
        { class: 'tips' },
        h('li', { text: '坐姿：身体坐正，手腕放平，上臂自然下垂，屏幕距离眼睛约 50 厘米。' }),
        h('li', { text: '击键：用指尖轻击，按下马上松开；击完立刻回到基准键位。' }),
        h('li', { text: '盲打：眼睛看着屏幕，不要低头看键盘。慢一点没关系，准确优先。' }),
      ),
    ),
  );

  const tester = new KeyTester();
  el.appendChild(h('section', { class: 'card' }, h('h2', { text: '按键试试' }), tester.el));

  return {
    el,
    dispose: () => tester.dispose(),
  };
}
