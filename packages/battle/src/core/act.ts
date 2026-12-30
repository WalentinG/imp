// Ход боя: приказ → что случилось. Меняет бой на месте; всё, что случилось, отдаёт списком.
import { SKILL, attackKind, blow, canFire, canShell, charges, dice, pistols, riposte, shellHit, slips } from './combat.ts';
import { col, distance, neighbors } from './hex.ts';
import { COST, canMove, held, pathTo, reachOf, unitAt } from './moves.ts';
import { green, isArtillery, specOf, type Action, type Battle, type Happening, type Side, type Unit } from './types.ts';

/** Сколько серого генерал возвращает соседям, в процентах: без медалей и за каждую медаль. */
export const RALLY = { base: 50, medal: 10 };

const onField = (u: Unit): boolean => u.fate === 'ok' || u.fate === 'broken';
const unit = (b: Battle, id: number): Unit => b.units[id]!;

/** Потери и дух: серого прибывает столько же, сколько красного; медали берегут дух (Ш14), генерал рядом — тоже. */
function wound(b: Battle, u: Unit, hit: number, out: Happening[]): void {
  if (!onField(u) || hit <= 0) return;
  const eye = neighbors(b.w, b.h, u.at).some((n) => { const x = unitAt(b, n); return x && x.side === u.side && x.kind === 'general' && x.fate === 'ok'; });
  u.red = Math.min(100, u.red + hit);
  u.gray = Math.min(100 - u.red, u.gray + Math.floor((hit * (4 - u.medals) * (eye ? 100 - SKILL.eye : 100)) / 400));
  settle(b, u, out);
}

/** Что стало с полком после потерь или упавшего духа. */
function settle(b: Battle, u: Unit, out: Happening[]): void {
  const s = specOf(b, u);
  let fate = u.red >= 100 || (u.gun && green(u) <= 0) ? 'dead' : green(u) <= 0 ? 'broken' : u.fate;
  // Разбитое орудие, у которого стоит враг, не бежит: оно взято.
  if (fate === 'broken' && isArtillery(s) && neighbors(b.w, b.h, u.at).some((n) => { const x = unitAt(b, n); return x && x.side !== u.side && x.fate === 'ok'; })) fate = 'captured';
  if (fate === u.fate) return;
  u.fate = fate as Unit['fate'];
  u.reserved = 0;
  out.push({ type: 'fate', unit: u.id, fate: u.fate });
  if (u.gun && fate === 'dead') breach(b, u.at, out);
  // Генерал пал — войско дрогнуло.
  if (s.arm === 'general' && (fate === 'dead' || fate === 'captured'))
    for (const x of b.units) if (x.side === u.side && x.fate === 'ok' && !x.gun) { x.gray = Math.min(100 - x.red, x.gray + SKILL.fall); settle(b, x, out); }
}

/** Пушка разбита — стена рядом рушится; пробитая клетка стены — тоже пролом. */
function breach(b: Battle, cell: number, out: Happening[]): void {
  const cells = [cell, ...neighbors(b.w, b.h, cell).filter((n) => b.ground[n] === 'wall' && !b.units.some((u) => u.gun && u.at === n && u.fate === 'ok'))];
  for (const c of cells) {
    b.ground[c] = 'breach';
    b.wallHp[c] = 0;
  }
  out.push({ type: 'breach', cells });
}

/** Удар сделан: полк свой ход закончил, если ему не положено отойти. */
function spend(b: Battle, u: Unit, how: 'fire' | 'melee'): void {
  u.acted = true;
  u.mp = slips(b, u, how);
  u.done = u.mp <= 0;
}

function shoot(b: Battle, u: Unit, target: Unit, chance: boolean, out: Happening[]): void {
  const { hit, luck } = dice(b, blow(b, u, target, 'fire', u.at, u.moved, chance));
  if (chance) u.reserved--;
  else spend(b, u, 'fire');
  out.push({ type: 'fire', unit: u.id, target: target.id, from: u.at, hit, luck, chance });
  wound(b, target, hit, out);
}

/** Сбережённый огонь: каждый, кто его сберёг и достаёт, стреляет по вошедшему в клетку. */
function chanceFire(b: Battle, mover: Unit, out: Happening[]): void {
  const ready = b.units.filter((e) => e.side !== mover.side && e.reserved > 0 && canFire(b, e, mover, e.at, true));
  ready.sort((a, c) => distance(b.w, a.at, mover.at) - distance(b.w, c.at, mover.at));
  for (const e of ready) if (mover.fate === 'ok') shoot(b, e, mover, true, out);
}

function move(b: Battle, u: Unit, to: number, out: Happening[]): void {
  const reach = reachOf(b, u);
  if (!canMove(b, u) || !reach.cost.has(to) || to === u.at) return;
  const walked: number[] = [];
  for (const cell of pathTo(reach, to)) {
    u.at = cell;
    u.mp -= COST[b.ground[cell]!];
    u.moved++;
    walked.push(cell);
    const mark = out.length;
    // Сквозь своего проходят не задерживаясь: огонь встречает там, где можно встать.
    // Встречный огонь — по тому, кто ещё может ударить; отходящего после удара не трогают.
    if (!u.acted && !b.units.some((x) => x !== u && onField(x) && x.at === cell)) chanceFire(b, u, out);
    if (out.length > mark) {
      out.splice(mark, 0, { type: 'move', unit: u.id, path: walked.splice(0) });
      if (u.fate !== 'ok') return;
    }
  }
  if (walked.length) out.push({ type: 'move', unit: u.id, path: walked });
  if (held(b, u, u.at)) u.mp = 0;
  if (u.acted) u.done = true;
}

function attack(b: Battle, u: Unit, target: Unit, out: Happening[]): void {
  if (u.side !== b.side || u.done) return;
  const how = attackKind(b, u, target);
  if (how === 'fire') return shoot(b, u, target, false, out);
  if (how !== 'melee') return;
  // Тяжёлая конница, подъехав вплотную, сперва стреляет, потом рубит.
  const volley = dice(b, pistols(b, u, target));
  if (volley.hit) {
    out.push({ type: 'fire', unit: u.id, target: target.id, from: u.at, hit: volley.hit, luck: volley.luck, chance: false });
    wound(b, target, volley.hit, out);
    if (!onField(target)) return spend(b, u, 'melee');
  }
  const charge = charges(b, u, target, u.moved);
  const there = dice(b, blow(b, u, target, 'melee')), back = dice(b, riposte(b, u, target));
  if (charge && specOf(b, u).arm === 'lanceCavalry') u.winded = true;
  spend(b, u, 'melee');
  out.push({ type: 'melee', unit: u.id, target: target.id, hit: there.hit, back: back.hit, charge });
  wound(b, target, there.hit, out);
  wound(b, u, back.hit, out);
}

function shell(b: Battle, u: Unit, cell: number, out: Happening[]): void {
  if (u.side !== b.side || u.done || !canShell(b, u, cell)) return;
  const hit = shellHit(b, u);
  u.acted = u.done = true;
  b.wallHp[cell] = Math.max(0, b.wallHp[cell]! - hit);
  out.push({ type: 'shell', unit: u.id, cell, hit });
  if (!b.wallHp[cell]) {
    b.ground[cell] = 'breach';
    out.push({ type: 'breach', cells: [cell] });
  }
}

function rally(b: Battle, u: Unit, out: Happening[]): void {
  if (u.side !== b.side || u.done || u.acted || u.fate !== 'ok' || specOf(b, u).arm !== 'general') return;
  const healed: { unit: number; by: number }[] = [];
  for (const cell of neighbors(b.w, b.h, u.at)) {
    const x = unitAt(b, cell);
    if (!x || x.side !== u.side || x.gun || !x.gray) continue;
    const by = Math.ceil((x.gray * (RALLY.base + RALLY.medal * u.medals)) / 100);
    x.gray -= by;
    if (x.fate === 'broken' && green(x) > 0) x.fate = 'ok';
    healed.push({ unit: x.id, by });
  }
  u.acted = u.done = true;
  out.push({ type: 'rally', unit: u.id, healed });
}

/** Разбитый бежит к своему краю; окружён — сдаётся. */
function flee(b: Battle, u: Unit, out: Happening[]): void {
  const edge = u.side === 0 ? 0 : b.w - 1;
  const reach = reachOf(b, u, specOf(b, u).speed + 2);
  let best = u.at;
  for (const cell of reach.cost.keys()) if (Math.abs(col(b.w, cell) - edge) < Math.abs(col(b.w, best) - edge)) best = cell;
  if (best === u.at && col(b.w, u.at) !== edge) {
    if (!neighbors(b.w, b.h, u.at).some((n) => unitAt(b, n)?.side === (1 - u.side))) return;
    u.fate = 'captured';
    out.push({ type: 'fate', unit: u.id, fate: 'captured' });
    return;
  }
  if (best !== u.at) {
    out.push({ type: 'flee', unit: u.id, path: pathTo(reach, best) });
    u.at = best;
  }
  if (col(b.w, u.at) === edge) {
    u.fate = 'fled';
    out.push({ type: 'fate', unit: u.id, fate: 'fled' });
  }
}

const fights = (b: Battle, side: Side): boolean => b.units.some((u) => u.side === side && u.fate === 'ok' && specOf(b, u).arm !== 'general');

function judge(b: Battle, out: Happening[]): void {
  if (b.over) return;
  const winner = !fights(b, 0) ? 1 : !fights(b, 1) ? 0 : null;
  if (winner === null) return;
  b.over = { winner, why: 'rout' };
  out.push({ type: 'over', winner, why: 'rout' });
}

function endTurn(b: Battle, out: Happening[]): void {
  for (const u of b.units) if (u.side === b.side) u.reserved = u.fate === 'ok' && !u.acted && specOf(b, u).fire > 0 && specOf(b, u).range > 1 ? (u.gun ? 2 : 1) : 0;
  b.side = (1 - b.side) as Side;
  if (b.side === 0) b.turn++;
  if (b.turn > b.limit) {
    // Срок вышел: атака не удалась, область осталась за защитником.
    b.over = { winner: 1, why: 'time' };
    out.push({ type: 'over', winner: 1, why: 'time' });
    return;
  }
  out.push({ type: 'turn', side: b.side, turn: b.turn });
  for (const u of b.units) {
    if (u.side !== b.side) continue;
    Object.assign(u, { mp: u.winded ? Math.ceil(specOf(b, u).speed / 2) : specOf(b, u).speed, moved: 0, acted: false, done: false, reserved: 0, winded: false });
    if (u.fate === 'broken') flee(b, u, out);
  }
  judge(b, out);
}

/** Исполнить приказ стороны, чей ход. Негодный приказ ничего не меняет. */
export function act(b: Battle, action: Action): Happening[] {
  const out: Happening[] = [];
  if (b.over) return out;
  if (action.type === 'endTurn') endTurn(b, out);
  else if (action.type === 'retreat') {
    for (const u of b.units) if (u.side === b.side && onField(u)) u.fate = 'away';
    b.over = { winner: (1 - b.side) as Side, why: 'retreat' };
    out.push({ type: 'over', winner: b.over.winner, why: 'retreat' });
  } else {
    const u = unit(b, action.unit);
    if (!u || u.side !== b.side) return out;
    if (action.type === 'move') move(b, u, action.to, out);
    else if (action.type === 'attack') attack(b, u, unit(b, action.target), out);
    else if (action.type === 'shell') shell(b, u, action.cell, out);
    else if (action.type === 'rally') rally(b, u, out);
    else if (action.type === 'done') u.done = true;
    judge(b, out);
  }
  return out;
}

export { isArtillery };
