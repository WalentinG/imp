// Богатства Нового Света: правила Й32–Й34 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RICHES, cashed, type Good, type Ore } from '../src/content/index.ts';
import { resolveTurn, type Game, type Order } from '../src/index.ts';
import { portZone } from '../src/board/index.ts';
import type { Caught } from '../src/modules/navy/api.ts';
import type { Booking } from '../src/modules/transport/api.ts';
import { at, built, civ, fleet, patch, pol, shelf } from './helpers.ts';
import { squads } from './fleets.ts';
import { said, warring } from './lands.ts';
import { charted, tribes } from './tribes.ts';

const P = 'portugal';
const START = { stock: { start: { grain: 200, money: 1000 } }, ...fleet(9) };
/** Рельсы от столицы ацтеков на восток: пряности (8,4) и руда (6,3) связаны с портом на уровень 4. Остальная земля ничего не даёт. */
const EAST: [number, number, number, number][] = [[4, 4, 5, 4], [5, 4, 6, 4], [6, 4, 7, 4]];
function mine(levels: [number, number, number][], { ore = 'gold' as Ore, lots = levels.map(([x, y]) => [x, y, P] as [number, number, string]), ways = { roads: EAST, rails: EAST } as Parameters<typeof built>[1] } = {}): Game {
  const game = charted(tribes(START));
  const bare = patch(game, 'civilians', { ...civ(game), levels: {}, deposits: { [at(game, 6, 3)]: ore }, lots: Object.fromEntries(lots.map(([x, y, power]) => [at(game, x, y), power])) });
  return built(bare, { ...ways, levels });
}
const holds = (split: Partial<Record<Good, number>>): Order => ({ power: P, order: 'holds', split });
const ALL = holds({ spices: 4, gold: 4 });
const booked = (game: Game, orders: Order[] = [ALL], power = P): Booking => said(resolveTurn(game, orders).events, 'transport/booked').find((b) => b.power === power);

test('Й32: богатства с купленной клетки везут трюмы купившего из порта этой страны; непокупленные — никто', () => {
  const game = mine([[8, 4, 3], [6, 3, 2]]);
  const port = at(game, 4, 4);
  const { shipment, ports, holds: used } = booked(game);
  assert.deepEqual([shipment.byWater, shipment.byLand.spices, used], [{ spices: 3, gold: 2 }, undefined, 5]);
  assert.deepEqual(ports, [{ port, goods: { spices: 3, gold: 2 } }]);
  assert.equal(booked(game, [], 'spain').shipment.byWater.gold, undefined);
  assert.equal(booked(mine([[8, 4, 3]], { lots: [] })).shipment.byWater.spices, undefined);
  // Трюмы делит держава; не влезло — пропало. Без приказа делит движок, вместе с рыбой и сырьём.
  assert.deepEqual([booked(game, [holds({ spices: 1 })]).shipment.byWater, booked(game, [holds({ spices: 1 })]).shipment.lost], [{ spices: 1 }, { ...booked(game).shipment.lost, spices: 2, gold: 2 }]);
  assert.ok((booked(game, []).shipment.byWater.spices ?? 0) > 0);
  // Уровень перевозки: простая дорога — 1; связи с портом нет — 0, даже у города без порта.
  assert.deepEqual(booked(mine([[8, 4, 3]], { ways: { roads: EAST } })).shipment.byWater, { spices: 1 });
  const lone = booked(mine([[8, 4, 3]], { ways: {} })).shipment;
  assert.deepEqual([lone.byWater, lone.lost.spices], [{}, 3]);
  // Сырьё с купленной клетки продаёт страна, держава его не возит.
  assert.equal(booked(mine([[7, 4, 2]]), [holds({ cotton: 5 })]).shipment.byWater.cotton, undefined);
});

test('Й32, Щ34: золото у берега племени ловит дозор той зоны, и охотник получает за него деньги', () => {
  const game = mine([[6, 3, 4]]);
  const zone = portZone(game.board, at(game, 4, 4))!;
  const hunted = squads(warring(game, ['spain', P]), { owner: P, kind: 'carrack', n: 3 }, { owner: 'spain', kind: 'steamship', n: 3, at: zone, mission: 'patrol' });
  const [quiet, raid] = [game, hunted].map((g) => resolveTurn(g, [ALL]));
  const caught = said(raid!.events, 'navy/caught') as Caught[];
  assert.deepEqual(caught.map((c) => [c.hunter, c.power, c.kind, c.port]), [['spain', P, 'transport', at(game, 4, 4)]]);
  const taken = caught[0]!.goods.gold!;
  const prize = caught[0]!.prize.gold!;
  assert.ok(taken > 0 && prize > 0);
  const gain = (r: typeof raid, power: string): number => shelf(r!.game, power).money - shelf(game, power).money;
  assert.equal(gain(quiet, P), 4 * RICHES.gold);
  assert.deepEqual([gain(raid, P), gain(raid, 'spain')], [(4 - taken) * RICHES.gold, prize * RICHES.gold]);
  assert.equal(shelf(raid!.game, 'spain').gold, 0);
});

test('Й33: со своей земли Нового Света богатства едут как обычное сырьё', () => {
  const tribal = mine([[8, 4, 3]], { lots: [] });
  const game = patch(tribal, 'politics', { ...pol(tribal), owners: { ...pol(tribal).owners, 6: P } });
  const { shipment, ports } = booked(game, [holds({ spices: 2 })]);
  assert.deepEqual([shipment.byWater, ports], [{ spices: 2 }, [{ port: at(game, 4, 4), goods: { spices: 2 } }]]);
  assert.equal(shelf(resolveTurn(game, [holds({ spices: 2 })]).game).money, 1100);
});

test('Й34: приехавшее богатство сразу становится деньгами, на склад не ложится', () => {
  assert.deepEqual(RICHES, { spices: 50, silver: 100, gold: 200, gems: 300, diamonds: 400 });
  assert.deepEqual(cashed({ fish: 2, spices: 3, diamonds: 1 }), { riches: { spices: 3, diamonds: 1 }, money: 550, goods: { fish: 2 } });
  for (const ore of ['silver', 'gold', 'gems', 'diamonds'] as const) {
    const game = mine([[8, 4, 1], [6, 3, 2]], { ore });
    const { game: next, events } = resolveTurn(game, [holds({ spices: 4, [ore]: 4 })]);
    const money = 50 + 2 * RICHES[ore];
    assert.deepEqual(said(events, 'transport/riches'), [{ power: P, goods: { spices: 1, [ore]: 2 }, money }]);
    assert.deepEqual([shelf(next).money - shelf(game).money, shelf(next).spices, shelf(next)[ore]], [money, 0, 0]);
    assert.equal(said(events, 'stock/received').find((d) => d.power === P).goods.money, money); // Й35: доход
  }
});
