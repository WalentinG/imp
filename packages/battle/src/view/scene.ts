// Полотно боя: рисует поле каждый кадр и проигрывает случившееся как кино.
import { col, green, isArtillery, isCavalry, specOf, type Battle, type Fate, type Ground, type Happening } from '../core/index.ts';
import { artOf, gunArt, image, tall } from './art.ts';
import { drawFx, dust, flash, fx, smoke, sparks, stepFx, word } from './fx.ts';
import { paintGround } from './ground.ts';
import { DX, DY, FIELD, center, type Point } from './layout.ts';
import { sound } from './sound.ts';

/** Полк, каким его сейчас видно: бой уже ушёл вперёд, кино догоняет. */
interface Shown { x: number; y: number; dx: number; dy: number; red: number; gray: number; fate: Fate; alpha: number; tilt: number; hurt: number; face: number }

export interface Marks {
  selected: number | null;
  /** Клетки хода: true — под огнём врага. */
  dots: Map<number, boolean>;
  /** Кого можно ударить выбранным. */
  targets: Map<number, 'fire' | 'melee'>;
  /** Стены, по которым может бить выбранная артиллерия. */
  shell: Set<number>;
  /** Куда достаёт огонь выбранного с его клетки. */
  range: Set<number>;
  hover: number;
  zone: number[];
}

export interface Scene {
  readonly marks: Marks;
  speed: number;
  play(happenings: readonly Happening[]): Promise<void>;
  sync(): void;
  banner(text: string, sub?: string): void;
  /** Полк, по фигуре которого пришлось касание; ближний к зрителю — первым. */
  unitUnder(x: number, y: number): number | null;
  stop(): void;
}

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function makeScene(canvas: HTMLCanvasElement, b: Battle, colors: readonly [string, string], seed: number, golden: boolean): Scene {
  const ctx = canvas.getContext('2d')!;
  canvas.width = FIELD.w; canvas.height = FIELD.h;
  const ground = paintGround(b, seed, golden);
  const shown = new Map<number, Shown>();
  const land: Ground[] = [...b.ground];
  const marks: Marks = { selected: null, dots: new Map(), targets: new Map(), shell: new Set(), range: new Set(), hover: -1, zone: [] };
  let flag: { text: string; sub: string; age: number } | null = null;
  let shake = 0, alive = true, clock = 0;
  const scene: Scene = { marks, speed: 1, play, sync, unitUnder, banner: (text, sub = '') => { flag = { text, sub, age: 0 }; }, stop: () => { alive = false; } };

  function unitUnder(x: number, y: number): number | null {
    let best: number | null = null, low = -Infinity;
    for (const u of b.units) {
      const s = shown.get(u.id)!;
      if (s.alpha < 0.5) continue;
      const img = image(u.gun ? gunArt(b.guns) : artOf(u.kind));
      const h = tall(u.gun ? 'culverin' : u.kind), w = Math.max(44, img ? (h * img.naturalWidth) / img.naturalHeight : 44);
      if (Math.abs(x - s.x) <= w / 2 && y >= s.y - h + 4 && y <= s.y + 20 && s.y > low) [best, low] = [u.id, s.y];
    }
    return best;
  }

  function sync(): void {
    for (const u of b.units) {
      const p = center(u.at);
      const gone = u.fate !== 'ok' && u.fate !== 'broken';
      shown.set(u.id, { x: p.x, y: p.y, dx: 0, dy: 0, red: u.red, gray: u.gray, fate: u.fate, alpha: gone ? 0 : 1, tilt: 0, hurt: 0, face: u.side === 0 ? 1 : -1 });
    }
    b.ground.forEach((g, i) => { land[i] = g; });
  }
  sync();

  /** Плавное изменение за `ms` с учётом скорости. */
  function tween(ms: number, step: (t: number) => void): Promise<void> {
    return new Promise((done) => {
      const start = performance.now(), long = ms / scene.speed;
      const tick = (): void => {
        const t = Math.min(1, (performance.now() - start) / long);
        step(t);
        if (t < 1 && alive) requestAnimationFrame(tick); else done();
      };
      tick();
    });
  }
  const pause = (ms: number): Promise<void> => wait(ms / scene.speed);

  const muzzle = (id: number): Point => {
    const s = shown.get(id)!, u = b.units[id]!;
    return { x: s.x + s.face * 30, y: s.y - tall(u.gun ? 'culverin' : u.kind) * (isArtillery(specOf(b, u)) ? 0.45 : 0.62) };
  };

  async function walk(id: number, path: readonly number[], run: boolean): Promise<void> {
    const s = shown.get(id)!, u = b.units[id]!;
    const fast = isCavalry(specOf(b, u)) || run;
    sound(isCavalry(specOf(b, u)) ? 'hoofs' : 'steps', 0.5);
    for (const cell of path) {
      const from = { x: s.x, y: s.y }, to = center(cell);
      if (Math.abs(to.x - from.x) > 2) s.face = Math.sign(to.x - from.x);
      await tween(fast ? 70 : 105, (t) => { s.x = from.x + (to.x - from.x) * t; s.y = from.y + (to.y - from.y) * t; s.dy = -Math.abs(Math.sin(t * Math.PI)) * (fast ? 5 : 3); });
    }
    s.dy = 0;
    if (u.fate === 'ok' || s.fate === 'ok') s.face = u.side === 0 ? 1 : -1;
  }

  function hit(id: number, amount: number, luck = 0): void {
    const s = shown.get(id)!, u = b.units[id]!;
    s.hurt = 1;
    s.red = Math.min(100, s.red + amount);
    s.gray = Math.min(100 - s.red, s.gray + Math.floor((amount * (4 - u.medals)) / 4));
    dust(s.x, s.y - 30, '150,30,20', 5);
    word(s.x, s.y - tall(u.kind) - 4, `−${amount}`, luck > 0 ? '#ffd24a' : luck < 0 ? '#d8d2c2' : '#ff5a3c', luck > 0);
    if (luck > 0) word(s.x, s.y - tall(u.kind) - 28, 'метко!', '#ffd24a');
  }

  async function fire(h: Extract<Happening, { type: 'fire' }>): Promise<void> {
    const u = b.units[h.unit]!, spec = specOf(b, u), s = shown.get(h.unit)!, t = shown.get(h.target)!;
    s.face = Math.sign(t.x - s.x) || s.face;
    const from = muzzle(h.unit), to = { x: t.x, y: t.y - 34 };
    const cannon = isArtillery(spec), bow = spec.arm === 'archers';
    if (h.chance) word(s.x, s.y - tall(u.kind) - 6, 'встречный огонь', '#fff3c4');
    if (cannon) { sound('cannon'); flash(from.x, from.y, 16); smoke(from.x, from.y, s.face, 14, 13); shake = 5; }
    else if (bow) sound('bow');
    else { sound('musket'); flash(from.x, from.y, 8); smoke(from.x, from.y, s.face, 6, 7); }
    const far = Math.hypot(to.x - from.x, to.y - from.y);
    const life = (cannon ? 0.16 + far / 2200 : bow ? 0.22 + far / 1500 : 0.09) / scene.speed;
    fx.shots.push({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, age: 0, life, arc: cannon ? far * 0.09 : bow ? far * 0.2 : 0, kind: cannon ? 'ball' : bow ? 'arrow' : 'bullet' });
    await tween(140, (k) => { s.dx = -s.face * 5 * Math.sin(k * Math.PI); });
    await wait(Math.max(0, life * 1000 - 140 / scene.speed));
    if (cannon) { dust(to.x, t.y, '120,96,60', 12); sound('thud', 0.5); }
    hit(h.target, h.hit, h.luck);
    await pause(260);
    if (shown.get(h.unit)!.fate === 'ok') s.face = u.side === 0 ? 1 : -1;
  }

  async function melee(h: Extract<Happening, { type: 'melee' }>): Promise<void> {
    const u = b.units[h.unit]!, s = shown.get(h.unit)!, t = shown.get(h.target)!;
    s.face = Math.sign(t.x - s.x) || s.face;
    const gap = { x: (t.x - s.x) * 0.55, y: (t.y - s.y) * 0.55 };
    if (h.charge) word(s.x, s.y - tall(u.kind) - 6, 'с разгона!', '#ffd24a');
    await tween(150, (k) => { s.dx = gap.x * k; s.dy = gap.y * k; });
    sound('clash');
    sparks(s.x + gap.x + s.face * 18, s.y + gap.y - 40);
    hit(h.target, h.hit);
    if (h.back) { await pause(120); sparks(s.x + gap.x + s.face * 10, s.y + gap.y - 46); hit(h.unit, h.back); }
    await tween(200, (k) => { s.dx = gap.x * (1 - k); s.dy = gap.y * (1 - k); });
    await pause(200);
    s.face = u.side === 0 ? 1 : -1;
  }

  async function fate(h: Extract<Happening, { type: 'fate' }>): Promise<void> {
    const s = shown.get(h.unit)!, u = b.units[h.unit]!;
    s.fate = h.fate;
    const top = s.y - tall(u.kind) - 6;
    if (h.fate === 'broken') { word(s.x, top, 'бегут!', '#ffffff', true); s.face = u.side === 0 ? -1 : 1; await pause(350); return; }
    if (h.fate === 'dead') {
      word(s.x, top, u.gun ? 'пушка разбита' : 'полк погиб', '#ff5a3c', true);
      if (u.gun) { smoke(s.x, s.y - 20, 0, 14, 12); sound('thud'); }
      await tween(520, (k) => { s.tilt = k * 1.3 * -s.face; s.alpha = 1 - k; });
    } else {
      if (h.fate === 'captured') word(s.x, top, 'сдаются', '#ffffff', true);
      await tween(380, (k) => { s.alpha = 1 - k; });
    }
    s.alpha = 0;
  }

  async function play(happenings: readonly Happening[]): Promise<void> {
    for (const h of happenings) {
      if (!alive) return;
      if (h.type === 'move') await walk(h.unit, h.path, false);
      else if (h.type === 'flee') await walk(h.unit, h.path, true);
      else if (h.type === 'fire') await fire(h);
      else if (h.type === 'melee') await melee(h);
      else if (h.type === 'fate') await fate(h);
      else if (h.type === 'shell') {
        const s = shown.get(h.unit)!, from = muzzle(h.unit), to = center(h.cell);
        sound('cannon'); flash(from.x, from.y, 16); smoke(from.x, from.y, s.face, 14, 13); shake = 5;
        const life = 0.3 / scene.speed;
        fx.shots.push({ x0: from.x, y0: from.y, x1: to.x, y1: to.y - 24, age: 0, life, arc: 40, kind: 'ball' });
        await wait(life * 1000);
        dust(to.x, to.y - 10, '110,84,50', 14); sound('thud', 0.7);
        word(to.x, to.y - 56, `стена −${h.hit}`, '#f0e0b8');
        await pause(300);
      } else if (h.type === 'breach') {
        for (const cell of h.cells) { land[cell] = 'breach'; const p = center(cell); dust(p.x, p.y - 10, '110,84,50', 22); smoke(p.x, p.y - 20, 0, 8, 12); }
        sound('thud'); shake = 8;
        word(center(h.cells[0]!).x, center(h.cells[0]!).y - 70, 'пролом!', '#ffd24a', true);
        await pause(450);
      } else if (h.type === 'rally') {
        const s = shown.get(h.unit)!;
        sound('horn', 0.6);
        word(s.x, s.y - 104, 'сомкнуть ряды!', '#ffd24a', true);
        for (const x of h.healed) { const o = shown.get(x.unit)!; o.gray = Math.max(0, o.gray - x.by); o.fate = b.units[x.unit]!.fate === 'broken' ? 'broken' : 'ok'; o.face = b.units[x.unit]!.side === 0 ? 1 : -1; word(o.x, o.y - 80, `дух +${x.by}`, '#9be36a'); }
        await pause(600);
      }
    }
  }

  // ——— рисование ———

  function plate(u: Battle['units'][number], s: Shown): void {
    const x = Math.round(s.x - 27), y = Math.round(s.y + 9);
    ctx.fillStyle = colors[u.side]; ctx.fillRect(x, y - 2, 12, 10);
    ctx.lineWidth = 2; ctx.strokeStyle = u.reserved > 0 && s.fate === 'ok' ? '#fff' : '#201408'; ctx.strokeRect(x, y - 2, 12, 10);
    const w = 38, bx = x + 16;
    ctx.fillStyle = '#201408'; ctx.fillRect(bx - 1, y, w + 2, 7);
    const g = Math.max(0, 100 - s.red - s.gray);
    ctx.fillStyle = '#35c234'; ctx.fillRect(bx, y + 1, (w * g) / 100, 5);
    ctx.fillStyle = '#a9aaa2'; ctx.fillRect(bx + (w * g) / 100, y + 1, (w * s.gray) / 100, 5);
    ctx.fillStyle = '#d0281e'; ctx.fillRect(bx + (w * (g + s.gray)) / 100, y + 1, (w * s.red) / 100, 5);
    for (let m = 0; m < u.medals; m++) { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(bx + 4 + m * 8, y + 12, 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#6b4a08'; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function figure(u: Battle['units'][number], s: Shown): void {
    const img = image(u.gun ? gunArt(b.guns) : artOf(u.kind));
    const h = tall(u.gun ? 'culverin' : u.kind), w = img ? (h * img.naturalWidth) / img.naturalHeight : 40;
    const x = s.x + s.dx, y = s.y + s.dy;
    ctx.save();
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = '#0000004d'; ctx.beginPath(); ctx.ellipse(s.x + s.dx, s.y + 2, Math.min(44, w * 0.42), 8, 0, 0, 7); ctx.fill();
    if (marks.selected === u.id) {
      const pulse = 0.6 + 0.4 * Math.sin(clock * 5);
      ctx.strokeStyle = `rgba(255,214,90,${pulse})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(s.x, s.y + 2, 36, 12, 0, 0, 7); ctx.stroke();
    }
    ctx.translate(x, y + 6); ctx.rotate(s.tilt); ctx.scale(s.face, 1);
    if (s.fate === 'broken') ctx.filter = 'grayscale(0.7) brightness(1.1)';
    else if (s.hurt > 0) ctx.filter = `brightness(${1 + s.hurt}) sepia(${s.hurt}) saturate(${1 + 3 * s.hurt}) hue-rotate(-30deg)`;
    if (img) ctx.drawImage(img, -w / 2, -h, w, h);
    else { ctx.fillStyle = colors[u.side]; ctx.fillRect(-14, -h, 28, h); }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = s.alpha;
    if (u.kind === 'general') banner(x, y - h - 2, colors[u.side]);
    if (marks.selected === u.id) {
      // Золотая стрелка над выбранным: его видно и в тесном строю.
      const top = y - h - 16 + Math.sin(clock * 5) * 3;
      ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = '#3a2208'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 9, top - 10); ctx.lineTo(x + 9, top - 10); ctx.lineTo(x, top + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (s.fate === 'broken') whiteFlag(x + 14, y - h + 6);
    const mark = marks.targets.get(u.id);
    if (mark) target(s.x, s.y - h * 0.5, mark);
    plate(u, s);
    ctx.restore();
  }

  function banner(x: number, y: number, color: string): void {
    ctx.strokeStyle = '#3a2208'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x, y - 14); ctx.stroke();
    const wave = Math.sin(clock * 4) * 2;
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 20, y - 11 + wave); ctx.lineTo(x + 14, y - 5 + wave); ctx.lineTo(x + 20, y + wave); ctx.lineTo(x, y - 1); ctx.fill();
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function whiteFlag(x: number, y: number): void {
    ctx.strokeStyle = '#3a2208'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x, y - 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 8, 14, 9);
  }
  function target(x: number, y: number, kind: 'fire' | 'melee'): void {
    const k = 1 + 0.08 * Math.sin(clock * 6);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.lineWidth = 5; ctx.strokeStyle = '#1b0f05cc';
    for (const [color, width] of [['#1b0f05cc', 5], [kind === 'fire' ? '#ffd24a' : '#ff6a4a', 2.4]] as const) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      if (kind === 'fire') { ctx.arc(0, 0, 13, 0, 7); ctx.moveTo(-19, 0); ctx.lineTo(-7, 0); ctx.moveTo(7, 0); ctx.lineTo(19, 0); ctx.moveTo(0, -19); ctx.lineTo(0, -7); ctx.moveTo(0, 7); ctx.lineTo(0, 19); }
      else { ctx.moveTo(-13, -13); ctx.lineTo(13, 13); ctx.moveTo(13, -13); ctx.lineTo(-13, 13); ctx.moveTo(-15, 6); ctx.lineTo(-6, 15); ctx.moveTo(15, 6); ctx.lineTo(6, 15); }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Кусок стены от этой клетки к следующей вниз: частокол у деревянного форта, кладка у каменного. */
  function wallPiece(cell: number): void {
    const a = center(cell), next = cell + b.w, last = next >= b.w * b.h;
    const c = last ? { x: a.x + (Math.floor(cell / b.w) % 2 ? -DX / 2 : DX / 2), y: a.y + DY } : center(next);
    const start = Math.floor(cell / b.w) === 0 ? { x: a.x - (c.x - a.x), y: a.y - DY } : a;
    const n = Math.max(4, Math.round(Math.hypot(c.x - start.x, c.y - start.y) / 9));
    const cracked = b.wallHp[cell]! < 30 && land[cell] === 'wall';
    for (let i = 0; i < n; i++) {
      const t = i / n, x = start.x + (c.x - start.x) * t, y = start.y + (c.y - start.y) * t;
      if (b.fort === 1) {
        const h = 40 + ((cell * 7 + i * 13) % 7);
        ctx.fillStyle = i % 2 ? '#7a5a34' : '#8d6a3e';
        ctx.beginPath(); ctx.moveTo(x - 5, y + 6); ctx.lineTo(x - 5, y - h + 7); ctx.lineTo(x, y - h); ctx.lineTo(x + 5, y - h + 7); ctx.lineTo(x + 5, y + 6); ctx.fill();
        ctx.fillStyle = '#0000002e'; ctx.fillRect(x + 2, y - h + 7, 3, h - 1);
        ctx.fillStyle = '#c9a877'; ctx.beginPath(); ctx.moveTo(x - 5, y - h + 7); ctx.lineTo(x, y - h); ctx.lineTo(x + 1, y - h + 7); ctx.fill();
      } else {
        const h = b.fort === 2 ? 40 : 48, up = i % 2 ? 6 : 0;
        ctx.fillStyle = (i + cell) % 3 ? '#9b978c' : '#89857a';
        ctx.fillRect(x - 5.5, y - h - up, 11, h + 6 + up);
        ctx.fillStyle = '#c6c2b5'; ctx.fillRect(x - 5.5, y - h - up, 11, 3);
        ctx.fillStyle = '#0000002a'; ctx.fillRect(x + 2.5, y - h - up + 3, 3, h + 3 + up);
        if ((i + cell) % 2) { ctx.fillStyle = '#5f5b52'; ctx.fillRect(x - 5.5, y - h * 0.55, 11, 1.5); }
      }
      if (cracked && i % 3 === 1) { ctx.strokeStyle = '#201408'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 3, y - 34); ctx.lineTo(x + 2, y - 22); ctx.lineTo(x - 2, y - 10); ctx.stroke(); }
    }
  }
  function rubble(cell: number): void {
    const p = center(cell);
    for (let i = 0; i < 9; i++) {
      const x = p.x + (((cell * 31 + i * 47) % 60) - 30), y = p.y + (((cell * 17 + i * 29) % 26) - 10), turn = ((cell + i * 5) % 9) / 3;
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
      ctx.fillStyle = b.fort === 1 ? (i % 2 ? '#7a5a34' : '#5f4526') : i % 2 ? '#9b978c' : '#77736a';
      if (b.fort === 1) ctx.fillRect(-14, -3, 28, 6); else ctx.fillRect(-7, -5, 14, 10);
      ctx.restore();
    }
  }

  function dot(cell: number, risk: boolean, big = false): void {
    const p = center(cell);
    ctx.fillStyle = '#10200acc'; ctx.beginPath(); ctx.arc(p.x, p.y + 1, big ? 7.5 : 6, 0, 7); ctx.fill();
    ctx.fillStyle = risk ? '#ff4a32' : '#8dff5a'; ctx.beginPath(); ctx.arc(p.x, p.y, big ? 5.5 : 4, 0, 7); ctx.fill();
  }

  function brackets(cell: number): void {
    const p = center(cell), w = 34, h = 26, k = 9;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { ctx.moveTo(p.x + sx * w, p.y - 14 + sy * (h - k)); ctx.lineTo(p.x + sx * w, p.y - 14 + sy * h); ctx.lineTo(p.x + sx * (w - k), p.y - 14 + sy * h); }
    ctx.stroke();
  }

  let before = performance.now();
  function frame(now: number): void {
    if (!alive) return;
    const dt = Math.min(0.05, (now - before) / 1000) * scene.speed;
    before = now; clock += dt;
    stepFx(dt);
    for (const s of shown.values()) s.hurt = Math.max(0, s.hurt - dt * 3);
    ctx.save();
    if (shake > 0.3) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.85; }
    ctx.drawImage(ground, 0, 0);
    for (const cell of marks.range) {
      const p = center(cell);
      ctx.fillStyle = '#ffe98a2e'; ctx.beginPath(); ctx.ellipse(p.x, p.y, DX * 0.5, DY * 0.56, 0, 0, 7); ctx.fill();
    }
    for (const cell of marks.zone) dot(cell, false);
    for (const [cell, risk] of marks.dots) dot(cell, risk, cell === marks.hover);
    land.forEach((g, cell) => { if (g === 'breach') rubble(cell); });
    if (marks.hover >= 0) brackets(marks.hover);
    // По рядам сверху вниз: стена и полки заслоняют друг друга как положено.
    const rows: (() => void)[][] = Array.from({ length: b.h + 1 }, () => []);
    land.forEach((g, cell) => { if (g === 'wall' && !b.units.some((u) => u.gun && u.at === cell)) rows[Math.floor(cell / b.w)]!.push(() => wallPiece(cell)); });
    for (const u of [...b.units].sort((a, c) => shown.get(a.id)!.y - shown.get(c.id)!.y)) {
      const s = shown.get(u.id)!;
      if (s.alpha > 0.01) rows[Math.min(b.h, Math.max(0, Math.round((s.y - center(0).y) / DY)))]!.push(() => figure(u, s));
    }
    for (const row of rows) for (const draw of row) draw();
    for (const cell of marks.shell) if (cell === marks.hover) target(center(cell).x, center(cell).y - 24, 'fire');
    drawFx(ctx);
    if (flag) {
      flag.age += dt;
      const a = Math.min(1, flag.age * 4, (1.6 - flag.age) * 3);
      if (a <= 0) flag = null;
      else {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#1b0f05b0'; ctx.fillRect(0, FIELD.h / 2 - 54, FIELD.w, 96);
        ctx.fillStyle = '#c8922f'; ctx.fillRect(0, FIELD.h / 2 - 54, FIELD.w, 3); ctx.fillRect(0, FIELD.h / 2 + 39, FIELD.w, 3);
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffe3a0';
        ctx.font = `700 44px 'Alegreya SC', Alegreya, serif`; ctx.fillText(flag.text, FIELD.w / 2, FIELD.h / 2 + (flag.sub ? 0 : 10));
        if (flag.sub) { ctx.font = `500 22px Alegreya, serif`; ctx.fillStyle = '#f3e6c4'; ctx.fillText(flag.sub, FIELD.w / 2, FIELD.h / 2 + 30); }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  void col;
  void green;
  return scene;
}
