import type { App, ViewInstance } from '../main';
import { h } from '../dom';
import { dataPath, resetProgress, saveSettings } from '../api';
import type { Settings } from '../types';

interface ToggleDef {
  key: keyof Settings;
  title: string;
  desc: string;
}

const TOGGLES: ToggleDef[] = [
  {
    key: 'freeMode',
    title: '自由练习（解锁全部关卡）',
    desc: '开启后所有关卡和任务都可以直接练，不受解锁顺序限制。',
  },
  { key: 'sound', title: '按键音效', desc: '击键和出错时播放提示音。' },
  { key: 'showFinger', title: '显示手指提示', desc: '练习时在键盘下方提示下一个键应该用哪根手指。' },
  { key: 'showPinyin', title: '中文练习显示拼音', desc: '用输入法打字时，在汉字上方显示拼音提示。' },
];

export function renderSettings(app: App): ViewInstance {
  const el = h('div', { class: 'settings' });
  el.appendChild(h('h1', { class: 'page-title', text: '设置' }));

  const card = h('section', { class: 'card' });
  for (const def of TOGGLES) {
    const input = h('input', { attrs: { type: 'checkbox' } }) as HTMLInputElement;
    input.checked = app.settings[def.key];
    input.addEventListener('change', async () => {
      const next: Settings = { ...app.settings, [def.key]: input.checked };
      try {
        const saved = await saveSettings(next);
        app.progress.settings = saved;
        await app.reload();
        app.toast('设置已保存');
        if (def.key === 'freeMode') {
          app.navigate({ name: 'settings' });
        }
      } catch (err) {
        console.error(err);
        app.toast('保存设置失败');
      }
    });

    card.appendChild(
      h(
        'label',
        { class: 'toggle-row' },
        h('span', { class: 'toggle-text' }, h('span', { class: 'toggle-title', text: def.title }), h('span', { class: 'toggle-desc', text: def.desc })),
        h('span', { class: 'switch' }, input, h('span', { class: 'switch-slider' })),
      ),
    );
  }
  el.appendChild(card);

  // 数据
  const pathEl = h('div', { class: 'muted', text: '读取中…' });
  dataPath()
    .then((p) => {
      pathEl.textContent = `进度文件：${p}`;
    })
    .catch(() => {
      pathEl.textContent = '';
    });

  let armed = false;
  const resetBtn = h('button', {
    class: 'btn btn-danger',
    text: '清空练习进度',
    on: {
      click: async () => {
        if (!armed) {
          armed = true;
          resetBtn.textContent = '再点一次确认清空（不可恢复）';
          return;
        }
        try {
          await resetProgress();
          await app.reload();
          app.toast('练习进度已清空');
          app.navigate({ name: 'settings' });
        } catch (err) {
          console.error(err);
          app.toast('清空失败');
        }
      },
    },
  });

  el.appendChild(
    h(
      'section',
      { class: 'card' },
      h('h2', { text: '数据' }),
      h('p', { class: 'muted', text: '练习记录保存在本机，进度文件可以自行备份。' }),
      pathEl,
      h('div', { class: 'page-foot' }, resetBtn),
    ),
  );

  return { el };
}
