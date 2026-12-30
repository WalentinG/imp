// Компьютерный командир: по одному приказу за вызов. Память не держит — всё решает по полю.
import { attackKind, blow, pistols, posted, riposte, sees, sideOfWall } from './combat.ts';
import { ZONE } from './field.ts';
import { col, distance, neighbors } from './hex.ts';
import { COST, canMove, pathTo, reachOf, unitAt, type Reach } from './moves.ts';
import { green, isArtillery, isCavalry, specOf, type Action, type Battle, type Side, type Unit } from './types.ts';

type Posture = 'hold' | 'prep' | 'assault';

const live = (b: Battle, side: Side): Unit[] => b.units.filter((u) => u.side === side && u.fate === 'ok');
const shooter = (b: Battle, u: Unit): boolean => specOf(b, u).fire > 0 && specOf(b, u).range > 1;
/** Чего стоит полк: по нему меряют и свой урон, и чужой. */
const worth = (b: Battle, u: Unit): number => {
  const s = specOf(b, u);
  return (0.5 + (s.fire + s.melee) / 10) * (isArtillery(s) ? 1.4 : 1) * (s.arm === 'general' ? 2 : 1);
};
const might = (b: Battle, side: Side): number => live(b, side).reduce((sum, u) => sum + green(u) * worth(b, u), 0);
/** Потери, после которых полк разбит. */
const toBreak = (u: Unit): number => Math.ceil(green(u) / (1 + (4 - u.medals) / 4));

/** Шагов до клетки рядом с живым врагом, в обход стены; врагов-пушек не считает: к ним не подойти. */
function marchField(b: Battle, side: Side): Map<number, number> {
  const steps = new Map<number, number>();
  let wave: number[] = [];
  for (const e of live(b, (1 - side) as Side)) if (!e.gun) for (const n of neighbors(b.w, b.h, e.at)) if (b.ground[n] !== 'wall' && !steps.has(n)) { steps.set(n, 0); wave.push(n); }
  while (wave.length) {
    const next: number[] = [];
    for (const cell of wave) for (const n of neighbors(b.w, b.h, cell)) if (b.ground[n] !== 'wall' && !steps.has(n)) { steps.set(n, steps.get(cell)! + 1); next.push(n); }
    wave = next;
  }
  return steps;
}

function postureOf(b: Battle, side: Side): Posture {
  const mine = live(b, side), theirs = live(b, (1 - side) as Side);
  const fireOf = (units: Unit[]): number => units.filter((u) => shooter(b, u)).reduce((sum, u) => sum + green(u) * specOf(b, u).fire, 0);
  const far = (units: Unit[]): number => Math.max(0, ...units.filter((u) => shooter(b, u)).map((u) => specOf(b, u).range));
  if (side === 1) {
    // Защитнику время на руку: стоит, пока его не расстреливают издали безответно.
    const walled = theirs.length > 0 && b.wall >= 0 && b.ground.includes('wall') && !b.ground.includes('breach');
    return walled || far(mine) >= far(theirs) || !fireOf(theirs) ? 'hold' : 'assault';
  }
  const guns = theirs.some((u) => u.gun);
  if (guns) return 'prep';
  // Сначала огонь, потом штыки: пока стрелков хватает, враг не ослаб и срок не жмёт.
  const weak = might(b, 1) < 0.6 * b.units.filter((u) => u.side === 1).reduce((sum, u) => sum + (100 - u.before) * worth(b, u), 0);
  return fireOf(mine) > fireOf(theirs) * 1.2 && far(mine) > far(theirs) && !weak && b.turn <= b.limit / 2 ? 'prep' : 'assault';
}

/** Чем грозит клетка: огонь и удары врага в его ход и сбережённые выстрелы по дороге. */
function danger(b: Battle, u: Unit, cell: number, path: readonly number[]): number {
  const ghost = { ...u, at: cell };
  let sum = 0;
  for (const e of live(b, (1 - u.side) as Side)) {
    const s = specOf(b, e);
    const d = distance(b.w, cell, e.at);
    let worst = 0;
    if (shooter(b, e)) {
      if (sees(b, e, ghost, e.at, cell)) worst = blow(b, e, ghost, 'fire', e.at);
      else if (!e.gun && s.arm !== 'heavyArtillery' && d <= s.range + Math.min(s.speed, 3)) worst = 0.5 * blow(b, e, ghost, 'fire', e.at);
    }
    if (!e.gun && s.melee > 0 && d <= s.speed + 1 && sideOfWall(b, cell) * sideOfWall(b, e.at) >= 0) worst = Math.max(worst, 0.7 * blow(b, e, ghost, 'melee', e.at, 2));
    sum += worst;
    if (e.reserved > 0 && path.some((step) => sees(b, e, ghost, e.at, step))) sum += blow(b, e, ghost, 'fire', e.at, 0, true);
  }
  return sum;
}

interface Choice {
  readonly score: number;
  readonly to: number;
  readonly target: Unit | null;
}

function choose(b: Battle, u: Unit, posture: Posture, march: Map<number, number>): Choice {
  const s = specOf(b, u);
  const enemies = b.units.filter((e) => e.side !== u.side && (e.fate === 'ok' || e.fate === 'broken'));
  const foes = enemies.filter((e) => e.fate === 'ok');
  const reach: Reach = canMove(b, u) && (u.moved === 0 || u.acted) ? reachOf(b, u) : { cost: new Map([[u.at, 0]]), prev: new Map() };
  const mine = worth(b, u);
  const press = u.side === 0 ? 1 + b.turn / b.limit : 1;
  const caution = (posture === 'assault' ? 0.12 : 0.5) / press;
  const farthest = Math.max(1, ...foes.filter((e) => shooter(b, e)).map((e) => specOf(b, e).range));
  const home = (cell: number): number => (u.side === 0 ? Math.max(0, col(b.w, cell) - ZONE + 1) : Math.max(0, (b.wall >= 0 ? b.wall + 1 : b.w - ZONE) - col(b.w, cell)));
  let best: Choice = { score: -Infinity, to: u.at, target: null };
  for (const [cell, cost] of reach.cost) {
    const path = cell === u.at ? [] : pathTo(reach, cell);
    const steps = march.get(cell) ?? 99;
    let place = -caution * mine * danger(b, u, cell, u.acted ? [] : path) - 0.05 * cost;
    // Ударил и отходит: ищет только, где безопаснее.
    if (u.acted) place = -mine * danger(b, u, cell, []) - 0.05 * cost;
    else if (posture === 'hold') place -= 1.2 * home(cell);
    else if (shooter(b, u) && s.fire >= s.melee) {
      // Стрелку — подойти на выстрел, не ближе.
      let need = 99;
      for (const e of foes) need = Math.min(need, isArtillery(s) || e.gun || sideOfWall(b, cell) * sideOfWall(b, e.at) >= 0 || posted(b, e.at) ? Math.max(0, distance(b.w, cell, e.at) - s.range) : steps + 1);
      place -= 1.3 * press * need;
    } else if (posture === 'prep') place -= 1.0 * Math.abs(Math.min(steps, 30) - (farthest + 1)) * (steps > farthest ? 1 : 0.4);
    else place -= 1.1 * press * Math.min(steps, 30);
    if (s.arm === 'general') {
      // Генерал держится за строем, рядом с теми, кому нужен.
      place = -2 * mine * danger(b, u, cell, path) + 0.3 * neighbors(b.w, b.h, cell).reduce((sum, n) => sum + (unitAt(b, n)?.side === u.side ? unitAt(b, n)!.gray : 0), 0) - 0.3 * Math.abs(Math.min(steps, 30) - (farthest + 2));
    }
    const lonely = !neighbors(b.w, b.h, cell).some((n) => { const x = unitAt(b, n); return x && x !== u && x.side === u.side; });
    if (lonely && steps <= farthest) place -= 1.5;
    if (place > best.score) best = { score: place, to: cell, target: null };
    if (u.acted || s.arm === 'general') continue;
    const ghost = { ...u, at: cell, moved: u.moved + path.length };
    if (s.arm === 'heavyArtillery' && cell !== u.at) continue;
    for (const e of enemies) {
      const how = attackKind(b, ghost, e, cell);
      if (!how) continue;
      const hit = Math.min(blow(b, ghost, e, how, cell, ghost.moved) + (how === 'melee' ? pistols(b, ghost, e, cell) : 0), 100 - e.red);
      const back = how === 'melee' ? riposte(b, ghost, e, ghost.moved) : 0;
      const value = worth(b, e) * (e.fate === 'broken' ? 0.35 * hit : hit + (hit >= toBreak(e) ? 14 : 0)) - 0.8 * mine * back;
      if (place + value > best.score) best = { score: place + value, to: cell, target: e };
    }
  }
  return best;
}

/** Порядок хода: пушки и артиллерия, стрелки, потом рукопашная; впереди идёт самый крепкий — он примет сбережённый огонь. */
function rank(b: Battle, u: Unit): number {
  const s = specOf(b, u);
  if (s.arm === 'general') return 9;
  if (u.gun || isArtillery(s)) return 0;
  if (shooter(b, u) && s.fire >= s.melee) return 2;
  return isCavalry(s) ? 4 : 3;
}

/** Следующий приказ стороны, чей ход. */
export function think(b: Battle, only?: number): Action {
  const side = b.side;
  const mine = live(b, side).filter((u) => !u.done && (only === undefined || u.id === only));
  if (!mine.length) return only === undefined ? { type: 'endTurn' } : { type: 'done', unit: only };
  const ours = might(b, side), theirs = might(b, (1 - side) as Side);
  const sealed = side === 0 && b.wall >= 0 && !b.ground.includes('breach') && !live(b, 0).some((u) => isArtillery(specOf(b, u)));
  if (only === undefined && ((b.turn >= 3 && ours < (side === 0 ? 0.35 : 0.2) * theirs && !(side === 1 && b.fort)) || sealed)) return { type: 'retreat' };
  const posture = postureOf(b, side);
  const march = marchField(b, side);
  const reserved = live(b, (1 - side) as Side).some((e) => e.reserved > 0);
  mine.sort((a, c) => rank(b, a) - rank(b, c) || (reserved ? specOf(b, c).armor - specOf(b, a).armor : 0) || a.id - c.id);
  const u = mine[0]!;
  const plan = choose(b, u, posture, march);
  if (plan.to !== u.at) return { type: 'move', unit: u.id, to: plan.to };
  if (plan.target) return { type: 'attack', unit: u.id, target: plan.target.id };
  if (specOf(b, u).arm === 'general' && neighbors(b.w, b.h, u.at).reduce((sum, n) => sum + (unitAt(b, n)?.side === side ? unitAt(b, n)!.gray : 0), 0) >= 10) return { type: 'rally', unit: u.id };
  return { type: 'done', unit: u.id };
}

/** Доиграть бой компьютером за обе стороны; `guard` — предохранитель от вечного боя. */
export function autoplay(b: Battle, step: (action: Action) => void, guard = 5000): void {
  while (!b.over && guard-- > 0) step(think(b));
}

export { COST };
