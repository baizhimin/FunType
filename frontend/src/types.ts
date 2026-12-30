// 与 Go 端 internal/curriculum、internal/coach 的 JSON 结构对应。

export type Mode = 'drill' | 'recognize' | 'pinyin' | 'ime';

export interface Unit {
  c: string; // 原字符
  p: string; // 带声调拼音
  k: string; // 打字用无声调拼音（ü 写作 v），标点为空
}

export interface IdiomNote {
  word: string;
  pinyin: string;
  exp: string;
  der: string;
  ex: string;
}

export interface Segment {
  text: string;
  target: string;
  units?: Unit[];
  label?: string;
  key?: string;
  hint?: string;
  note?: IdiomNote;
}

export interface Task {
  id: string;
  stageId: string;
  index: number;
  title: string;
  desc: string;
  mode: Mode;
  segments: Segment[];
  charCount: number;
  star2Cpm: number;
  star3Cpm: number;
  passAcc: number;
  special?: string;
}

export interface LessonSection {
  heading: string;
  body: string[];
  tips?: string[];
}

export interface Lesson {
  title: string;
  summary: string;
  sections: LessonSection[];
  keys?: string[];
  fingerTip?: string;
  demo?: string[];
}

export interface TaskMeta {
  id: string;
  stageId: string;
  index: number;
  title: string;
  desc: string;
  mode: Mode;
  charCount: number;
  segmentCount: number;
  star2Cpm: number;
  star3Cpm: number;
  passAcc: number;
  unlocked: boolean;
  stars: number;
  bestCpm: number;
  bestAcc: number;
}

export interface StageView {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  mode: Mode;
  unlocked: boolean;
  stars: number;
  maxStars: number;
  doneTasks: number;
  tasks: TaskMeta[];
  lesson: Lesson;
}

export interface View {
  stages: StageView[];
  totalStars: number;
  maxStars: number;
  doneTasks: number;
  totalTasks: number;
}

export interface TaskRecord {
  stars: number;
  bestCpm: number;
  bestAcc: number;
  attempts: number;
  lastCpm: number;
  lastAcc: number;
  lastAt: string;
}

export interface HistoryEntry {
  taskId: string;
  cpm: number;
  acc: number;
  stars: number;
  seconds: number;
  chars: number;
  at: string;
}

export interface Settings {
  freeMode: boolean;
  sound: boolean;
  showFinger: boolean;
  showPinyin: boolean;
}

export interface Progress {
  version: number;
  settings: Settings;
  tasks: Record<string, TaskRecord>;
  history: HistoryEntry[];
  idiomSeen: string[];
  totalSeconds: number;
  totalChars: number;
}

export interface ResultInput {
  taskId: string;
  cpm: number;
  acc: number;
  seconds: number;
  errors: number;
  chars: number;
  /** 本次实际练到的成语（随机闯关每次抽题不同，以实际出现的为准） */
  idiomWords?: string[];
}

export interface ResultOut {
  taskId: string;
  stars: number;
  prevStars: number;
  newBest: boolean;
  unlocked: string[];
  progress: Progress;
  view: View;
}

export interface IdiomHit {
  word: string;
  pinyin: string;
  exp: string;
  der: string;
  ex: string;
  common: boolean;
}

export interface IdiomPage {
  total: number;
  common: number;
  items: IdiomHit[];
}
