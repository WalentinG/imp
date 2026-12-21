// Звуки — короткие записи из `sounds/` (Pixabay, см. sounds/README.md); только тихие щелчки касаний собираются Web Audio на лету.
// Записи грузятся при первом звуке, все разом (≈0,5 МБ); на iPhone звук оживает от первого касания. Выключатель — в меню (`imp-sound`).
import type { Sound } from './sounds.ts';

const KEY = 'imp-sound';
/** Звуки-записи: имя файла в `sounds/` совпадает с именем звука. */
const RECORDED: readonly Sound[] = ['chop', 'pick', 'hoe', 'hammer', 'rail', 'anvil', 'steps', 'coins', 'quill', 'waves', 'drum', 'clash', 'horn', 'seal', 'peace', 'cannon', 'fanfare', 'victory', 'page', 'factory', 'army', 'market'];
/** Громкость записи: вкладки тише приказов, фанфара победы — во весь голос. */
const LEVEL: Partial<Record<Sound, number>> = { page: 0.5, factory: 0.45, army: 0.5, market: 0.45, steps: 0.7, victory: 1 };

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
const buffers = new Map<Sound, AudioBuffer>();
let loading: Promise<unknown> | null = null;
const last = new Map<Sound, number>();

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
    out.gain.value = 0.6;
    out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  return ctx;
}

/** Safari открывает звук, только если в самом касании что-то зазвучало: пустой отсчёт на первое касание страницы, и сразу загрузка записей. */
function unlock(): void {
  if (!soundOn()) return;
  const a = audio();
  if (!a) return;
  const src = a.createBufferSource();
  src.buffer = a.createBuffer(1, 1, a.sampleRate);
  src.connect(a.destination);
  src.start(0);
  void load(a);
  for (const type of ['pointerdown', 'keydown', 'touchend'] as const) removeEventListener(type, unlock, true);
}
if (typeof addEventListener === 'function') for (const type of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(type, unlock, true);

function load(a: AudioContext): Promise<unknown> {
  return (loading ??= Promise.all(RECORDED.map(async (name) => {
    try {
      const data = await (await fetch(`sounds/${name}.mp3`)).arrayBuffer();
      buffers.set(name, await a.decodeAudioData(data));
    } catch { /* нет файла — звук промолчит */ }
  })));
}

/** Тихий щелчок касания: тон, скользящий от `from` к `to`. */
function tone(a: AudioContext, at: number, from: number, to: number, end: number, peak: number): void {
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + end);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + end);
  osc.connect(g).connect(out!);
  osc.start(at);
  osc.stop(at + end + 0.02);
}

const CLICKS: Partial<Record<Sound, (a: AudioContext, t: number) => void>> = {
  tick: (a, t) => tone(a, t, 900, 620, 0.035, 0.2),
  nope: (a, t) => (tone(a, t, 233, 196, 0.12, 0.3), tone(a, t + 0.11, 175, 165, 0.18, 0.28)),
  cancel: (a, t) => tone(a, t, 320, 190, 0.07, 0.3),
  sleep: (a, t) => (tone(a, t, 523, 520, 0.3, 0.2), tone(a, t + 0.16, 392, 390, 0.4, 0.2)),
  wake: (a, t) => (tone(a, t, 392, 390, 0.25, 0.2), tone(a, t + 0.12, 587, 585, 0.35, 0.2)),
};

function start(a: AudioContext, sound: Sound, when: number): void {
  const click = CLICKS[sound];
  if (click) return click(a, when);
  const buffer = buffers.get(sound);
  if (!buffer) return;
  const src = a.createBufferSource();
  const g = a.createGain();
  src.buffer = buffer;
  g.gain.value = LEVEL[sound] ?? 0.8;
  src.connect(g).connect(out!);
  src.start(when);
}

/** Сыграть звук; выключен, нет Web Audio — тишина. `delay` — через сколько секунд. Первый звук ждёт, пока записи загрузятся. */
export function play(sound: Sound | null, delay = 0): void {
  if (!sound || !soundOn()) return;
  const a = audio();
  if (!a) return;
  // Тот же звук чаще раза в 0,12 с не повторяется: быстрые касания не трещат.
  const when = a.currentTime + delay;
  if (when - (last.get(sound) ?? -1) < 0.12) return;
  last.set(sound, when);
  if (CLICKS[sound] || buffers.has(sound)) return start(a, sound, when + 0.01);
  const asked = a.currentTime;
  void load(a).then(() => (a.state !== 'running' && void a.resume().catch(() => {}), start(a, sound, Math.max(a.currentTime + 0.01, asked + delay))));
}
