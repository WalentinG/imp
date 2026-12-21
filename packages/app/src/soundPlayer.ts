// Звуки собираются Web Audio на лету: файлов нет, грузить нечего. Звук включён, пока игрок не выключит его в меню (`imp-sound`).
// На iPhone звук оживает от первого касания: приказ всегда отдают касанием, поэтому отдельной кнопки не нужно.
import type { Sound } from './sounds.ts';

const KEY = 'imp-sound';
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let hiss: AudioBuffer | null = null;
/** Громкость звука, который сейчас собирается: узкий шум тише тона, поэтому звуки выровнены на слух. */
let level = 1;
const last = new Map<Sound, number>();
const LEVEL: Partial<Record<Sound, number>> = { tick: 3, cannon: 1, dawn: 1.5, victory: 2, hoe: 4, steps: 5, quill: 8, waves: 4, coins: 2, page: 4, fanfare: 3, sleep: 2, wake: 2, peace: 1.5, anvil: 1.3 };

export const soundOn = (): boolean => {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
};
export function setSoundOn(on: boolean): void {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* запись недоступна — звук до перезагрузки */ }
}

function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    out = ctx.createGain();
    out.gain.value = 0.35;
    out.connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Огибающая: быстрый подъём за `rise`, спад до тишины к `end`. */
function envelope(a: AudioContext, at: number, rise: number, end: number, peak: number): GainNode {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak * level, at + rise);
  g.gain.exponentialRampToValueAtTime(0.0001, at + end);
  g.connect(out!);
  return g;
}

/** Тон: частота `from` скользит к `to`. */
function tone(a: AudioContext, at: number, from: number, end: number, peak: number, type: OscillatorType = 'sine', to = from, rise = 0.005): void {
  const osc = a.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + end);
  osc.connect(envelope(a, at, rise, end, peak));
  osc.start(at);
  osc.stop(at + end + 0.02);
}

/** Шум через фильтр; `sweep` — куда фильтр уходит к концу. */
function noise(a: AudioContext, at: number, end: number, peak: number, kind: BiquadFilterType, freq: number, q = 1, rise = 0.003, sweep = freq): void {
  const src = a.createBufferSource();
  src.buffer = hiss;
  const f = a.createBiquadFilter();
  f.type = kind;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, at);
  if (sweep !== freq) f.frequency.exponentialRampToValueAtTime(sweep, at + end);
  src.connect(f).connect(envelope(a, at, rise, end, peak));
  src.start(at, Math.random() * 0.5);
  src.stop(at + end + 0.02);
}

const jitter = (x: number): number => x * (0.94 + Math.random() * 0.12);
/** Металл: несколько негармоничных тонов разом. */
const ring = (a: AudioContext, at: number, base: number, end: number, peak: number): void =>
  [1, 1.58, 2.27, 3.1].forEach((k, i) => tone(a, at, jitter(base * k), end / (1 + i * 0.4), peak / (1 + i)));

const RECIPES: Readonly<Record<Sound, (a: AudioContext, t: number) => void>> = {
  chop: (a, t) => [0, 0.3, 0.6].forEach((d) => (noise(a, t + d, 0.09, 0.9, 'bandpass', jitter(950), 1.2), tone(a, t + d, jitter(150), 0.13, 0.7, 'sine', 70))),
  pick: (a, t) => [0, 0.38, 0.76].forEach((d) => (ring(a, t + d, jitter(1900), 0.28, 0.22), noise(a, t + d, 0.035, 0.5, 'highpass', 2500), tone(a, t + d, 110, 0.08, 0.4, 'sine', 60))),
  hoe: (a, t) => [0, 0.36].forEach((d) => noise(a, t + d, 0.24, 0.55, 'bandpass', jitter(500), 0.8, 0.06, 1400)),
  hammer: (a, t) => [0, 0.22, 0.44].forEach((d) => (tone(a, t + d, jitter(240), 0.09, 0.6, 'triangle', 110), noise(a, t + d, 0.04, 0.45, 'bandpass', 1800, 1.5))),
  rail: (a, t) => [0, 0.3].forEach((d) => (ring(a, t + d, jitter(1150), 0.4, 0.25), tone(a, t + d, 160, 0.08, 0.4, 'sine', 80))),
  anvil: (a, t) => [0, 0.25].forEach((d) => ring(a, t + d, jitter(1500), 0.5, 0.2)),
  steps: (a, t) => [0, 0.17, 0.34, 0.51].forEach((d) => noise(a, t + d, 0.07, 0.7, 'lowpass', jitter(420), 1, 0.004)),
  coins: (a, t) => [0, 0.07, 0.15, 0.24].forEach((d) => ring(a, t + d, 3200 + Math.random() * 1600, 0.14, 0.12)),
  quill: (a, t) => [0, 0.14, 0.26].forEach((d) => noise(a, t + d, 0.1, 0.18, 'bandpass', jitter(4200), 6, 0.02, 5200)),
  waves: (a, t) => {
    noise(a, t, 1.3, 0.5, 'lowpass', 280, 0.7, 0.45, 1100);
    noise(a, t + 0.55, 1.2, 0.35, 'lowpass', 350, 0.7, 0.4, 900);
    tone(a, t + 0.2, 180, 0.5, 0.05, 'sawtooth', 150, 0.15);
  },
  drum: (a, t) => [0, 0.13, 0.26, 0.52].forEach((d, i) => (noise(a, t + d, 0.08, i === 3 ? 0.7 : 0.45, 'highpass', 1400), tone(a, t + d, 190, 0.1, 0.5, 'triangle', 120))),
  clash: (a, t) => {
    [0, 0.2].forEach((d) => (ring(a, t + d, jitter(2400), 0.32, 0.25), noise(a, t + d, 0.06, 0.6, 'highpass', 3000)));
    tone(a, t + 0.4, 90, 0.4, 0.8, 'sine', 45);
  },
  horn: (a, t) => {
    tone(a, t, 220, 0.5, 0.18, 'sawtooth', 220, 0.08);
    tone(a, t + 0.45, 330, 0.8, 0.18, 'sawtooth', 330, 0.08);
    tone(a, t + 0.45, 70, 0.6, 0.6, 'sine', 40);
  },
  seal: (a, t) => {
    noise(a, t, 0.25, 0.2, 'bandpass', 3000, 0.8, 0.05, 5000);
    tone(a, t + 0.3, 130, 0.16, 0.8, 'sine', 60);
    noise(a, t + 0.3, 0.05, 0.5, 'lowpass', 900);
  },
  peace: (a, t) => [523, 659, 784].forEach((f, i) => tone(a, t + i * 0.12, f, 0.9, 0.16, 'triangle')),
  sleep: (a, t) => [523, 392].forEach((f, i) => tone(a, t + i * 0.16, f, 0.4, 0.14, 'triangle')),
  wake: (a, t) => [392, 587].forEach((f, i) => tone(a, t + i * 0.12, f, 0.35, 0.14, 'triangle')),
  cancel: (a, t) => tone(a, t, 320, 0.07, 0.3, 'triangle', 190),
  bell: (a, t) => [[0.5, 3, 0.25], [1, 2.4, 0.3], [1.19, 1.6, 0.15], [1.5, 1.4, 0.12], [2, 1.2, 0.12], [2.74, 0.8, 0.06]].forEach(([k, end, peak]) => tone(a, t, 392 * k!, end!, peak!)),
  fanfare: (a, t) => [523, 659, 784, 1047].forEach((f, i) => tone(a, t + i * 0.14, f, i === 3 ? 0.7 : 0.18, 0.12, 'sawtooth', f, 0.02)),
  page: (a, t) => noise(a, t, 0.18, 0.15, 'bandpass', 1800, 0.9, 0.04, 4200),
  tick: (a, t) => (tone(a, t, 900, 0.035, 0.12, 'triangle', 620), noise(a, t, 0.015, 0.08, 'bandpass', 2600, 2)),
  nope: (a, t) => (tone(a, t, 233, 0.12, 0.22, 'sine', 196), tone(a, t + 0.11, 175, 0.18, 0.2, 'sine', 165)),
  dawn: (a, t) => [392, 494, 587, 784].forEach((f, i) => tone(a, t + i * 0.09, f, 1.3 - i * 0.15, 0.1, 'triangle')),
  cannon: (a, t) => [0, 0.55].forEach((d) => (noise(a, t + d, 0.9, 0.9, 'lowpass', jitter(220), 0.8, 0.01, 90), tone(a, t + d, 62, 0.7, 0.5, 'sine', 34))),
  victory: (a, t) => {
    [523, 659, 784].forEach((f, i) => tone(a, t + i * 0.16, f, 0.2, 0.12, 'triangle', f, 0.02));
    [523, 659, 784, 1047].forEach((f) => (tone(a, t + 0.5, f, 1.6, 0.1, 'triangle', f, 0.03), tone(a, t + 0.5, f, 1.2, 0.025, 'sawtooth', f, 0.05)));
  },
  defeat: (a, t) => {
    [440, 349, 294].forEach((f, i) => tone(a, t + i * 0.5, f, 0.8, 0.13, 'triangle', f, 0.05));
    tone(a, t, 73, 2.2, 0.25, 'sine', 73, 0.3);
  },
};

/** Сыграть звук; выключен, нет Web Audio — тишина. `delay` — через сколько секунд. */
export function play(sound: Sound | null, delay = 0): void {
  if (!sound || !soundOn()) return;
  const a = audio();
  if (!a) return;
  // Тот же звук чаще раза в 0,12 с не повторяется: быстрые касания не трещат.
  const when = a.currentTime + delay;
  if (when - (last.get(sound) ?? -1) < 0.12) return;
  last.set(sound, when);
  level = LEVEL[sound] ?? 1;
  RECIPES[sound](a, a.currentTime + 0.01 + delay);
}
