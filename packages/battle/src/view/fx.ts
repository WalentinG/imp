// Дым, искры, ядра и всплывающие числа — всё, что живёт доли секунды.
export interface Puff { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; grow: number; color: string }
export interface Word { x: number; y: number; text: string; color: string; age: number; life: number; big: boolean }
export interface Shot { x0: number; y0: number; x1: number; y1: number; age: number; life: number; arc: number; kind: 'ball' | 'bullet' | 'arrow' }

export const fx = { puffs: [] as Puff[], words: [] as Word[], shots: [] as Shot[] };

export function smoke(x: number, y: number, dir: number, amount: number, size = 9): void {
  for (let i = 0; i < amount; i++)
    fx.puffs.push({ x, y, vx: dir * (20 + Math.random() * 50), vy: -8 - Math.random() * 18, age: 0, life: 0.9 + Math.random() * 0.9, size: size * (0.6 + Math.random() * 0.8), grow: 14 + Math.random() * 12, color: '235,232,222' });
}
export function flash(x: number, y: number, size = 10): void {
  fx.puffs.push({ x, y, vx: 0, vy: 0, age: 0, life: 0.12, size, grow: 60, color: '255,236,150' });
}
export function dust(x: number, y: number, color = '120,96,60', amount = 7): void {
  for (let i = 0; i < amount; i++)
    fx.puffs.push({ x: x + Math.random() * 16 - 8, y: y - Math.random() * 20, vx: Math.random() * 60 - 30, vy: -20 - Math.random() * 40, age: 0, life: 0.5 + Math.random() * 0.4, size: 3 + Math.random() * 4, grow: 8, color });
}
export function sparks(x: number, y: number): void {
  for (let i = 0; i < 10; i++)
    fx.puffs.push({ x, y, vx: Math.random() * 240 - 120, vy: Math.random() * 200 - 150, age: 0, life: 0.25 + Math.random() * 0.2, size: 2, grow: 0, color: '255,214,110' });
}
export function word(x: number, y: number, text: string, color: string, big = false): void {
  fx.words.push({ x: Math.min(1360, Math.max(80, x)), y: Math.max(44, y), text, color, age: 0, life: big ? 1.5 : 1.1, big });
}

export function stepFx(dt: number): void {
  for (const p of fx.puffs) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.size += p.grow * dt; }
  for (const w of fx.words) { w.age += dt; w.y -= 26 * dt; }
  for (const s of fx.shots) s.age += dt;
  fx.puffs = fx.puffs.filter((p) => p.age < p.life);
  fx.words = fx.words.filter((w) => w.age < w.life);
  fx.shots = fx.shots.filter((s) => s.age < s.life);
}

export function drawFx(ctx: CanvasRenderingContext2D): void {
  for (const s of fx.shots) {
    const t = s.age / s.life, x = s.x0 + (s.x1 - s.x0) * t, y = s.y0 + (s.y1 - s.y0) * t - Math.sin(t * Math.PI) * s.arc;
    if (s.kind === 'ball') {
      ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(x, s.y0 + (s.y1 - s.y0) * t + 22, 5, 2.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
    } else {
      const back = Math.max(0, t - (s.kind === 'arrow' ? 0.07 : 0.2));
      const bx = s.x0 + (s.x1 - s.x0) * back, by = s.y0 + (s.y1 - s.y0) * back - Math.sin(back * Math.PI) * s.arc;
      ctx.strokeStyle = s.kind === 'arrow' ? '#3a2a14' : '#fff6c8'; ctx.lineWidth = s.kind === 'arrow' ? 2 : 1.6;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
    }
  }
  for (const p of fx.puffs) {
    ctx.fillStyle = `rgba(${p.color},${(1 - p.age / p.life) * 0.75})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.textAlign = 'center';
  for (const w of fx.words) {
    ctx.globalAlpha = Math.min(1, (w.life - w.age) * 3);
    ctx.font = `700 ${w.big ? 26 : 20}px 'Alegreya SC', Alegreya, serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = '#1b0f05'; ctx.strokeText(w.text, w.x, w.y);
    ctx.fillStyle = w.color; ctx.fillText(w.text, w.x, w.y);
  }
  ctx.globalAlpha = 1;
}
