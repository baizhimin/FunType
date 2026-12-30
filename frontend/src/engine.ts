// 打字引擎：纯逻辑，不依赖 DOM，便于单独测试。
import type { Mode, Segment } from './types';

export interface EngineStats {
  cpm: number; // 每分钟正确字符数
  acc: number; // 准确率（百分比）
  seconds: number;
  chars: number; // 正确字符数
  errors: number;
}

export type InputResult = 'ok' | 'wrong' | 'ignored';

// 中文标点与英文标点等价，避免输入法半角/全角差异造成误判
const CANON: Record<string, string> = {
  '，': ',',
  '。': '.',
  '！': '!',
  '？': '?',
  '：': ':',
  '；': ';',
  '（': '(',
  '）': ')',
  '、': ',',
  '“': '"',
  '”': '"',
  '‘': '"',
  '’': '"',
  '—': '-',
  '…': '.',
  '～': '~',
  '　': ' ',
};

export function canonChar(ch: string): string {
  return CANON[ch] ?? ch;
}

export function charsOf(s: string): string[] {
  return Array.from(s);
}

/** 拼音模式：把逐字单元拼成目标串（音节间空格，标点跳过），并给出每个字符对应的单元。 */
export interface PinyinCell {
  kind: 'letter' | 'space' | 'punct';
  char: string; // 需要键入的字符（标点为空）
  unitIndex: number; // 对应 units 的下标
  targetIndex: number; // 在 target 中的下标，标点为 -1
}

export function buildPinyinCells(units: Segment['units']): { target: string; cells: PinyinCell[] } {
  const cells: PinyinCell[] = [];
  const typeable: number[] = [];
  (units ?? []).forEach((u, i) => {
    if (u.k) typeable.push(i);
  });
  const targetParts: string[] = [];
  let tIdx = 0;
  (units ?? []).forEach((u, i) => {
    if (u.k) {
      for (const ch of charsOf(u.k)) {
        cells.push({ kind: 'letter', char: ch, unitIndex: i, targetIndex: tIdx++ });
      }
      targetParts.push(u.k);
      const isLast = typeable[typeable.length - 1] === i;
      if (!isLast) {
        cells.push({ kind: 'space', char: ' ', unitIndex: i, targetIndex: tIdx++ });
      }
    } else {
      cells.push({ kind: 'punct', char: u.c, unitIndex: i, targetIndex: -1 });
    }
  });
  return { target: targetParts.join(' '), cells };
}

export class Engine {
  readonly mode: Mode;
  readonly segments: Segment[];

  segIndex = 0;
  /** 严格模式：target 中的下标；输入法模式：已上屏字符数 */
  pos = 0;
  /** 输入法模式下当前段已上屏的字符 */
  typed: string[] = [];
  correct = 0;
  errors = 0;
  allDone = false;
  /** 当前段已完成，等待切换到下一段 */
  segDone = false;

  private elapsed = 0;
  private runningSince: number | null = null;
  private now: () => number;

  constructor(mode: Mode, segments: Segment[], now: () => number = () => Date.now()) {
    this.mode = mode;
    this.segments = segments;
    this.now = now;
  }

  get segment(): Segment {
    return this.segments[this.segIndex];
  }

  get targetChars(): string[] {
    return charsOf(this.segment?.target ?? '');
  }

  /** 严格模式下当前期望的按键 */
  expected(): string {
    const seg = this.segment;
    if (!seg) return '';
    if (this.mode === 'recognize') return seg.key ?? seg.target;
    return this.targetChars[this.pos] ?? '';
  }

  /** 输入法模式下当前位置是否正确 */
  mismatchAt(i: number): boolean {
    const t = this.targetChars[i];
    if (t === undefined) return false;
    const typed = this.typed[i];
    if (typed === undefined) return false;
    return canonChar(typed) !== canonChar(t);
  }

  mismatchCount(): number {
    let n = 0;
    for (let i = 0; i < this.typed.length; i++) {
      if (this.mismatchAt(i)) n++;
    }
    return n;
  }

  private touch() {
    if (this.runningSince === null && !this.allDone) {
      this.runningSince = this.now();
    }
  }

  /** 暂停计时（例如展示成语卡片时） */
  pause() {
    if (this.runningSince !== null) {
      this.elapsed += this.now() - this.runningSince;
      this.runningSince = null;
    }
  }

  resume() {
    if (this.runningSince === null && !this.allDone && this.correct + this.errors > 0) {
      this.runningSince = this.now();
    }
  }

  elapsedMs(): number {
    if (this.runningSince !== null) {
      return this.elapsed + (this.now() - this.runningSince);
    }
    return this.elapsed;
  }

  /** 严格模式：处理一次按键 */
  inputKey(key: string): InputResult {
    if (this.allDone || this.segDone) return 'ignored';
    const exp = this.expected();
    if (exp === '') return 'ignored';
    this.touch();
    if (key === exp) {
      this.correct++;
      this.pos++;
      this.checkSegmentDone();
      return 'ok';
    }
    this.errors++;
    return 'wrong';
  }

  /** 输入法模式：上屏一段文本 */
  commit(text: string): void {
    if (this.allDone || this.segDone) return;
    const target = this.targetChars;
    for (const ch of charsOf(text)) {
      if (this.pos >= target.length) break;
      this.touch();
      this.typed.push(ch);
      if (canonChar(ch) === canonChar(target[this.pos])) {
        this.correct++;
      } else {
        this.errors++;
      }
      this.pos++;
    }
    this.checkSegmentDone();
  }

  /** 输入法模式：退格 */
  backspace(): boolean {
    if (this.allDone || this.segDone) return false;
    if (this.pos === 0) return false;
    this.touch();
    this.pos--;
    this.typed.pop();
    return true;
  }

  /** 当前段需要输入的字符数：识别模式一段只按一个键（键名如 Enter 长度大于 1 也只算一次） */
  private segLen(): number {
    return this.mode === 'recognize' ? 1 : this.targetChars.length;
  }

  private checkSegmentDone() {
    const len = this.segLen();
    if (this.pos < len) return;
    if (this.mode === 'ime' && this.mismatchCount() > 0) {
      // 有错字：需要退格改正后才算完成
      return;
    }
    this.segDone = true;
    if (this.segIndex >= this.segments.length - 1) {
      this.allDone = true;
      this.pause();
    }
  }

  /** 切换到下一段 */
  advance(): boolean {
    if (!this.segDone || this.allDone) return false;
    this.segIndex++;
    this.pos = 0;
    this.typed = [];
    this.segDone = false;
    return true;
  }

  /** 已完成的字符数（含之前各段）。识别模式一个段就是一个按键，按"个"计而不是按键名长度。 */
  doneChars(): number {
    if (this.mode === 'recognize') {
      return Math.min(this.segments.length, this.segIndex + Math.min(this.pos, 1));
    }
    let n = 0;
    for (let i = 0; i < this.segIndex; i++) {
      n += charsOf(this.segments[i].target).length;
    }
    return n + this.pos;
  }

  totalChars(): number {
    // 识别模式的 target 是 keyboardEvent.key（Enter、Backspace 等长度大于 1），按提示个数计
    if (this.mode === 'recognize') return this.segments.length;
    return this.segments.reduce((sum, s) => sum + charsOf(s.target).length, 0);
  }

  stats(): EngineStats {
    const seconds = this.elapsedMs() / 1000;
    const total = this.correct + this.errors;
    const acc = total > 0 ? (this.correct / total) * 100 : 100;
    const cpm = seconds > 0.5 ? this.correct / (seconds / 60) : 0;
    return {
      cpm: Math.round(cpm * 10) / 10,
      acc: Math.round(acc * 10) / 10,
      seconds: Math.round(seconds * 10) / 10,
      chars: this.correct,
      errors: this.errors,
    };
  }
}

/** 与 Go 端 TaskStars 保持一致的星级规则 */
export function calcStars(passAcc: number, star2Cpm: number, star3Cpm: number, cpm: number, acc: number): number {
  if (acc < passAcc) return 0;
  let s = 1;
  if (acc >= 95 && cpm >= star2Cpm) s = 2;
  if (acc >= 98 && cpm >= star3Cpm) s = 3;
  return s;
}
