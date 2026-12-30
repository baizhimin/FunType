// 前端与 Go 服务之间的接口层。
// 在 Wails 运行时内走生成的绑定；在普通浏览器里（开发预览/自动化测试）回退到 mock-data.json。
import type { Progress, ResultInput, ResultOut, Settings, Task, View, StageView, TaskMeta, IdiomHit, IdiomPage } from './types';
import { calcStars } from './engine';

interface CoachApi {
  GetCurriculum(): Promise<View>;
  GetTask(id: string): Promise<Task | null>;
  GetProgress(): Promise<Progress>;
  SaveResult(input: ResultInput): Promise<ResultOut | null>;
  SaveSettings(settings: Settings): Promise<Settings>;
  ResetProgress(): Promise<void>;
  DataPath(): Promise<string>;
  SearchIdioms(query: string, commonOnly: boolean, offset: number, limit: number): Promise<IdiomPage>;
  ReportReady?(detail: string): Promise<void>;
}

let apiPromise: Promise<CoachApi> | null = null;

async function loadApi(): Promise<CoachApi> {
  if (apiPromise) return apiPromise;
  apiPromise = (async () => {
    try {
      const mod: any = await import('../bindings/functype/internal/coach');
      const svc = mod.CoachService ?? mod.default;
      if (!svc?.GetProgress) throw new Error('绑定模块缺少 CoachService');
      await svc.GetProgress(); // 探测是否真的在 Wails 运行时里
      return svc as CoachApi;
    } catch (err) {
      console.warn('[FunType] Wails 绑定不可用，改用浏览器预览数据：', err);
      return createMockApi();
    }
  })();
  return apiPromise;
}

// ---------------- 浏览器预览用的本地实现 ----------------

interface MockData {
  view: View;
  tasks: Record<string, Task>;
  progress: Progress;
  order: string[];
  idioms?: IdiomHit[];
}

const MOCK_KEY = 'functype.mock.progress.v1';

/** 把拼音查询归一化为小写、无声调、无空格的字母串（ü -> v） */
function normalizeIdiomQuery(q: string): string {
  return q
    .toLowerCase()
    .normalize('NFD')
    .replace(/u\u0308/g, 'v')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'v')
    .replace(/[^a-z]/g, '');
}

interface MockIdiomIndex {
  hit: IdiomHit;
  full: string;
  initials: string;
}

/** 把带声调拼音拆成无声调音节数组（ü -> v） */
function plainSyllables(pinyin: string): string[] {
  return pinyin
    .split(/\s+/)
    .filter(Boolean)
    .map((s) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/u\u0308/g, 'v')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ü/g, 'v')
        .replace(/[^a-z]/g, ''),
    )
    .filter(Boolean);
}

function createMockApi(): CoachApi {
  let data: MockData | null = null;
  let progress: Progress | null = null;
  let idiomIdx: MockIdiomIndex[] | null = null;

  async function ensure(): Promise<MockData> {
    if (!data) {
      const res = await fetch('/mock-data.json');
      if (!res.ok) {
        throw new Error('缺少 mock-data.json，请先运行 go run . -dump frontend/mock-data.json');
      }
      data = (await res.json()) as MockData;
      const raw = localStorage.getItem(MOCK_KEY);
      // 深拷贝初始进度：否则运行中修改 tasks/history 会反向污染 d.progress，导致“清空进度”克隆不回干净状态
      progress = normalizeProgress(raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(data.progress)));
    }
    return data!;
  }

  function ensureIdiomIdx(d: MockData): MockIdiomIndex[] {
    if (!idiomIdx) {
      idiomIdx = (d.idioms ?? []).map((hit) => {
        const parts = plainSyllables(hit.pinyin);
        return {
          hit,
          full: parts.join(''),
          initials: parts.map((s) => s[0] ?? '').join(''),
        };
      });
    }
    return idiomIdx;
  }

  function persist() {
    localStorage.setItem(MOCK_KEY, JSON.stringify(progress));
  }

  function buildView(d: MockData): View {
    const p = progress!;
    const free = p.settings.freeMode;
    const stages: StageView[] = [];
    let totalStars = 0;
    let maxStars = 0;
    let doneTasks = 0;
    let totalTasks = 0;
    let prevStagePassed = true;
    for (const st of d.view.stages) {
      const stageUnlocked = free || prevStagePassed;
      const sv: StageView = { ...st, tasks: [], stars: 0, doneTasks: 0, unlocked: stageUnlocked };
      let prevTaskPassed = true;
      for (const t of st.tasks) {
        const rec = p.tasks[t.id];
        const stars = rec?.stars ?? 0;
        const meta: TaskMeta = {
          ...t,
          // 自由练习全部解锁；否则需要关卡已解锁且上一个任务已通过（与 Go 端 BuildView 一致）
          unlocked: free || (stageUnlocked && prevTaskPassed),
          stars,
          bestCpm: rec?.bestCpm ?? 0,
          bestAcc: rec?.bestAcc ?? 0,
        };
        sv.tasks.push(meta);
        sv.stars += stars;
        if (stars > 0) sv.doneTasks++;
        prevTaskPassed = stars > 0;
      }
      if (st.tasks.length > 0) {
        const last = st.tasks[st.tasks.length - 1];
        prevStagePassed = (p.tasks[last.id]?.stars ?? 0) > 0;
      }
      stages.push(sv);
      totalStars += sv.stars;
      maxStars += sv.maxStars;
      doneTasks += sv.doneTasks;
      totalTasks += st.tasks.length;
    }
    return { stages, totalStars, maxStars, doneTasks, totalTasks };
  }

  return {
    async GetCurriculum() {
      const d = await ensure();
      return buildView(d);
    },
    async GetTask(id: string) {
      const d = await ensure();
      const t = d.tasks[id];
      if (!t) return null;
      return JSON.parse(JSON.stringify(t)) as Task;
    },
    async GetProgress() {
      await ensure();
      return JSON.parse(JSON.stringify(progress)) as Progress;
    },
    async SaveResult(input: ResultInput) {
      const d = await ensure();
      const p = progress!;
      const task = d.tasks[input.taskId];
      if (!task) return null;
      const before = buildView(d);
      const unlockedBefore = new Set<string>();
      for (const st of before.stages) for (const t of st.tasks) if (t.unlocked) unlockedBefore.add(t.id);

      const stars = calcStars(task.passAcc, task.star2Cpm, task.star3Cpm, input.cpm, input.acc);
      const prev = p.tasks[input.taskId] ?? {
        stars: 0, bestCpm: 0, bestAcc: 0, attempts: 0, lastCpm: 0, lastAcc: 0, lastAt: '',
      };
      const now = new Date().toLocaleString('zh-CN', { hour12: false });
      p.tasks[input.taskId] = {
        stars: Math.max(prev.stars, stars),
        bestCpm: Math.max(prev.bestCpm, input.cpm),
        bestAcc: Math.max(prev.bestAcc, input.acc),
        attempts: prev.attempts + 1,
        lastCpm: input.cpm,
        lastAcc: input.acc,
        lastAt: now,
      };
      p.history.push({
        taskId: input.taskId, cpm: input.cpm, acc: input.acc, stars,
        seconds: input.seconds, chars: input.chars, at: now,
      });
      if (p.history.length > 300) p.history = p.history.slice(-300);
      p.totalSeconds += input.seconds;
      p.totalChars += input.chars;
      const seen = new Set(p.idiomSeen);
      const words = input.idiomWords?.length
        ? input.idiomWords
        : task.segments.map((seg) => seg.note?.word).filter((w): w is string => !!w);
      for (const w of words) {
        if (!seen.has(w)) {
          seen.add(w);
          p.idiomSeen.push(w);
        }
      }
      persist();

      const after = buildView(d);
      const unlocked: string[] = [];
      for (const st of after.stages) {
        for (const t of st.tasks) {
          if (t.unlocked && !unlockedBefore.has(t.id)) unlocked.push(t.id);
        }
      }
      const out: ResultOut = {
        taskId: input.taskId,
        stars,
        prevStars: prev.stars,
        newBest: stars > prev.stars || (stars > 0 && stars === prev.stars && input.cpm > prev.bestCpm),
        unlocked,
        progress: JSON.parse(JSON.stringify(p)),
        view: after,
      };
      return out;
    },
    async SaveSettings(settings: Settings) {
      await ensure();
      progress!.settings = settings;
      persist();
      return settings;
    },
    async ResetProgress() {
      const d = await ensure();
      const settings = progress!.settings;
      progress = JSON.parse(JSON.stringify(d.progress)) as Progress;
      progress!.settings = settings;
      persist();
    },
    async DataPath() {
      return '浏览器预览模式（localStorage）';
    },
    async SearchIdioms(query: string, commonOnly: boolean, offset: number, limit: number): Promise<IdiomPage> {
      const d = await ensure();
      const idx = ensureIdiomIdx(d);
      const q = query.trim().toLowerCase();
      const hasHan = /[\u4e00-\u9fff]/.test(q);
      const qp = normalizeIdiomQuery(q);
      const lim = limit <= 0 ? 60 : Math.min(limit, 100);
      const off = Math.max(0, offset);
      let common = 0;
      let total = 0;
      const items: IdiomHit[] = [];
      for (const e of idx) {
        if (e.hit.common) common++;
        if (commonOnly && !e.hit.common) continue;
        if (q) {
          if (hasHan) {
            if (!e.hit.word.includes(q)) continue;
          } else if (!qp || (!e.full.includes(qp) && !e.initials.includes(qp))) {
            continue;
          }
        }
        if (total >= off && items.length < lim) items.push(e.hit);
        total++;
      }
      return { total, common, items };
    },
  };
}

// ---------------- 对外接口 ----------------

const DEFAULT_SETTINGS: Settings = {
  freeMode: false,
  sound: true,
  showFinger: true,
  showPinyin: true,
};

/** 兜底：Go 端可能返回 null 的切片/字典，统一补成空集合 */
function normalizeProgress(p: Progress | null | undefined): Progress {
  return {
    version: p?.version ?? 1,
    settings: { ...DEFAULT_SETTINGS, ...(p?.settings ?? {}) },
    tasks: p?.tasks ?? {},
    history: p?.history ?? [],
    idiomSeen: p?.idiomSeen ?? [],
    totalSeconds: p?.totalSeconds ?? 0,
    totalChars: p?.totalChars ?? 0,
  };
}

export async function getCurriculum(): Promise<View> {
  return (await loadApi()).GetCurriculum();
}

export async function getTask(id: string): Promise<Task> {
  const t = await (await loadApi()).GetTask(id);
  if (!t) throw new Error(`任务不存在：${id}`);
  return t;
}

export async function getProgress(): Promise<Progress> {
  return normalizeProgress(await (await loadApi()).GetProgress());
}

export async function saveResult(input: ResultInput): Promise<ResultOut> {
  const out = await (await loadApi()).SaveResult(input);
  if (!out) throw new Error('保存成绩失败');
  out.progress = normalizeProgress(out.progress);
  return out;
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  return (await loadApi()).SaveSettings(settings);
}

export async function resetProgress(): Promise<void> {
  return (await loadApi()).ResetProgress();
}

export async function dataPath(): Promise<string> {
  return (await loadApi()).DataPath();
}

/** 检索成语词典：支持汉字、无声调全拼、首字母；commonOnly 只搜常用成语 */
export async function searchIdioms(
  query: string,
  commonOnly: boolean,
  offset: number,
  limit: number,
): Promise<IdiomPage> {
  return (await loadApi()).SearchIdioms(query, commonOnly, offset, limit);
}

/** 前端首屏渲染成功后上报一次，写进 app.log，用于确认应用端到端可用 */
export async function reportReady(detail: string): Promise<void> {
  try {
    const api = await loadApi();
    if (api.ReportReady) await api.ReportReady(detail);
  } catch (err) {
    console.warn('[FunType] ReportReady 失败：', err);
  }
}
