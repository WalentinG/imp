// Звуки боя: пушка, сталь, шаги, барабан — записи игры; ружьё, лук и копыта — короткий шум, собранный на месте.
const FILES = ['cannon', 'clash', 'steps', 'drum', 'horn', 'victory'] as const;
export type Sound = (typeof FILES)[number] | 'musket' | 'bow' | 'hoofs' | 'thud';

let ctx: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();
export const audio = { on: true };

/** Первое касание будит звук и грузит записи. */
export function wakeSound(): void {
  if (ctx) return;
  try {
    ctx = new AudioContext();
  } catch {
    return;
  }
  for (const name of FILES)
    fetch(`sounds/${name}.mp3`).then((r) => r.arrayBuffer()).then((data) => ctx!.decodeAudioData(data)).then((buffer) => buffers.set(name, buffer)).catch(() => {});
}

/** Шум с затуханием: `tone` — срез фильтра, `long` — секунды. */
function burst(tone: number, long: number, gain: number, kind: BiquadFilterType = 'lowpass'): void {
  const a = ctx!;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * long), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const src = a.createBufferSource(), filter = a.createBiquadFilter(), vol = a.createGain();
  src.buffer = buffer; filter.type = kind; filter.frequency.value = tone; vol.gain.value = gain;
  src.connect(filter).connect(vol).connect(a.destination);
  src.start();
}

export function sound(name: Sound, gain = 1): void {
  if (!ctx || !audio.on) return;
  if (name === 'musket') { burst(2600, 0.22, 0.9 * gain); burst(300, 0.3, 0.7 * gain); return; }
  if (name === 'bow') return burst(3800, 0.16, 0.25 * gain, 'bandpass');
  if (name === 'thud') return burst(180, 0.35, 0.9 * gain);
  if (name === 'hoofs') { for (let i = 0; i < 4; i++) setTimeout(() => burst(420, 0.07, 0.5 * gain), i * 85); return; }
  const buffer = buffers.get(name);
  if (!buffer) return;
  const src = ctx.createBufferSource(), vol = ctx.createGain();
  src.buffer = buffer; vol.gain.value = 0.7 * gain;
  src.connect(vol).connect(ctx.destination);
  src.start();
}
