// Земля Нового Света: правила Й1–Й4 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEPOSITS, NEW_WORLD_DEPOSITS, isTradeGood, levelWork, portWork, roadWorkIn, terrainOf } from '../src/content/index.ts';
import { createGame, resolveTurn } from '../src/index.ts';
import { yieldOf } from '../src/modules/civilians/api.ts';
import { newWorld } from '../src/modules/politics/api.ts';
import { ENGINEER, at, built, civ, cmd, patch, pol, shelf, stocked, turn } from './helpers.ts';
import { TRIBES, charted, stand, tribes, tribesGrid } from './tribes.ts';

test('Й1: Новый Свет — области племён из настройки; взятая область остаётся в Новом Свете', () => {
  const game = tribes();
  assert.deepEqual([...newWorld(game.state.settings)], [6, 7, 8]);
  assert.deepEqual([6, 7, 8].map((p) => pol(game).owners[p]), ['aztec', 'aztec', 'tupi']);
  const taken = resolveTurn(patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 7: 'spain' } }), []).game;
  assert.deepEqual([...newWorld(taken.state.settings)], [6, 7, 8]);
  const wrong = (own: object) => () => createGame(tribesGrid, { powers: ['portugal', 'spain'], modules: { politics: { ...TRIBES, tribes: own } } }, 1);
  assert.throws(wrong({ alba: { provinces: [6] } }), /имя малой страны пустое или занято: alba/);
  assert.throws(wrong({ aztec: { provinces: [5] } }), /область 5 отдана дважды/);
});

test('Й3: шесть новых клеток — ресурс, предел 4, разведка только в пустыне; растут как прежние', () => {
  const rows = ['u', 't', 'c', 'n', 'i', 'd'].map((code) => terrainOf(code)).map((t) => [t.resource, t.maxLevel, t.needsSurvey]);
  assert.deepEqual(rows, [['sugarCane', 4, false], ['tobacco', 4, false], ['cotton', 4, false], ['furs', 4, false], ['spices', 4, false], ['diamonds', 4, true]]);
  const game = built(tribes(), { levels: [[1, 3, 2], [2, 3, 1], [8, 3, 3], [1, 0, 4], [8, 0, 1], [7, 3, 2]] });
  const land = { ...civ(game), deposits: { [at(game, 7, 3)]: 'diamonds' as const } };
  const crop = (x: number, y: number) => yieldOf(game.board, land, at(game, x, y));
  assert.deepEqual([crop(1, 3), crop(2, 3), crop(8, 3), crop(1, 0), crop(8, 0), crop(7, 3)], [
    { good: 'sugarCane', amount: 2 }, { good: 'tobacco', amount: 1 }, { good: 'cotton', amount: 3 }, { good: 'furs', amount: 4 }, { good: 'spices', amount: 1 }, { good: 'diamonds', amount: 2 },
  ]);
  // Богатства — строки склада, но не товары рынка.
  for (const good of ['spices', 'silver', 'gold', 'gems', 'diamonds'] as const) assert.deepEqual([shelf(game)[good], isTradeGood(good)], [0, false]);
});

test('Й57: в Новом Свете первый уровень, дорога и порт — из одних досок; второй уровень и Старый Свет — как прежде', () => {
  const costs = (overseas: boolean): unknown[] => [levelWork(1, overseas), levelWork(2, overseas), roadWorkIn('.', '.', overseas), portWork(overseas)].map((work) => work!.cost);
  assert.deepEqual(costs(false), [{ lumber: 1, castIron: 1 }, { lumber: 4, castIron: 4 }, { lumber: 1, castIron: 1 }, { lumber: 5, castIron: 5 }]);
  assert.deepEqual(costs(true), [{ lumber: 2 }, { lumber: 4, castIron: 4 }, { lumber: 2 }, { lumber: 10 }]);
  assert.equal(portWork(true).turns, portWork(false).turns);
  // Движок берёт со склада ту же цену: чугуна нет, а дорога на взятой земле строится.
  const start = stocked(stand(charted(), { [ENGINEER]: [2, 2] }), { portugal: { lumber: 2, castIron: 0 } });
  const mine = patch(start, 'politics', { ...pol(start), owners: { ...pol(start).owners, 7: 'portugal' } });
  const next = turn(mine, [cmd('road', ENGINEER, 3, 2)]);
  assert.equal(shelf(next).lumber, 0);
});

test('Й4: в Новом Свете своя таблица месторождений, в Старом прежняя', () => {
  const found: Record<string, Set<string>> = { new: new Set(), old: new Set() };
  const hits: Record<string, number> = {};
  const seeds = 400;
  const game = tribes();
  const { cells } = game.board;
  const far = newWorld(game.state.settings);
  for (let seed = 1; seed <= seeds; seed++)
    for (const [id, ore] of Object.entries(civ(tribes({}, seed)).deposits)) {
      const cell = cells[Number(id)]!;
      const overseas = far.has(cell.province);
      found[overseas ? 'new' : 'old']!.add(`${cell.code}:${ore}`);
      if (overseas) hits[cell.code] = (hits[cell.code] ?? 0) + 1;
      if (overseas) hits[`${cell.code}:${ore}`] = (hits[`${cell.code}:${ore}`] ?? 0) + 1;
    }
  const pairs = (table: typeof DEPOSITS, codes: string[]) => codes.flatMap((code) => table[code]!.kinds.map(([ore]) => `${code}:${ore}`)).sort();
  assert.deepEqual([...found.new!].sort(), pairs(NEW_WORLD_DEPOSITS, ['b', 'M', 'd', 'w']));
  assert.deepEqual([...found.old!].sort(), pairs(DEPOSITS, ['b', 'M']));
  const near = (real: number, want: number): void => assert.ok(Math.abs(real - want) < 0.04, `${real} вместо ${want}`);
  for (const [code, chance] of [['b', 1 / 2], ['M', 1 / 2], ['d', 1 / 4], ['w', 1 / 2]] as const) {
    const there = cells.filter((c) => far.has(c.province) && c.code === code).length;
    near(hits[code]! / (there * seeds), chance);
  }
  for (const [pair, share] of [['b:silver', 3 / 8], ['M:gold', 2 / 8], ['M:gems', 1 / 8]] as const) near(hits[pair]! / hits[pair[0]!]!, share);
});
