// Кто кого и чем может ударить и сколько это снимет. Состояние не меняет.
import { COVER, LUCK } from '@imp/rules/content';
import { col, distance, neighbors } from './hex.ts';
import { roll } from './rng.ts';
import { green, isArtillery, isCavalry, isPike, specOf, type Battle, type Unit } from './types.ts';

/** Во сколько раз удар на поле мягче удара свода (Ч11): там раунд — весь бой, здесь — один выстрел из многих. */
export const SOFT = 2;
/** Лес укрывает от огня; холм даёт стрелку клетку дальности. Этого в оригинале не было. */
export const WOODS_COVER = 30;
/** Разгон конницы: прошла две клетки и больше — бьёт сильнее; копейная — ещё сильнее. На пики разгон не действует. */
export const CHARGE = { run: 2, plain: 30, lance: 50, pikes: 50 };

/** С какой стороны стены клетка: −1 — снаружи, 1 — во дворе, 0 — на самой стене или стены нет. */
export const sideOfWall = (b: Battle, cell: number): number => (b.wall < 0 ? 0 : Math.sign(col(b.w, cell) - b.wall));
/** Стоит у стены: её видно и по ней можно стрелять из ружей. */
export const posted = (b: Battle, cell: number): boolean => neighbors(b.w, b.h, cell).some((n) => b.ground[n] === 'wall' || b.ground[n] === 'breach');
const behindWall = (b: Battle, cell: number): boolean => neighbors(b.w, b.h, cell).some((n) => b.ground[n] === 'wall') && !neighbors(b.w, b.h, cell).some((n) => b.ground[n] === 'breach');

export const reach = (b: Battle, u: Unit, from: number): number => specOf(b, u).range + (b.ground[from] === 'hill' ? 1 : 0);

/** Достаёт ли огнём с клетки `from` до клетки `to`: дальность и стена. Заряжено ли ружьё, не смотрит. */
export function sees(b: Battle, u: Unit, target: Unit, from = u.at, to = target.at): boolean {
  const s = specOf(b, u);
  if (s.fire <= 0 || s.range < 2 || distance(b.w, from, to) > reach(b, u, from)) return false;
  const a = sideOfWall(b, from), t = sideOfWall(b, to);
  if (a * t >= 0 || isArtillery(s)) return true;
  // Через стену ружья бьют только по тем, кто стоит на ней или у неё, и только стоя у неё сами.
  return (target.gun || posted(b, to)) && (a < 0 || posted(b, from));
}

/** Может ли выстрелить с клетки `from`; `chance` — выстрел в чужой ход, сбережённым огнём. */
export function canFire(b: Battle, u: Unit, target: Unit, from = u.at, chance = false): boolean {
  const s = specOf(b, u);
  if (u.fate !== 'ok' || target.side === u.side || (target.fate !== 'ok' && target.fate !== 'broken')) return false;
  if (chance ? u.reserved <= 0 : u.acted) return false;
  // Тяжёлая артиллерия в ход, когда её катили, не стреляет (Ч15).
  if (!chance && s.arm === 'heavyArtillery' && !u.gun && (u.moved > 0 || from !== u.at)) return false;
  return sees(b, u, target, from);
}

export function canMelee(b: Battle, u: Unit, target: Unit, from = u.at): boolean {
  const s = specOf(b, u);
  if (u.fate !== 'ok' || u.acted || u.gun || target.gun || s.melee <= 0 || s.arm === 'general') return false;
  if (target.side === u.side || (target.fate !== 'ok' && target.fate !== 'broken')) return false;
  return neighbors(b.w, b.h, from).includes(target.at);
}

/** Чем полк ударит цель с этой клетки: вплотную выбирает сильнейшее, выстрел — без ответа. */
export function attackKind(b: Battle, u: Unit, target: Unit, from = u.at): 'fire' | 'melee' | null {
  const s = specOf(b, u);
  const fire = canFire(b, u, target, from), melee = canMelee(b, u, target, from);
  if (fire && melee) return s.fire >= s.melee ? 'fire' : 'melee';
  return fire ? 'fire' : melee ? 'melee' : null;
}

/** Укрытие цели от огня, в процентах. */
function cover(b: Battle, target: Unit, from: number): number {
  if (b.fort && sideOfWall(b, from) < 0 && (target.gun || (sideOfWall(b, target.at) > 0 && behindWall(b, target.at)))) return COVER[b.fort] ?? 0;
  return b.ground[target.at] === 'woods' ? WOODS_COVER : 0;
}

/** Разгон: конница прошла достаточно и бьёт не по пикам и не в лес. */
export const charges = (b: Battle, u: Unit, target: Unit, run: number): boolean =>
  isCavalry(specOf(b, u)) && run >= CHARGE.run && !isPike(specOf(b, target)) && b.ground[target.at] !== 'woods';

/** Средние потери цели от одного удара (Ч11, делённое на SOFT). `run` — клеток пройдено перед рукопашной. */
export function blow(b: Battle, u: Unit, target: Unit, how: 'fire' | 'melee', from = u.at, run = u.moved): number {
  const s = specOf(b, u), t = specOf(b, target);
  let hit = (green(u) * (how === 'fire' ? s.fire : s.melee) * (10 + u.medals) * (9 - t.armor)) / (1000 * SOFT);
  if (how === 'fire') hit *= (100 - cover(b, target, from)) / 100;
  else if (charges(b, u, target, run)) hit *= (100 + (s.arm === 'lanceCavalry' ? CHARGE.lance : CHARGE.plain)) / 100;
  return hit;
}

/** Ответ в рукопашной: цель бьёт силой до удара (Ч14); пики встречают конницу сильнее. Разбитые и пушки не отвечают. */
export function riposte(b: Battle, u: Unit, target: Unit): number {
  if (target.fate !== 'ok' || target.gun) return 0;
  const hit = blow(b, target, u, 'melee', target.at, 0);
  return isPike(specOf(b, target)) && isCavalry(specOf(b, u)) ? (hit * (100 + CHARGE.pikes)) / 100 : hit;
}

/** Ч17: удар гуляет вокруг среднего; −1 — слабый, 1 — меткий. */
export function dice(b: Battle, hit: number): { hit: number; luck: -1 | 0 | 1 } {
  if (hit <= 0) return { hit: 0, luck: 0 };
  const chance = roll(b, LUCK.odds);
  const force = chance === 0 ? LUCK.weak : chance === 1 ? LUCK.strong : 100 - LUCK.spread + roll(b, 2 * LUCK.spread + 1);
  return { hit: Math.max(1, Math.round((hit * force) / 100)), luck: chance === 0 ? -1 : chance === 1 ? 1 : 0 };
}

/** От и до, что покажет подсказка перед ударом. */
export const spread = (hit: number): [number, number] => (hit <= 0 ? [0, 0] : [Math.max(1, Math.round((hit * (100 - LUCK.spread)) / 100)), Math.max(1, Math.round((hit * (100 + LUCK.spread)) / 100))]);

/** Сколько снимет со стены выстрел артиллерии. */
export const shellHit = (b: Battle, u: Unit): number => Math.max(1, Math.round((green(u) * specOf(b, u).fire * 1.3) / 100));
export function canShell(b: Battle, u: Unit, cell: number): boolean {
  const s = specOf(b, u);
  if (u.fate !== 'ok' || u.acted || !isArtillery(s) || u.gun || b.ground[cell] !== 'wall') return false;
  if (s.arm === 'heavyArtillery' && u.moved > 0) return false;
  return !b.units.some((x) => x.gun && x.at === cell && x.fate === 'ok') && distance(b.w, u.at, cell) <= reach(b, u, u.at);
}
