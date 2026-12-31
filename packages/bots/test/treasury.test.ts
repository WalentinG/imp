// Бот тратит казну: свод «Соперники», Ъ49 — с $3000 деньги идут в полки, трюмы и запас.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate, type Game, type Order } from '@imp/rules';
import { PLAIN, bot } from '../src/index.ts';
import { refit, regiment, ship } from '../src/bot/muster.ts';
import { eatersOf, homeOf, shipsOf } from '../src/bot/parts.ts';
import { foodIncome } from '../src/bot/works.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withScience, withStock } from './state.ts';

const US = 'england';
const POOR = { money: 2999 };
const RICH = { money: 3000 };
/** Хозяйство решает после науки и подарков: ему остаётся меньше, чем было в казне. */
const FLUSH = { money: 9000 };
const base = MAPS.islands(1);
const HULLS = ['superiorHullDesign', 'navigation', 'merchantCompanies', 'convoying', 'sawMill', 'windSawMill', 'largeHulls'];
/** Склад на всё и `peasants` крестьян; `goods` — поправки. */
function stocked(goods: object, peasants = 13, game = base): Game {
  const workers = (game.state.modules.industry as { workers: Record<string, { peasant: object }> }).workers;
  const manned = patch(game, 'industry', { workers: { ...workers, [US]: { ...workers[US], peasant: { total: peasants, sick: 0 } } } });
  return withStock(manned, US, { lumber: 30, castIron: 30, cloth: 30, bronze: 30, ...goods });
}
const trade = (game: Game): { bids: object; offers: object } => bot(game, US).find((o) => o.order === 'trade') as Order & { bids: object; offers: object };

test('Ъ49: богатый нанимает полк и сверх числа рабочих, если двенадцать рабочих остаются', () => {
  // Вся суша — своя, поднята и связана: земля кормит всех, иначе не нанял бы ни бедный, ни богатый.
  const land = MAPS.border(1);
  const { cells } = land.board;
  const { owners } = land.state.modules.politics as { owners: Record<number, string> };
  const ours = patch(land, 'politics', { owners: Object.fromEntries(Object.keys(owners).map((p) => [p, US])) });
  const rural = patch(ours, 'civilians', { levels: Object.fromEntries(cells.map((c) => [c.id, 4])), roads: cells.flatMap((c) => c.neighbors.filter((n) => n > c.id).map((n) => [c.id, n])) });
  const army = (goods: object, workers: number): Game => withArmy(stocked(goods, workers, rural), troops(US, homeOf(land, US), workers));
  assert.ok(foodIncome(army(RICH, 13), US) > eatersOf(army(RICH, 13), US));
  assert.deepEqual([regiment(army(POOR, 13), US), regiment(army(RICH, 12), US)], [null, null]);
  assert.ok(regiment(army(RICH, 13), US));
});

test('Ъ49: богатый ничего не продаёт и покупает сырьё только под свои нужды', () => {
  assert.ok(Object.keys(trade(stocked(POOR)).offers).length > 0);
  assert.deepEqual(trade(stocked(FLUSH)).offers, {});
  const { bids } = trade(stocked({ ...FLUSH, bronze: 0, copper: 0, tin: 0 }));
  assert.ok('copper' in bids && 'tin' in bids, JSON.stringify(bids));
});

test('Ъ49: богатый строит и переделывает купцов в самых вместительных, по одному за ход; плывущего и разведчика не трогает', () => {
  const game = withScience(stocked(RICH), US, ...HULLS);
  // Боевых уже довольно (Ъ140): очередь купцов.
  const guarded = patch(game, 'navy', { ships: [...shipsOf(game, US), ...[1, 2, 3, 4].map((n) => ({ id: `${US}-sloop-${n}`, owner: US, kind: 'sloop', damage: 0, points: 0 }))] });
  assert.equal(ship(guarded, US, -99, PLAIN).build, 'indiaman');
  assert.equal(ship(withStock(guarded, US, POOR), US, -99, PLAIN).build, 'carrack');
  const [first, second] = shipsOf(game, US);
  assert.deepEqual([refit(game, US)?.ship.id, refit(game, US, first)?.ship.id, refit(withStock(game, US, POOR), US)], [first!.id, second!.id, null]);
  const away = patch(game, 'navy', { ships: shipsOf(game, US).map((s) => ({ ...s, at: 1 })) });
  assert.equal(refit(away, US), null);
  const orders = bot(game, US);
  const order = orders.find((o) => o.order === 'refit')!;
  assert.ok(validate(game, order).ok);
  assert.ok(!orders.some((o) => ['sail', 'mission'].includes(o.order) && (o.ships as string[]).includes((order.ships as string[])[0]!)));
});

test('Ъ49: богатый учит купцов вместительнее, прочим трюмы ни к чему (Ъ159)', () => {
  const known = ['landEnclosure', 'sawMill', 'mineEngineering', 'ironMining', 'roadConstruction', 'printingPress', 'cropRotation', 'copperTinMining', 'moneyLending', 'superiorHullDesign', 'navigation', 'merchantCompanies', 'convoying'];
  const plan = (goods: object): string[] => Object.keys(bot(withScience(stocked(goods), US, ...known), US).find((o) => o.order === 'research')!.plan as object);
  assert.ok(plan(FLUSH).includes('windSawMill') && !plan(POOR).includes('windSawMill'));
});
