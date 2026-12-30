// 极简 DOM 工具
type Child = Node | string | null | undefined | false;

export interface Props {
  class?: string;
  text?: string;
  html?: string;
  title?: string;
  on?: Record<string, EventListener>;
  attrs?: Record<string, string>;
  data?: Record<string, string>;
  style?: Partial<CSSStyleDeclaration>;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props) {
    if (props.class) node.className = props.class;
    if (props.text !== undefined) node.textContent = props.text;
    if (props.html !== undefined) node.innerHTML = props.html;
    if (props.title) node.title = props.title;
    if (props.on) {
      for (const [evt, fn] of Object.entries(props.on)) {
        node.addEventListener(evt, fn);
      }
    }
    if (props.attrs) {
      for (const [k, v] of Object.entries(props.attrs)) node.setAttribute(k, v);
    }
    if (props.data) {
      for (const [k, v] of Object.entries(props.data)) node.dataset[k] = v;
    }
    if (props.style) {
      Object.assign(node.style, props.style);
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function clear(node: Element) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function starsEl(n: number, max = 3): HTMLElement {
  const wrap = h('span', { class: 'stars' });
  for (let i = 1; i <= max; i++) {
    wrap.appendChild(h('span', { class: i <= n ? 'star is-on' : 'star', text: '★' }));
  }
  return wrap;
}
