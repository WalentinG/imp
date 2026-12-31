// Путь к победе, удары и рывок: свод «Соперники», Ъ58–Ъ62.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, PowerId } from '@imp/rules';
import { newWorld as world } from '../../rules/test/newWorld.ts';
import { provincesToWin } from '@imp/rules/modules/politics';
import { bot } from '../src/index.ts';
import { homeGuard } from '../src/bot/garrison.ts';
import { homeOf, neighboursOf, pol, powersOf } from '../src/bot/parts.ts';
import { appeal } from '../src/bot/path.ts';
import { dashing, lacking } from '../src/bot/race.ts';
import { strikes } from '../src/bot/strikes.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withStock } from './state.ts';

const US = 'spain';
const base = MAPS.border(1);
const land = pol(base).owners;
const owned = (game: Game, owners: object): Game => patch(game, 'politics', { owners });
const all = [...base.board.provinces.keys()];
/** Держава владеет `n` областями карты, среди них своей столицей; столицы других — у них. */
function vast(n: number): Game {
  const seats = powersOf(base).filter((p) => p !== US).map((p) => homeOf(base, p));
  const ours = [homeOf(base, US), ...all.filter((p) => p !== homeOf(base, US) && !seats.includes(p))].slice(0, n);
  return owned(base, { ...land, ...Object.fromEntries(ours.map((p) => [p, US])) });
}

test('Ъ58: до победы считаются только области Старого Света; выгоднее та страна, где больше областей на полк и форт', () => {
  const need = provincesToWin(base.board, base.state.settings);
  assert.equal(lacking(vast(6), US), need - Object.values(pol(vast(6)).owners).filter((o) => o === US).length);
  const newer = world(1);
  const tribal = Object.entries(pol(newer).owners).find(([, o]) => o === 'inca')![0];
  assert.equal(lacking(owned(newer, { ...pol(newer).owners, [tribal]: US }), US), lacking(newer, US));
  const foe = powersOf(base).find((p) => p !== US)!;
  const guarded = (n: number): number => appeal(withArmy(base, troops(foe, homeOf(base, foe), n)), US, foe);
  assert.ok(guarded(1) > guarded(4));
  const robbed = owned(base, { ...land, [all.find((p) => land[p] === foe && p !== homeOf(base, foe))!]: US });
  assert.ok(appeal(robbed, US, foe) < appeal(base, US, foe));
});

test('Ъ60: за ход — удар по каждой области, на которую хватает полков; полк бьёт один раз, лишние усиливают удар', () => {
  const home = homeOf(base, US);
  const near = neighboursOf(base.board, home);
  assert.ok(near.length > 1);
  // Соседние со столицей области ничьи: их берут и без войны.
  const free = owned(base, Object.fromEntries(Object.entries(land).filter(([p]) => !near.includes(Number(p)))));
  const army = troops(US, home, 24, 'culverin');
  const orders = strikes(withArmy(free, army), US, [], army).filter((o) => o.order === 'attack');
  assert.deepEqual(new Set(orders.map((o) => o.to)), new Set(near));
  const named = orders.flatMap((o) => o.regiments as string[]);
  assert.equal(named.length, new Set(named).size);
  const sent = bot(withArmy(free, army), US).filter((o) => o.order === 'attack').flatMap((o) => o.regiments as string[]);
  assert.ok(sent.length > named.length && sent.length === new Set(sent).size);
});

test('Ъ62: рывок — по расчёту гонки держава успевает (Ъ126): науке не платят, полки нанимают по нескольку', () => {
  const need = provincesToWin(base.board, base.state.settings);
  const strong = (game: Game, n: number): Game => withArmy(game, troops(US, homeOf(base, US), n), ...powersOf(base).filter((p) => p !== US).map((p: PowerId) => troops(p, homeOf(base, p), 3)));
  assert.deepEqual([dashing(strong(vast(need - 1), 9), US), dashing(strong(vast(need - 1), 2), US), dashing(strong(base, 9), US)], [true, true, false]);
  const pay = (game: Game): number => Object.values((bot(withStock(game, US, { money: 2500, grain: 300 }), US).find((o) => o.order === 'research')?.plan ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);
  assert.ok(pay(strong(base, 9)) > 0);
  assert.equal(pay(strong(vast(need - 1), 9)), 0);
});

test('Ъ60: остров, уходя в десант, держит столицу от самого большого десанта того, с кем воюет; с кем мир — не в счёт', () => {
  const isle = MAPS.islands(1);
  const [me, foe] = ['france', 'sweden'];
  const home = homeOf(isle, me);
  const scene = (ours: number, theirs: number, wars: [string, string][]): Game => patch(withArmy(isle, troops(me, home, ours), troops(foe, homeOf(isle, foe), theirs)), 'diplomacy', { wars });
  const guard = (ours: number, theirs: number, wars: [string, string][] = [[me, foe]]): number => homeGuard(scene(ours, theirs, wars), me, troops(me, home, ours)).length;
  assert.equal(guard(9, 0), 0);
  assert.ok(guard(9, 6) > 0 && guard(9, 6) < 9);
  assert.equal(guard(9, 6, []), 0);
  // Кораблей у врага на шестерых: больше шести полков угрозы не прибавляют.
  assert.equal(guard(9, 12), guard(9, 6));
});

test('Ъ12, Ъ60: столицу, до которой достаёт сосед, полки не бросают ради удара', () => {
  const home = homeOf(base, US);
  const near = neighboursOf(base.board, home);
  const foe = powersOf(base).find((p) => p !== US)!;
  // Одна соседняя область — чужой державы с войском, с ней мир; остальные ничьи и манят ударить.
  const owners = { ...Object.fromEntries(Object.entries(land).filter(([p]) => !near.includes(Number(p)))), [near[0]!]: foe };
  const scene = (theirs: number): Game => withArmy(owned(base, owners), troops(US, home, 12, 'culverin'), troops(foe, near[0]!, theirs, 'culverin'));
  const away = (theirs: number): number => bot(scene(theirs), US).filter((o) => o.order === 'attack').flatMap((o) => o.regiments as string[]).length;
  assert.equal(away(0), 12);
  assert.ok(away(5) < 12);
});
