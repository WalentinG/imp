import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellAt } from '../src/board/index.ts';
import { createGame } from '../src/index.ts';
import { capitalOf, cellsOf, minorsOnMap, ownerOf, type PoliticsState } from '../src/modules/politics/api.ts';
import { politics } from '../src/modules/politics/index.ts';
import { loadExample } from './helpers.ts';

const grid = loadExample('portugal');
const state = (game: ReturnType<typeof createGame>) => game.state.modules.politics as PoliticsState;
const two = { politics: { powers: { portugal: { provinces: [1, 2, 4, 5] }, spain: { provinces: [3], capital: [9, 4] } } } };

test('politics: одной державе без настроек принадлежат все области, столица — город-столица', () => {
  const game = createGame(grid, { powers: ['portugal'] }, 1, [politics]);
  assert.deepEqual(Object.keys(state(game).owners), ['1', '2', '3', '4', '5']);
  assert.equal(capitalOf(state(game), 'portugal'), cellAt(game.board, 4, 4)!.id);
});

test('politics: области и столицы из настроек; море ничьё', () => {
  const game = createGame(grid, { powers: ['portugal', 'spain'], modules: two }, 1, [politics]);
  const at = (x: number, y: number) => ownerOf(game.board, state(game), cellAt(game.board, x, y)!.id);
  assert.equal(at(4, 4), 'portugal');
  assert.equal(at(5, 3), 'spain');
  assert.equal(at(0, 0), null);
  assert.equal(capitalOf(state(game), 'spain'), cellAt(game.board, 9, 4)!.id);
  assert.equal(cellsOf(game.board, state(game), 'spain').length, 15);
});

test('politics: ошибки настроек', () => {
  const make = (powers: string[], settings?: unknown) => () => createGame(grid, { powers, modules: { politics: settings } }, 1, [politics]);
  assert.throws(make(['portugal', 'spain']), /нужны настройки/);
  assert.throws(make(['portugal', 'spain'], { powers: { portugal: { provinces: [1] } } }), /нет областей для spain/);
  assert.throws(make(['portugal', 'spain'], { powers: { portugal: { provinces: [1, 3] }, spain: { provinces: [3] } } }), /дважды/);
  assert.throws(make(['portugal'], { powers: { portugal: { provinces: [9] } } }), /нет на карте/);
  assert.throws(make(['portugal'], { powers: { portugal: { provinces: [2] } } }), /нет столицы/);
  assert.throws(make(['portugal'], { powers: { portugal: { provinces: [1], capital: [5, 1] } } }), /не в её областях/);
});

test('З1: малая страна владеет своими областями с начала партии; столица — из настройки или город-столица', () => {
  const make = (minors: object, powers: object = { spain: { provinces: [3], capital: [9, 4] } }) =>
    createGame(grid, { powers: Object.keys(powers), modules: { politics: { powers, minors } } }, 1, [politics]);
  const game = make({ alba: { provinces: [1, 4] }, porto: { provinces: [2], capital: [5, 1] } });
  assert.deepEqual(state(game).owners, { 1: 'alba', 2: 'porto', 3: 'spain', 4: 'alba' }); // область 5 ничья
  const at = (x: number, y: number) => cellAt(game.board, x, y)!.id;
  assert.deepEqual(state(game).capitals, { spain: at(9, 4), alba: at(4, 4), porto: at(5, 1) });
  assert.equal(ownerOf(game.board, state(game), at(5, 1)), 'porto');
  assert.deepEqual(minorsOnMap(game.state.settings), ['alba', 'porto']);
  assert.throws(() => make({ alba: { provinces: [1, 3] } }), /дважды/);
  assert.throws(() => make({ alba: { provinces: [1] }, porto: { provinces: [1] } }), /дважды/);
  assert.throws(() => make({ alba: { provinces: [2] } }), /в областях alba нет столицы/);
  assert.throws(() => make({ spain: { provinces: [1] } }), /занято/);
});
