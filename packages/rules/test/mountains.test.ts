// Горы и войска в приказах: правило Ь47 свода «Честная карта». Сами границы и берега — boardWalls.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portZone, type Grid } from '../src/board/index.ts';
import { createGame, type Game } from '../src/index.ts';
import { mission, squads, why } from './fleets.ts';
import { GRID, hit, post } from './front.ts';
import { civ, patch, pol } from './helpers.ts';
import { said, step, warring } from './lands.ts';

test('Ь47: через закрытую горами границу не атакуют, через одну открытую пару — атакуют', () => {
  // Карта front.ts: между областью 2 Португалии (столбцы 2–3) и областью 3 Испании (4–5) горы.
  const start = (...top: string[]): Game => {
    const grid: Grid = { ...GRID, cells: [...top, ...GRID.cells.slice(2)] };
    const powers = { portugal: { provinces: [1, 2] }, spain: { provinces: [3, 4] } };
    const game = createGame(grid, { powers: Object.keys(powers), modules: { politics: { powers } } }, 1);
    return warring(post(patch(game, 'civilians', { ...civ(game), forts: {} }), [['portugal', 'knights', 2]]), ['portugal', 'spain']);
  };
  const attack = hit(3, 'portugal-knights-1');
  assert.equal(why(start('gggMgggg', 'gggMgggg'), attack), 'область не граничит');
  const open = start('gggMgggg', 'gggggggg');
  assert.equal(why(open, attack), 'принят');
  const { game, events } = step(open, [attack]);
  assert.deepEqual([said(events, 'army/battle').length, pol(game).owners[3]], [1, 'portugal']);
});

test('Ь47: у берега, закрытого горами, высадку не держат, одной клетки без гор хватает', () => {
  // Под Португалией и Испанией море; берег испанской области 2 — столбцы 4–7 нижнего ряда.
  const start = (shore: string): Game => {
    const grid: Grid = { ...GRID, cells: ['gggggggg', `gggg${shore}`, '~~~~~~~~', '~~~~~~~~'], provinces: ['11112222', '11112222', '00000000', '00000000'],
      towns: [{ x: 0, y: 1, type: 'capital', name: 'P' }, { x: 7, y: 0, type: 'capital', name: 'S' }] };
    const powers = { portugal: { provinces: [1] }, spain: { provinces: [2] } };
    const game = createGame(grid, { powers: Object.keys(powers), modules: { politics: { powers } } }, 1);
    const at = portZone(game.board, pol(game).capitals['spain']!)!;
    return squads(warring(game, ['portugal', 'spain']), { owner: 'portugal', kind: 'carrack', at });
  };
  const land = mission(['portugal-carrack-1'], 'landing', { to: 2 }, 'portugal');
  assert.equal(why(start('MMMM'), land), 'берег не у этой зоны');
  assert.equal(why(start('MMgM'), land), 'принят'); // хватает одной клетки
});
