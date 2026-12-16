// Связь внутри чужой страны: правила Й29 и Й30 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '../src/index.ts';
import type { ReadCtx } from '../src/engine/index.ts';
import { harvest } from '../src/modules/trade/minors.ts';
import { waysIn, type Way } from '../src/modules/transport/api.ts';
import { at, built, civ, patch, pol, studying, tec } from './helpers.ts';
import { tribes } from './tribes.ts';

const lots = (game: Game, ...list: [number, number, string][]): Game => patch(game, 'civilians', { ...civ(game), lots: Object.fromEntries(list.map(([x, y, power]) => [at(game, x, y), power])) });
const way = (game: Game, x: number, y: number, country = 'aztec'): Way | undefined => waysIn(game.board, pol(game), civ(game), tec(game), country).get(at(game, x, y));
const sells = (game: Game, country = 'aztec') => harvest({ board: game.board, read: (id: string) => game.state.modules[id] } as unknown as ReadCtx, country).sells;
/** Дорога от столицы ацтеков на восток, к хлопку и пряностям. */
const EAST: [number, number, number, number][] = [[4, 4, 5, 4], [5, 4, 6, 4], [6, 4, 7, 4]];

test('Й29: клетка связана у города, у порта и у дороги, которая туда ведёт; уровень дороги — по науке купившего', () => {
  const game = tribes();
  const port = at(game, 4, 4);
  assert.deepEqual(way(game, 3, 4), { land: 4, water: 4, port }); // у столицы, она же порт
  assert.deepEqual(way(game, 1, 2), { land: 4, water: 0, port: null }); // у Тулы порта нет
  assert.deepEqual(way(game, 8, 4), { land: 0, water: 0, port: null });
  const road = built(game, { roads: EAST });
  assert.deepEqual(way(road, 8, 4), { land: 1, water: 1, port });
  // Наука помогает только на земле самой державы-покупателя.
  const wise = studying(road, { known: ['roadConstruction'] });
  assert.equal(way(wise, 8, 4)!.water, 1);
  assert.equal(way(lots(wise, [8, 4, 'spain']), 8, 4)!.water, 1);
  const mine = lots(wise, [8, 4, 'portugal']);
  assert.deepEqual([way(mine, 8, 4)!.water, way(mine, 7, 4)!.water], [2, 1]);
  assert.equal(way(built(mine, { rails: EAST }), 8, 4)!.water, 4); // Ж6
  // Дорога с разрывом и дорога через чужую область не возят; построенный порт возит сам.
  assert.equal(way(built(game, { roads: [EAST[0]!, EAST[2]!] }), 8, 4)!.water, 0);
  const cut = built(game, { roads: [[4, 4, 4, 3], [4, 3, 4, 2]] });
  assert.equal(way(cut, 4, 1)!.land, 1);
  assert.equal(way(patch(cut, 'politics', { ...pol(cut), owners: { ...pol(cut).owners, 7: 'spain' } }), 4, 1), undefined);
  assert.deepEqual(way(built(game, { ports: [[8, 4]] }), 8, 4), { land: 0, water: 4, port: at(game, 8, 4) });
});

test('Й30: страна продаёт меньшее из выработки и уровня перевозки каждой связанной клетки', () => {
  const start = tribes();
  const before = sells(start);
  const grown = built(start, { levels: [[7, 4, 3], [3, 4, 3]] }); // хлопок вдали, табак у столицы
  assert.deepEqual([before.cotton, sells(grown).cotton], [undefined, undefined]);
  assert.equal(sells(grown).tobacco! - before.tobacco!, 2);
  const road = built(grown, { roads: EAST });
  assert.equal(sells(road).cotton, 1);
  assert.equal(sells(lots(studying(road, { known: ['roadConstruction'] }), [7, 4, 'portugal'])).cotton, 2);
  assert.equal(sells(built(road, { rails: EAST })).cotton, 3); // больше выработки не продать
  // Богатств и еды в продаже нет и со связью.
  assert.equal('spices' in sells(built(road, { levels: [[8, 4, 2]] })), false);
});
