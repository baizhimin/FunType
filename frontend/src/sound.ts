// 按键音效（WebAudio 合成，不依赖音频文件）
let ctx: AudioContext | null = null;
let enabled = true;
let lastWrongAt = 0;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function ensureCtx(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

/** 播一个短音，delay 为相对当前时间的延迟（秒），多个音符可提前排程 */
function blip(freq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
  const c = ensureCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const start = c.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** 打对：清脆的短“叮”（高音正弦，短促轻快） */
export function clickOk() {
  blip(1568, 0.05, 'sine', 0.08);
  blip(3136, 0.028, 'sine', 0.025);
}

/** 打错：低沉的两声下行“嘟嘟”（与正确音明显区分，连续出错时限频避免叠音刺耳） */
export function clickWrong() {
  const now = performance.now();
  if (now - lastWrongAt < 60) return;
  lastWrongAt = now;
  blip(233, 0.09, 'square', 0.06);
  blip(174, 0.16, 'square', 0.06, 0.075);
}

/** 完成一个分段：两声上行提示 */
export function chime() {
  blip(880, 0.09, 'sine', 0.06);
  blip(1320, 0.14, 'sine', 0.05, 0.08);
}

/** 整个任务完成：三声上行收尾 */
export function finishSound() {
  blip(660, 0.1, 'sine', 0.06);
  blip(880, 0.1, 'sine', 0.06, 0.11);
  blip(1320, 0.2, 'sine', 0.06, 0.22);
}
