// Приёмка части 7а: партия на portugal.json, 20 ходов — полки, форт, переход («Свод правил — армия и бой», раздел 11).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS, type Bundle } from '../src/content/index.ts';
import { loadGame, saveGame, type Game, type GameEvent, type Order } from '../src/index.ts';
import type { Claim, Deposit } from '../src/modules/stock/api.ts';
import { BUILDER, ENGINEER, arm, at, civ, cmd, ind, research, shelf, solo } from './helpers.ts';
import { playScript } from './journal.ts';
import { said } from './lands.ts';

const order = (name: string, fields: object): Order => ({ power: 'portugal', order: name, ...fields });

/** Лес (4,2) с дорогой, ткань из шерсти; наука на форт — на свои деньги, полки — по мере ткани и крестьян. */
const SCRIPT: Readonly<Record<number, Order[]>> = {
  1: [research({ mineEngineering: 40 }), cmd('road', ENGINEER, 4, 3), cmd('move', BUILDER, 4, 2), order('enlist', { kind: 'pikemen', count: 1 }), order('recruit', { count: 1 })],
  2: [cmd('improve', BUILDER), cmd('move', ENGINEER, 4, 3), order('march', { regiments: ['portugal-pikemen-1'], to: 2 })],
  3: [cmd('road', ENGINEER, 4, 2), order('produce', { plan: { clothWool: 1 } })],
  4: [cmd('move', ENGINEER, 4, 4)],
  12: [cmd('fort', ENGINEER), order('enlist', { kind: 'bowmen', count: 1 }), order('enlist', { kind: 'levies', count: 1 })],
  14: [order('march', { regiments: ['portugal-bowmen-1'], to: 3 })],
};
const TURNS = 20;
const START: Bundle = { lumber: 10, castIron: 10, bronze: 4, grain: 8, paper: 6, cloth: 4, money: 2500 };
const start = (): Game => solo({ stock: { start: START } });

test('приёмка 7а: нанято 3 полка, форт поднят, полки сыты, склад сходится до единицы', () => {
  let game = start();
  const all: GameEvent[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const before = shelf(game);
    const step = playScript(game, n, n, SCRIPT);
    game = step.game;
    all.push(...step.events);
    assert.deepEqual(step.events.filter((e) => /Rejected|Dropped|refused|died/.test(e.type)), [], `ход ${n}`);
    // Было + поступило − потрачено = стало, по каждому товару.
    const total = (bundles: Bundle[], good: (typeof GOODS)[number]): number => bundles.reduce((sum, b) => sum + (b[good] ?? 0), 0);
    const came = said(step.events, 'stock/received').map((d: Deposit) => d.goods);
    const gone = said(step.events, 'stock/spent').map((c: Claim) => c.cost);
    for (const good of GOODS) assert.equal(shelf(game)[good], before[good] + total(came, good) - total(gone, good), `${good}, ход ${n}`);
  }
  assert.deepEqual(arm(game).map((r) => [r.id, r.province, r.losses]), [['portugal-pikemen-1', 2, 0], ['portugal-bowmen-1', 3, 0], ['portugal-levies-1', 1, 0]]);
  assert.equal(civ(game).forts[at(game, 4, 4)], 2);
  const meals = said(all, 'army/fed');
  assert.equal(meals.length, TURNS);
  assert.ok(meals.every((d) => d.hungry === 0));
  assert.ok(said(all, 'industry/fed').every((d) => d.died === 0));
  assert.equal(ind(game).workers.portugal!.peasant.total, 4 + 1 - 3);
});

test('приёмка 7а: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  const straight = playScript(start(), 1, TURNS, SCRIPT);
  let game = start();
  const events: GameEvent[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const step = playScript(loadGame(saveGame(game)), n, n, SCRIPT);
    game = step.game;
    events.push(...step.events);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.deepEqual(events, straight.events);
});
