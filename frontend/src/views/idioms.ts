import type { App, ViewInstance } from '../main';
import type { IdiomHit } from '../types';
import { searchIdioms } from '../api';
import { clear, h } from '../dom';

const PAGE_SIZE = 48;

export function renderIdioms(_app: App): ViewInstance {
  const el = h('div', { class: 'idioms' });

  el.appendChild(h('h1', { class: 'page-title', text: '成语词典' }));
  const summary = h('p', {
    class: 'page-summary',
    text: '收录词典中的全部四字成语，支持中文、拼音（无声调）和首字母搜索，例如“一心一意”“yimengjingren”“ymjr”。',
  });
  el.appendChild(summary);

  let commonOnly = false;
  let query = '';
  let offset = 0;
  let reqId = 0;
  let disposed = false;
  let timer: number | undefined;

  const input = h('input', {
    class: 'idiom-search',
    attrs: {
      type: 'search',
      placeholder: '搜成语 / 拼音 / 首字母，如 一心一意、yimengjingren、ymjr',
      autocomplete: 'off',
      spellcheck: 'false',
    },
    on: {
      input: () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          query = input.value;
          void load(true);
        }, 180);
      },
    },
  });

  const tabAll = h('button', { class: 'idiom-tab is-active', text: '全部', on: { click: () => setMode(false) } });
  const tabCommon = h('button', { class: 'idiom-tab', text: '常用', on: { click: () => setMode(true) } });

  function setMode(onlyCommon: boolean) {
    if (commonOnly === onlyCommon) return;
    commonOnly = onlyCommon;
    tabAll.classList.toggle('is-active', !commonOnly);
    tabCommon.classList.toggle('is-active', commonOnly);
    void load(true);
  }

  el.appendChild(
    h(
      'div',
      { class: 'idiom-toolbar card' },
      input,
      h('div', { class: 'idiom-tabs' }, tabAll, tabCommon),
    ),
  );

  const countEl = h('div', { class: 'idiom-count' });
  const listEl = h('div', { class: 'idiom-grid' });
  const moreBtn = h('button', { class: 'btn', text: '加载更多', on: { click: () => void load(false) } });
  const moreWrap = h('div', { class: 'idiom-more' }, moreBtn);
  const endEl = h('div', { class: 'idiom-end', text: '已经到底啦' });
  el.append(countEl, listEl, moreWrap, endEl);

  function item(it: IdiomHit): HTMLElement {
    const more = h('div', { class: 'ii-more' });
    if (it.der) more.appendChild(h('p', null, h('b', { text: '出处　' }), it.der));
    if (it.ex) more.appendChild(h('p', null, h('b', { text: '例句　' }), it.ex));
    if (!it.der && !it.ex) more.appendChild(h('p', { text: '暂无出处和例句' }));

    const node = h(
      'article',
      { class: 'idiom-item', attrs: { tabindex: '0' }, title: '点击展开出处与例句' },
      h(
        'div',
        { class: 'ii-head' },
        h('span', { class: 'ii-word', text: it.word }),
        h('span', { class: 'ii-pinyin', text: it.pinyin }),
        it.common ? h('span', { class: 'ii-tag', text: '常用' }) : null,
      ),
      h('p', { class: 'ii-exp', text: it.exp }),
      more,
    );
    const toggle = () => node.classList.toggle('is-open');
    node.addEventListener('click', toggle);
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
    return node;
  }

  async function load(reset: boolean) {
    if (reset) {
      offset = 0;
      clear(listEl);
      endEl.classList.remove('is-visible');
    }
    const my = ++reqId;
    let page;
    try {
      page = await searchIdioms(query.trim(), commonOnly, offset, PAGE_SIZE);
    } catch (err) {
      if (my !== reqId || disposed) return;
      listEl.appendChild(h('div', { class: 'idiom-empty', text: `加载失败：${String((err as Error)?.message ?? err)}` }));
      return;
    }
    if (my !== reqId || disposed) return;

    if (reset) {
      // 空查询时顺手把词典规模写进页头说明
      if (!query.trim()) {
        summary.textContent = `共收录 ${page.total} 条四字成语，其中常用 ${page.common} 条；支持中文、拼音（无声调）和首字母搜索，例如“一心一意”“yimengjingren”“ymjr”。`;
      }
      if (page.items.length === 0) {
        const tip = commonOnly
          ? `常用成语里没有找到“${query.trim()}”，可以切到“全部”再搜。`
          : `没有找到“${query.trim()}”相关的成语，试试换个关键词。`;
        listEl.appendChild(h('div', { class: 'idiom-empty', text: tip }));
      }
    }
    offset += page.items.length;

    for (const it of page.items) listEl.appendChild(item(it));

    const q = query.trim();
    if (q) {
      countEl.textContent = `${commonOnly ? '常用' : '全部'}里找到 ${page.total} 条`;
    } else {
      countEl.textContent = `${commonOnly ? '常用成语' : '全部成语'} ${page.total} 条`;
    }
    moreWrap.style.display = offset < page.total ? '' : 'none';
    endEl.classList.toggle('is-visible', page.total > 0 && offset >= page.total);
  }

  void load(true);

  return {
    el,
    dispose() {
      disposed = true;
      window.clearTimeout(timer);
    },
  };
}
