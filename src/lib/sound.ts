// 声音和震动。声音是用代码合成的，很轻；手机静音时不响；可以在"我的"里关掉。
let AC: AudioContext | null = null;
let soundOn = true;
export function setSoundOn(on: boolean): void { soundOn = on; }

function ac(): AudioContext | null {
  if (!AC) {
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      AC = Ctor ? new Ctor() : null;
    } catch {
      AC = null;
    }
  }
  if (AC && AC.state === 'suspended') void AC.resume();
  return AC;
}

function tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', when = 0): void {
  const c = ac();
  if (!c || !soundOn) return;
  const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, f0: number, f1: number, q = 1): void {
  const c = ac();
  if (!c || !soundOn) return;
  const t = c.currentTime, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf;
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(c.destination);
  s.start(t);
}

export const SFX = {
  tick: () => tone(1900, 1300, 0.045, 0.05, 'triangle'),
  untick: () => tone(900, 700, 0.04, 0.035, 'triangle'),
  thump: () => { tone(150, 46, 0.19, 0.55); noise(0.05, 0.22, 900, 300, 0.7); },
  whoosh: () => noise(0.34, 0.13, 500, 2600, 1.2),
  chime: () => { tone(880, 880, 0.22, 0.05); tone(1318.5, 1318.5, 0.3, 0.045, 'sine', 0.09); },
  sheet: () => noise(0.12, 0.03, 300, 900, 0.8)
};

/** 震动。安卓有正式接口；iPhone 的网页 app 没有，这里借系统开关控件试一下，新系统上可能已经不管用 */
export function haptic(n = 1): void {
  if ('vibrate' in navigator) { navigator.vibrate(n > 1 ? [22, 40, 14] : 12); return; }
  try {
    const label = document.getElementById('haptic-label');
    for (let i = 0; i < n; i++) setTimeout(() => label?.click(), i * 70);
  } catch {
    // 没有就算了
  }
}
