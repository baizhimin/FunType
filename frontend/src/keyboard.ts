// 键盘布局、手指分工与手型示意。

export type Finger = 'l1' | 'l2' | 'l3' | 'l4' | 'th' | 'r4' | 'r3' | 'r2' | 'r1';

export interface KeyDef {
  code: string;
  label: string;
  shift?: string;
  w: number;
  finger: Finger;
}

export const FINGER_NAME: Record<Finger, string> = {
  l1: '左手小指',
  l2: '左手无名指',
  l3: '左手中指',
  l4: '左手食指',
  th: '拇指',
  r4: '右手食指',
  r3: '右手中指',
  r2: '右手无名指',
  r1: '右手小指',
};

const k = (code: string, label: string, finger: Finger, shift?: string, w = 1): KeyDef => ({
  code,
  label,
  shift,
  w,
  finger,
});

export const ROWS: KeyDef[][] = [
  [
    k('Backquote', '`', 'l1', '~'),
    k('Digit1', '1', 'l1', '!'),
    k('Digit2', '2', 'l2', '@'),
    k('Digit3', '3', 'l3', '#'),
    k('Digit4', '4', 'l4', '$'),
    k('Digit5', '5', 'l4', '%'),
    k('Digit6', '6', 'r4', '^'),
    k('Digit7', '7', 'r4', '&'),
    k('Digit8', '8', 'r3', '*'),
    k('Digit9', '9', 'r2', '('),
    k('Digit0', '0', 'r1', ')'),
    k('Minus', '-', 'r1', '_'),
    k('Equal', '=', 'r1', '+'),
    k('Backspace', '退格', 'r1', undefined, 2),
  ],
  [
    k('Tab', 'Tab', 'l1', undefined, 1.5),
    k('KeyQ', 'Q', 'l1'),
    k('KeyW', 'W', 'l2'),
    k('KeyE', 'E', 'l3'),
    k('KeyR', 'R', 'l4'),
    k('KeyT', 'T', 'l4'),
    k('KeyY', 'Y', 'r4'),
    k('KeyU', 'U', 'r4'),
    k('KeyI', 'I', 'r3'),
    k('KeyO', 'O', 'r2'),
    k('KeyP', 'P', 'r1'),
    k('BracketLeft', '[', 'r1', '{'),
    k('BracketRight', ']', 'r1', '}'),
    k('Backslash', '\\', 'r1', '|', 1.5),
  ],
  [
    k('CapsLock', 'Caps', 'l1', undefined, 1.75),
    k('KeyA', 'A', 'l1'),
    k('KeyS', 'S', 'l2'),
    k('KeyD', 'D', 'l3'),
    k('KeyF', 'F', 'l4'),
    k('KeyG', 'G', 'l4'),
    k('KeyH', 'H', 'r4'),
    k('KeyJ', 'J', 'r4'),
    k('KeyK', 'K', 'r3'),
    k('KeyL', 'L', 'r2'),
    k('Semicolon', ';', 'r2', ':'),
    k('Quote', "'", 'r1', '"'),
    k('Enter', '回车', 'r1', undefined, 2.25),
  ],
  [
    k('ShiftLeft', 'Shift', 'l1', undefined, 2.25),
    k('KeyZ', 'Z', 'l1'),
    k('KeyX', 'X', 'l2'),
    k('KeyC', 'C', 'l3'),
    k('KeyV', 'V', 'l4'),
    k('KeyB', 'B', 'l4'),
    k('KeyN', 'N', 'r4'),
    k('KeyM', 'M', 'r4'),
    k('Comma', ',', 'r3', '<'),
    k('Period', '.', 'r2', '>'),
    k('Slash', '/', 'r1', '?'),
    k('ShiftRight', 'Shift', 'r1', undefined, 2.75),
  ],
  [
    k('ControlLeft', 'Ctrl', 'l1', undefined, 1.25),
    k('MetaLeft', 'Win', 'l1', undefined, 1.25),
    k('AltLeft', 'Alt', 'l1', undefined, 1.25),
    k('Space', '空格', 'th', undefined, 6.25),
    k('AltRight', 'Alt', 'r1', undefined, 1.25),
    k('MetaRight', 'Win', 'r1', undefined, 1.25),
    k('ContextMenu', 'Menu', 'r1', undefined, 1.25),
    k('ControlRight', 'Ctrl', 'r1', undefined, 1.25),
  ],
];

export interface KeyRef {
  code: string;
  shift: boolean;
}

const CHAR_MAP = new Map<string, KeyRef>();
const CODE_MAP = new Map<string, KeyDef>();
for (const row of ROWS) {
  for (const key of row) {
    CODE_MAP.set(key.code, key);
    if (key.label.length === 1) {
      if (/^[A-Z]$/.test(key.label)) {
        // 大写字母需要配合 Shift：识别模式里目标是 'A' 时必须同时高亮 Shift
        CHAR_MAP.set(key.label.toLowerCase(), { code: key.code, shift: false });
        CHAR_MAP.set(key.label, { code: key.code, shift: true });
      } else {
        CHAR_MAP.set(key.label, { code: key.code, shift: false });
        CHAR_MAP.set(key.label.toLowerCase(), { code: key.code, shift: false });
      }
    }
    if (key.shift && key.shift.length === 1) {
      CHAR_MAP.set(key.shift, { code: key.code, shift: true });
    }
  }
}
CHAR_MAP.set(' ', { code: 'Space', shift: false });

export function keyForChar(ch: string): KeyRef | undefined {
  return CHAR_MAP.get(ch) ?? CHAR_MAP.get(ch.toUpperCase());
}

export function keyByCode(code: string): KeyDef | undefined {
  return CODE_MAP.get(code);
}

export function fingerOfCode(code: string): Finger | undefined {
  return CODE_MAP.get(code)?.finger;
}

/** 手指负责的键位说明，用于指法图 */
export const FINGER_ZONES: { finger: Finger; keys: string }[] = [
  { finger: 'l1', keys: '` 1 Q A Z Tab Caps Shift' },
  { finger: 'l2', keys: '2 W S X' },
  { finger: 'l3', keys: '3 E D C' },
  { finger: 'l4', keys: '4 5 R T F G V B' },
  { finger: 'th', keys: '空格' },
  { finger: 'r4', keys: '6 7 Y U H J N M' },
  { finger: 'r3', keys: '8 I K ,' },
  { finger: 'r2', keys: '9 O L ; .' },
  { finger: 'r1', keys: "0 - = P [ ] \\ ' / 回车 退格 Shift" },
];

function el(tag: string, cls?: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** 键盘可视化组件 */
export class KeyboardView {
  readonly el: HTMLElement;
  private keyEls = new Map<string, HTMLElement>();
  private shiftEls: HTMLElement[] = [];

  constructor(unit = 46, tinted = false) {
    this.el = el('div', tinted ? 'kb is-tinted' : 'kb');
    this.el.style.setProperty('--kb-unit', `${unit}px`);
    for (const row of ROWS) {
      const rowEl = el('div', 'kb-row');
      for (const key of row) {
        const keyEl = el('div', `kb-key f-${key.finger}`);
        keyEl.dataset.code = key.code;
        keyEl.style.width = `calc(var(--kb-unit) * ${key.w})`;
        if (key.label.length > 1) keyEl.classList.add('kb-wide');
        if (key.shift) {
          const s = el('span', 'kb-shift', key.shift);
          keyEl.appendChild(s);
        }
        keyEl.appendChild(el('span', 'kb-label', key.label));
        rowEl.appendChild(keyEl);
        this.keyEls.set(key.code, keyEl);
        if (key.code === 'ShiftLeft' || key.code === 'ShiftRight') {
          this.shiftEls.push(keyEl);
        }
      }
      this.el.appendChild(rowEl);
    }
  }

  /** 高亮目标键 */
  setTarget(ref?: KeyRef) {
    for (const e of this.keyEls.values()) e.classList.remove('is-target');
    for (const e of this.shiftEls) e.classList.remove('is-target');
    if (!ref) return;
    const keyEl = this.keyEls.get(ref.code);
    if (keyEl) keyEl.classList.add('is-target');
    if (ref.shift) {
      // 优先高亮与目标键同侧的手的 Shift
      const finger = fingerOfCode(ref.code);
      const preferLeft = finger ? finger.startsWith('l') : false;
      const target = preferLeft ? this.keyEls.get('ShiftRight') : this.keyEls.get('ShiftLeft');
      target?.classList.add('is-target');
    }
  }

  /** 高亮一组键（教学用） */
  setKeys(chars: string[]) {
    for (const e of this.keyEls.values()) e.classList.remove('is-target');
    for (const ch of chars) {
      const ref = keyForChar(ch);
      if (ref) this.keyEls.get(ref.code)?.classList.add('is-target');
    }
  }

  /** 按键反馈 */
  flash(code: string, ok: boolean) {
    const keyEl = this.keyEls.get(code);
    if (!keyEl) return;
    const cls = ok ? 'is-ok' : 'is-wrong';
    keyEl.classList.remove('is-ok', 'is-wrong');
    void keyEl.offsetWidth;
    keyEl.classList.add(cls);
    window.setTimeout(() => keyEl.classList.remove(cls), 260);
  }

  clear() {
    for (const e of this.keyEls.values()) {
      e.classList.remove('is-target', 'is-ok', 'is-wrong');
    }
  }
}

/** 手型示意组件 */
export class HandsView {
  readonly el: HTMLElement;
  private fingerEls = new Map<Finger, SVGElement[]>();

  constructor() {
    this.el = el('div', 'hands');
    this.el.innerHTML = `${handSVG('L')}${handSVG('R')}`;
    this.el.querySelectorAll<SVGElement>('[data-finger]').forEach((node) => {
      const f = node.dataset.finger as Finger;
      const list = this.fingerEls.get(f) ?? [];
      list.push(node);
      this.fingerEls.set(f, list);
    });
  }

  setActive(finger?: Finger) {
    for (const [f, nodes] of this.fingerEls) {
      for (const n of nodes) n.classList.toggle('is-active', f === finger);
    }
  }
}

function handSVG(side: 'L' | 'R'): string {
  const fingers: Finger[] = side === 'L' ? ['l1', 'l2', 'l3', 'l4', 'th'] : ['r1', 'r2', 'r3', 'r4', 'th'];
  const xs = side === 'L' ? [12, 36, 61, 86, 100] : [118, 93, 68, 43, 26];
  const ys = [38, 22, 12, 24, 74];
  const ws = [20, 21, 21, 21, 24];
  const hs = [62, 78, 88, 76, 52];
  const palmX = side === 'L' ? 6 : 32;
  const thumbRotate = side === 'L' ? 30 : -30;

  const fingerNodes = fingers
    .map((f, i) => {
      const cx = xs[i] + ws[i] / 2;
      const cy = ys[i] + hs[i] / 2;
      const rotate = i === 4 ? ` transform="rotate(${thumbRotate} ${cx} ${cy})"` : '';
      return `<rect class="hand-finger f-${f}" data-finger="${f}" x="${xs[i]}" y="${ys[i]}" width="${ws[i]}" height="${hs[i]}" rx="10"${rotate} />`;
    })
    .join('');

  return `
<svg class="hand hand-${side}" viewBox="0 0 150 175" aria-hidden="true">
  <rect class="hand-palm" x="${palmX}" y="92" width="112" height="72" rx="20" />
  ${fingerNodes}
</svg>`;
}
