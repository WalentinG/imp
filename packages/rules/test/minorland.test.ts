// Земля малых стран на карте: правила З2–З4 свода «Дипломатия», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, resolveTurn, validate, viewFor, type Game, type Grid } from '../src/index.ts';
import { at, cells, civ, cmd, patch, BUILDER, PORTUGAL } from './helpers.ts';

/** Испания у Алекса, Альба — всё остальное: столица Лиссабон и город Порту. */
const alba = (seed = 1): Game =>
  createGame(PORTUGAL, { powers: ['spain'], modules: { politics: { powers: { spain: { provinces: [3], capital: [9, 4] } }, minors: { alba: { provinces: [1, 2, 4, 5] } } } } }, seed);

test('З2: свои клетки вокруг каждого города страны — уровень 1, если дают ресурс; руда — только где есть месторождение', () => {
  const seen = { ore: 0, empty: 0 };
  for (let seed = 1; seed <= 10; seed++) {
    const game = alba(seed);
    const { levels, deposits } = civ(game);
    const around = new Set(cells(game, [4, 4], [5, 1]).flatMap((town) => game.board.cells[town]!.neighbors));
    for (const cell of game.board.cells) {
      if (![1, 2, 4, 5].includes(cell.province)) continue;
      const { resource, needsSurvey } = cell.terrain!;
      const ready = around.has(cell.id) && !!resource && (!needsSurvey || cell.id in deposits);
      assert.equal(levels[cell.id], ready ? 1 : undefined, `партия ${seed}, клетка ${cell.x},${cell.y}`);
      if (around.has(cell.id) && needsSurvey) seen[cell.id in deposits ? 'ore' : 'empty']++;
    }
  }
  assert.ok(seen.ore > 0 && seen.empty > 0);
});

test('З3: в каждом городе страны у воды или реки стоит порт; столица в board — без порта, как у держав', () => {
  const game = alba();
  assert.deepEqual(civ(game).ports, cells(game, [5, 1], [4, 4]));
  assert.deepEqual(viewFor(game, 'spain').ports, [{ x: 5, y: 1 }]);
  // Город без воды вокруг и без реки — без порта.
  const dry: Grid = { version: 1, layout: 'staggered', w: 7, h: 3, seed: 1, cells: ['gggg~gg', 'gggg~gg', 'gggg~gg'], provinces: ['1111022', '1111022', '1111022'], towns: [{ x: 1, y: 1, type: 'capital', name: 'A' }, { x: 5, y: 1, type: 'capital', name: 'B' }] };
  const inland = createGame(dry, { powers: ['spain'], modules: { politics: { powers: { spain: { provinces: [2] } }, minors: { alba: { provinces: [1] } } } } }, 1);
  assert.deepEqual(civ(inland).ports, []);
});

test('З4: страна ничего не строит, и чужой отряд на её земле тоже: уровни её клеток не меняются', () => {
  let game = alba();
  const { levels, ports } = civ(game);
  assert.ok(civ(game).units.every((u) => u.power === 'spain'));
  for (let i = 0; i < 12; i++) game = resolveTurn(game, []).game;
  assert.deepEqual([civ(game).levels, civ(game).ports], [levels, ports]);
  const builder = BUILDER.replace('portugal', 'spain');
  const field = at(game, 4, 1); // пшеница у Порту
  const order = { ...cmd('improve', builder), power: 'spain' };
  const there = patch(game, 'civilians', { ...civ(game), units: civ(game).units.map((u) => (u.id === builder ? { ...u, cell: field } : u)) });
  assert.deepEqual(validate(there, order), { ok: false, reason: 'чужая клетка' });
});
